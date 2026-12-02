-- Le formulaire et Zvi ajoutent au même widget avec le même identifiant sur une relance.
create function public.compte_ajouter(p_id uuid, p_titre text, p_date date)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  u uuid := auth.uid();
  titre text := btrim(p_titre);
  donnees jsonb;
  items jsonb;
  evenement jsonb;
begin
  if u is null then return '{"ok":false,"raison":"session"}'; end if;
  if p_id is null or titre is null or char_length(titre) not between 1 and 60
    or p_date is null or p_date not between date '0100-01-01' and date '9999-12-31' then
    return '{"ok":false,"raison":"invalide"}';
  end if;

  perform pg_advisory_xact_lock(hashtext('compte_ajouter'),hashtext(u::text));
  select data into donnees from public.widget_state where user_id=u and widget='compte' for update;
  donnees := coalesce(donnees,'{}');
  evenement := jsonb_build_object('id',p_id,'title',titre,'date',to_char(p_date,'YYYY-MM-DD'));
  select coalesce(jsonb_agg(x order by ord),'[]') into items
  from jsonb_array_elements(case when jsonb_typeof(donnees->'items')='array' then donnees->'items' else '[]' end)
    with ordinality as i(x,ord)
  where jsonb_typeof(x->'title')='string' and x->>'date' ~ '^\d{4}-\d{2}-\d{2}$' and pg_input_is_valid(x->>'date','date');

  if exists(select from jsonb_array_elements(items) x where x->>'id'=p_id::text) then
    if not (items @> jsonb_build_array(evenement)) then return '{"ok":false,"raison":"invalide"}'; end if;
    return jsonb_build_object('ok',true,'widget','compte','data',donnees,'deja',true);
  end if;
  if jsonb_array_length(items)>=5 then
    return '{"ok":false,"raison":"limite","message":"Tu suis déjà 5 événements. Supprimes-en un pour continuer."}';
  end if;

  donnees := donnees || jsonb_build_object('items',items || evenement);
  insert into public.widget_state(user_id,widget,data) values(u,'compte',donnees)
  on conflict(user_id,widget) do update set data=excluded.data, updated_at=clock_timestamp();
  return jsonb_build_object('ok',true,'widget','compte','data',donnees);
end $$;

revoke all on function public.compte_ajouter(uuid,text,date) from public,anon;
grant execute on function public.compte_ajouter(uuid,text,date) to authenticated;
