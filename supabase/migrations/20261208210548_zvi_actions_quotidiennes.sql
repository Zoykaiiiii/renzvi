create function public.zvi_tache_vers_compte(p_id uuid, p_tache text, p_titre text, p_date date)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  u uuid := auth.uid();
  taches jsonb; items jsonb; position int; destination int; source jsonb; resultat jsonb;
begin
  if u is null then return '{"ok":false,"raison":"session"}'; end if;
  if public.renzvi_plan()<>'worker' then return '{"ok":false,"raison":"offre"}'; end if;
  if p_id is null or p_tache is null or p_titre is null or p_date is null then
    return '{"ok":false,"raison":"invalide"}';
  end if;

  select data into taches from public.widget_state where user_id=u and widget='taches' for update;
  items := coalesce(taches->'items','[]');
  if jsonb_typeof(items)<>'array' then return '{"ok":false,"raison":"invalide"}'; end if;
  select x, ord::int-1 into source,position from jsonb_array_elements(items) with ordinality i(x,ord)
    where x->>'id'=p_tache;
  if source is null then
    -- A retry after a lost response only returns the existing destination.
    select data into resultat from public.widget_state where user_id=u and widget='compte';
    if resultat->'items' @> jsonb_build_array(jsonb_build_object('id',p_id,'sourceTache',p_tache)) then
      return jsonb_build_object('ok',true,'deja',true,'widgets',jsonb_build_object('compte',resultat,'taches',coalesce(taches,'{}')));
    end if;
    return '{"ok":false,"raison":"introuvable","message":"La tâche source est introuvable."}';
  end if;
  if source->>'text' is distinct from p_titre then
    return '{"ok":false,"raison":"conflit","message":"Le titre de la tâche a changé depuis ta demande."}';
  end if;

  resultat := public.compte_ajouter(p_id,p_titre,p_date);
  if resultat->>'ok' is distinct from 'true' then return resultat; end if;
  if resultat->>'deja'='true' then return '{"ok":false,"raison":"conflit"}'; end if;
  select ord::int-1 into destination from jsonb_array_elements(resultat#>'{data,items}') with ordinality i(x,ord)
    where x->>'id'=p_id::text;
  resultat := jsonb_set(resultat->'data',array['items',destination::text,'sourceTache'],to_jsonb(p_tache));
  update public.widget_state set data=resultat,updated_at=clock_timestamp() where user_id=u and widget='compte';
  taches := jsonb_set(taches,'{items}',items-position);
  update public.widget_state set data=taches,updated_at=clock_timestamp() where user_id=u and widget='taches';
  return jsonb_build_object('ok',true,'widgets',jsonb_build_object('compte',resultat,'taches',taches));
end $$;

revoke all on function public.zvi_tache_vers_compte(uuid,text,text,date) from public,anon;
grant execute on function public.zvi_tache_vers_compte(uuid,text,text,date) to authenticated;

create function public.zvi_element_ecrire(p_widget text, p_id text, p_avant jsonb, p_apres jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  u uuid := auth.uid(); cle text; donnees jsonb; elements jsonb; actuel jsonb; position int;
begin
  if u is null then return '{"ok":false,"raison":"session"}'; end if;
  if public.renzvi_plan()<>'worker' then return '{"ok":false,"raison":"offre"}'; end if;
  if p_widget is null or p_widget not in ('agenda','compte') or p_id is null or length(p_id) not between 1 and 200
    or (p_avant is null and p_apres is null) or (p_avant is not null and p_avant->>'id' is distinct from p_id)
    or (p_widget='compte' and p_apres is not null) or (p_widget='agenda' and p_avant ? 'r') then
    return '{"ok":false,"raison":"invalide"}';
  end if;
  if p_apres is not null and (p_apres->>'id' is distinct from p_id or p_apres ? 'r'
      or not coalesce(length(btrim(p_apres->>'t')) between 1 and 80,false)
      or not coalesce(p_apres->>'d' ~ '^\d{4}-\d{2}-\d{2}$' and pg_input_is_valid(p_apres->>'d','date'),false)
      or not coalesce(p_apres->>'f' ~ '^\d{4}-\d{2}-\d{2}$' and pg_input_is_valid(p_apres->>'f','date'),false)
      or jsonb_typeof(p_apres->'all') is distinct from 'boolean') then
    return '{"ok":false,"raison":"invalide"}';
  end if;
  cle := case p_widget when 'agenda' then 'events' else 'items' end;
  perform pg_advisory_xact_lock(hashtext(case p_widget when 'compte' then 'compte_ajouter' else 'zvi_agenda' end),hashtext(u::text));
  select data into donnees from public.widget_state where user_id=u and widget=p_widget for update;
  donnees := coalesce(donnees,'{}');
  elements := coalesce(donnees->cle,'[]');
  if jsonb_typeof(elements)<>'array' then return '{"ok":false,"raison":"invalide"}'; end if;
  select x,ord::int-1 into actuel,position from jsonb_array_elements(elements) with ordinality i(x,ord) where x->>'id'=p_id;
  if actuel is not distinct from p_apres then
    return jsonb_build_object('ok',true,'widget',p_widget,'data',donnees,'deja',true);
  end if;
  if actuel is distinct from p_avant then return '{"ok":false,"raison":"conflit"}'; end if;
  if p_avant is null and jsonb_array_length(elements)>=400 then
    return '{"ok":false,"raison":"limite","message":"L’Agenda contient déjà 400 rendez-vous."}';
  end if;
  elements := case when p_apres is null then elements-position when position is null then elements || p_apres
    else jsonb_set(elements,array[position::text],p_apres) end;
  donnees := jsonb_set(donnees,array[cle],elements);
  insert into public.widget_state(user_id,widget,data) values(u,p_widget,donnees)
    on conflict(user_id,widget) do update set data=excluded.data,updated_at=clock_timestamp();
  return jsonb_build_object('ok',true,'widget',p_widget,'data',donnees);
exception when check_violation then return '{"ok":false,"raison":"limite","message":"La limite de stockage du widget est atteinte."}';
end $$;

revoke all on function public.zvi_element_ecrire(text,text,jsonb,jsonb) from public,anon;
grant execute on function public.zvi_element_ecrire(text,text,jsonb,jsonb) to authenticated;

alter function renzvi_internal.zvi_plan(uuid,uuid,text,jsonb,jsonb) rename to zvi_plan_avant_actions_quotidiennes;
create function renzvi_internal.zvi_plan(u uuid,i uuid,o text,a jsonb,s jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare p jsonb := renzvi_internal.zvi_plan_avant_actions_quotidiennes(u,i,o,a,s);
begin
  if o in ('notes_modifier','tache_modifier','tache_supprimer') and p#>>'{public,restaurable}'='true' then
    p := jsonb_set(p,'{public,confirmer}','false');
  end if;
  return p;
end $$;
revoke all on function renzvi_internal.zvi_plan(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated,service_role;
