create function public.zvi_compte_corriger(p_id uuid, p_titre text, p_date date, p_date_precedente date, p_creer_si_absent boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  u uuid := auth.uid();
  donnees jsonb; position integer; evenement jsonb;
begin
  if u is null then return '{"ok":false,"raison":"session"}'; end if;
  if public.renzvi_plan()<>'worker' then return '{"ok":false,"raison":"offre"}'; end if;
  if p_id is null or p_titre is null or p_date_precedente is null or p_date is null
     or p_date not between date '0100-01-01' and date '9999-12-31' then
    return '{"ok":false,"raison":"invalide"}';
  end if;
  perform pg_advisory_xact_lock(hashtext('compte_ajouter'),hashtext(u::text));
  select data into donnees from public.widget_state where user_id=u and widget='compte' for update;
  if jsonb_typeof(donnees->'items')='array' then
    select x, ord::integer-1 into evenement,position
      from jsonb_array_elements(donnees->'items') with ordinality i(x,ord)
      where x->>'id'=p_id::text;
  end if;
  if evenement is null then
    if p_creer_si_absent then return public.compte_ajouter(p_id,p_titre,p_date); end if;
    return '{"ok":false,"raison":"introuvable"}';
  end if;
  if evenement->>'title' is distinct from btrim(p_titre)
     or evenement->>'date' not in (to_char(p_date_precedente,'YYYY-MM-DD'),to_char(p_date,'YYYY-MM-DD')) then
    return '{"ok":false,"raison":"conflit"}';
  end if;
  if evenement->>'date'=to_char(p_date,'YYYY-MM-DD') then
    return jsonb_build_object('ok',true,'widget','compte','data',donnees,'deja',true);
  end if;
  donnees := jsonb_set(donnees,array['items',position::text,'date'],to_jsonb(to_char(p_date,'YYYY-MM-DD')));
  update public.widget_state set data=donnees,updated_at=clock_timestamp() where user_id=u and widget='compte';
  return jsonb_build_object('ok',true,'widget','compte','data',donnees);
end $$;

revoke all on function public.zvi_compte_corriger(uuid,text,date,date,boolean) from public,anon;
grant execute on function public.zvi_compte_corriger(uuid,text,date,date,boolean) to authenticated;
