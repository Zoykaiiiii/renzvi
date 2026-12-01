-- Actions ciblées de Zvi. Le RPC public conserve le contrôle de session, de plan et les reçus.
alter function renzvi_internal.zvi_arguments(text,jsonb,jsonb) rename to zvi_arguments_20261130;
alter function renzvi_internal.zvi_plan(uuid,uuid,text,jsonb,jsonb) rename to zvi_plan_20261130;

create function renzvi_internal.zvi_arguments(o text, a jsonb, s jsonb) returns boolean
language plpgsql set search_path = '' as $$
begin
  if o='taches_aujourdhui' then
    return renzvi_internal.zvi_arguments_20261130('taches_lire',a,s);
  elsif o='vol_demarrer' then
    if not renzvi_internal.zvi_arguments_20261130('focus_demarrer',a,s) then return false; end if;
    return coalesce((a->>'minutes')::int between 5 and 180,false);
  elsif o in ('note_supprimer','note_reecrire') then
    if s is distinct from '{}'::jsonb or jsonb_typeof(a) is distinct from 'object' or coalesce(a->>'perimetre','widget') not in ('widget','cahier')
       or (a ? 'perimetre' and jsonb_typeof(a->'perimetre') <> 'string') then return false; end if;
    if o='note_supprimer' and a ? 'texte' then return false; end if;
    return renzvi_internal.zvi_arguments_20261130('notes_modifier',
      (case when o='note_supprimer' then a || '{"texte":"x"}' else a end) - 'perimetre',s);
  end if;
  return renzvi_internal.zvi_arguments_20261130(o,a,s);
end $$;

create function renzvi_internal.zvi_note_vue(u uuid, cle text) returns jsonb
language plpgsql set search_path = '' as $$
declare ligne jsonb;
begin
  if cle='widget' then
    return renzvi_internal.zvi_capture(u,'notes',false,false);
  elsif left(cle,2)='a:' then
    select to_jsonb(a) into ligne from public.study_annotations a
    join public.study_courses c on c.id=a.course_id and c.user_id=u
    where a.user_id=u and a.kind='passage' and a.id::text=substring(cle from 3) for update of a;
  else
    select to_jsonb(n) into ligne from public.study_notes n
    join public.study_courses c on c.id=n.course_id and c.user_id=u
    where n.user_id=u and n.course_id::text=substring(cle from 3 for 36)
      and n.chapter_id=substring(cle from 40) for update of n;
  end if;
  return jsonb_build_object('ligne',ligne);
end $$;

create function renzvi_internal.zvi_note_ecrire(u uuid, cle text, avant jsonb, apres jsonb) returns timestamptz
language plpgsql set search_path = '' as $$
declare annotation_id uuid; n public.study_notes%rowtype; a public.study_annotations%rowtype;
begin
  if cle='widget' then
    return renzvi_internal.zvi_ecrire_widget(u,'notes',avant->'data',apres->'data');
  elsif left(cle,2)='a:' then
    annotation_id := substring(cle from 3)::uuid;
    if apres->'ligne' = 'null'::jsonb then
      delete from public.study_annotations m where m.user_id=u and m.id=annotation_id;
    elsif avant->'ligne' = 'null'::jsonb then
      a := jsonb_populate_record(null::public.study_annotations,apres->'ligne');
      if a.user_id<>u or not exists(select from public.study_courses where user_id=u and study_courses.id=a.course_id) then raise serialization_failure; end if;
      insert into public.study_annotations select a.*;
    else
      update public.study_annotations m set note=apres#>>'{ligne,note}',updated_at=clock_timestamp()
      where m.user_id=u and m.id=annotation_id;
    end if;
  elsif apres->'ligne' = 'null'::jsonb then
    delete from public.study_notes m where m.user_id=u and m.course_id::text=substring(cle from 3 for 36)
      and m.chapter_id=substring(cle from 40);
  elsif avant->'ligne' = 'null'::jsonb then
    n := jsonb_populate_record(null::public.study_notes,apres->'ligne');
    if n.user_id<>u or not exists(select from public.study_courses c where c.user_id=u and c.id=n.course_id) then raise serialization_failure; end if;
    insert into public.study_notes select n.*;
  else
    update public.study_notes m set body=apres#>>'{ligne,body}',updated_at=clock_timestamp()
    where m.user_id=u and m.course_id::text=substring(cle from 3 for 36) and m.chapter_id=substring(cle from 40);
  end if;
  return null;
end $$;

create function renzvi_internal.zvi_plan(u uuid, i uuid, o text, a jsonb, s jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  p jsonb; vue jsonb; suivant jsonb; elts jsonb; cle text;
  cible text := a->>'cible'; portee text := a->>'perimetre'; texte text := a->>'texte';
begin
  if o='vol_demarrer' then
    p := renzvi_internal.zvi_plan_20261130(u,i,'widget_ouvrir','{"cible":"vol"}',s);
    if p->>'ok'='true' then p := p || jsonb_build_object('args',a); end if;
    return p;
  elsif o='taches_aujourdhui' then
    return renzvi_internal.zvi_plan_20261130(u,i,'taches_lire',a,s);
  elsif o not in ('note_supprimer','note_reecrire') then
    p := renzvi_internal.zvi_plan_20261130(u,i,o,a,s);
    if o='notes_supprimer' and p#>>'{public,perimetre}'='widget' then
      p := jsonb_set(p,'{public,message}',to_jsonb(replace(p#>>'{public,message}','Supprimer le texte','Supprimer 1 élément : le texte')));
    end if;
    return p;
  end if;

  -- Seuls les extraits du compte courant peuvent servir à préciser une note.
  with candidats as (
    select 'widget' as id,'Widget Notes' as nom,data->>'text' as contenu,'Widget Notes' as repere
    from public.widget_state where user_id=u and widget='notes' and portee is distinct from 'cahier'
    union all
    select 'a:'||m.id,'Passage · '||c.title||' · p. '||(m.page+1)||' · '||left(m.quote,35),m.note,m.quote
    from public.study_annotations m join public.study_courses c on c.id=m.course_id and c.user_id=u
    where m.user_id=u and m.kind='passage' and portee is distinct from 'widget'
    union all
    select 'c:'||n.course_id||':'||n.chapter_id,'Chapitre · '||c.title||coalesce(' · '||ch.titre,''),n.body,ch.titre
    from public.study_notes n join public.study_courses c on c.id=n.course_id and c.user_id=u
    left join lateral (select j->>'title' as titre from jsonb_array_elements(c.chapters) j
      where j->>'id'=n.chapter_id limit 1) ch on true
    where n.user_id=u and portee is distinct from 'widget'
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'libelle',nom||' — '||left(contenu,70)) order by id),'[]') into elts
  from (select * from candidats where nullif(btrim(contenu),'') is not null
    and (cible is null or id=cible or (cible <> 'widget' and left(cible,2) not in ('a:','c:')
      and (position(lower(cible) in lower(contenu))>0 or lower(repere)=lower(cible))))
    order by id limit 9) choix;
  if jsonb_array_length(elts)>1 then
    return renzvi_internal.zvi_erreur('note_ambigue',case when o='note_supprimer' then 'Quelle note veux-tu supprimer ?' else 'Quelle note veux-tu réécrire ?' end) ||
      jsonb_build_object('choix',case when jsonb_array_length(elts)<=8 then elts else '[]'::jsonb end);
  end if;
  if jsonb_array_length(elts)=0 then return renzvi_internal.zvi_erreur('cible','Je ne trouve pas cette note dans ton espace.'); end if;
  cle := elts#>>'{0,id}';
  vue := renzvi_internal.zvi_note_vue(u,cle);
  if coalesce(nullif(btrim(case when cle='widget' then vue#>>'{data,text}' when left(cle,2)='a:' then vue#>>'{ligne,note}' else vue#>>'{ligne,body}' end),''),'')='' then
    return renzvi_internal.zvi_erreur('conflit','Cette note a changé. Réessaie.');
  end if;
  if (select coalesce(sum(pg_column_size(avant)),0) from renzvi_internal.zvi_propositions where user_id=u and avant is not null)
      + pg_column_size(vue) + 512 > 4194304 then
    return renzvi_internal.zvi_erreur('limite','La restauration de cette note est temporairement indisponible. Réessaie plus tard.');
  end if;
  if cle='widget' then
    suivant := jsonb_build_object('data',((vue->'data')-'zviAjouts') || jsonb_build_object('text',coalesce(texte,'')));
  elsif left(cle,2)='a:' then
    if o='note_supprimer' and not (coalesce((vue#>>'{ligne,surligne}')::boolean,false) or coalesce((vue#>>'{ligne,souligne}')::boolean,false)) then
      suivant := '{"ligne":null}';
    else
      suivant := jsonb_set(vue,'{ligne,note}',coalesce(to_jsonb(texte),'null'::jsonb));
    end if;
  else
    suivant := case when o='note_supprimer' then '{"ligne":null}'::jsonb else jsonb_set(vue,'{ligne,body}',to_jsonb(texte)) end;
  end if;
  return jsonb_build_object('ok',true,'public',jsonb_build_object('ok',true,'nombre',1,'confirmer',false,'restaurable',true,'cible_note',cle),
    'note',cle,'vue',vue,'suivant',suivant,'hash',encode(renzvi_internal.zvi_empreinte(jsonb_build_array(cle,vue)),'hex'));
end $$;

revoke all on function renzvi_internal.zvi_arguments(text,jsonb,jsonb),
  renzvi_internal.zvi_plan(uuid,uuid,text,jsonb,jsonb), renzvi_internal.zvi_note_vue(uuid,text),
  renzvi_internal.zvi_note_ecrire(uuid,text,jsonb,jsonb) from public,anon,authenticated,service_role;

create or replace function renzvi_internal.zvi_outil(p_operation text,p_id uuid,p_outil text,p_args jsonb,p_scope jsonb,p_confirmation uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
<<moteur>>
declare
  u uuid := auth.uid(); sid text := auth.jwt()->>'session_id';
  r renzvi_internal.zvi_propositions%rowtype; plan jsonb; v jsonb; apercu jsonb; resultat jsonb;
  cle text; w text; nouveau jsonb; actuel jsonb; horodatage timestamptz; selection jsonb;
  resultat_message text; apres jsonb; copie jsonb; temps timestamptz := clock_timestamp(); annotation uuid;
  conflit constant jsonb := '{"ok":false,"raison":"conflit","message":"Le contenu a changé. Prépare à nouveau cette action."}';
begin
  if u is null or sid is null or sid !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
     or not exists(select from auth.sessions where id=sid::uuid and user_id=u) then
    return renzvi_internal.zvi_erreur('session','Reconnecte-toi pour utiliser Zvi.');
  end if;
  -- Le contrôle est répété même pour une confirmation déjà émise ou une annulation.
  perform from public.abonnements a where a.user_id=u and a.plan='worker' and statut in ('actif','essai','annule')
    and (fin is null or fin > temps) for share;
  if not found then return renzvi_internal.zvi_erreur('plan_worker','Zvi est inclus dans Worker.'); end if;
  if p_operation is null or p_operation not in ('preparer','executer','abandonner','annuler') or p_id is null then
    return renzvi_internal.zvi_erreur('arguments','Cette opération est inconnue.');
  end if;
  if p_operation='preparer' then
    if p_confirmation is not null or not renzvi_internal.zvi_arguments(p_outil,p_args,p_scope) then
      return renzvi_internal.zvi_erreur('arguments','Les paramètres de cet outil sont invalides.');
    end if;
  elsif p_outil is not null or p_args is distinct from '{}'::jsonb or p_scope is distinct from '{}'::jsonb or p_confirmation is null then
    return renzvi_internal.zvi_erreur('confirmation','Confirmation invalide.');
  end if;
  perform pg_advisory_xact_lock(hashtext('zvi_outil'),hashtext(u::text));
  select * into r from renzvi_internal.zvi_propositions where user_id=u and id=p_id for update;
  if found then
    if r.session_id<>sid::uuid or (p_operation<>'preparer' and p_confirmation<>r.confirmation) then
      return renzvi_internal.zvi_erreur('confirmation','Confirmation invalide.');
    end if;
    if temps > r.created_at+interval '24 hours' or (r.etat='prepare' and temps>r.created_at+interval '10 minutes') then
      return renzvi_internal.zvi_erreur('expire','Cette proposition a expiré.');
    end if;
    if p_operation='preparer' and r.requete<>renzvi_internal.zvi_empreinte(jsonb_build_array(p_outil,p_args,p_scope)) then
      return renzvi_internal.zvi_erreur('identifiant','Cet identifiant appartient à une autre action.');
    end if;
  elsif p_operation<>'preparer' then return renzvi_internal.zvi_erreur('confirmation','Confirmation invalide.');
  end if;
  if p_operation='abandonner' then
    if r.etat not in ('prepare','abandonne') then return renzvi_internal.zvi_erreur('etat','Action déjà exécutée.'); end if;
    update renzvi_internal.zvi_propositions set etat='abandonne',args='{}',scope='{}',apercu='{}' where user_id=u and id=p_id;
    return jsonb_build_object('ok',true,'message','Action abandonnée.');
  end if;
  if r.etat='abandonne' then return renzvi_internal.zvi_erreur('abandonne','Cette action a été abandonnée.'); end if;
  if p_operation='preparer' then
    if r.id is not null then return r.apercu || jsonb_build_object('confirmation',r.confirmation); end if;
    perform renzvi_internal.zvi_purger(u);
    if (select count(*) from renzvi_internal.zvi_propositions where user_id=u and created_at>temps-interval '1 hour')>=240 then
      return renzvi_internal.zvi_erreur('limite','Trop de propositions. Réessaie plus tard.');
    end if;
    plan := renzvi_internal.zvi_plan(u,p_id,p_outil,p_args,p_scope);
    if not (plan->>'ok')::boolean then return plan; end if;
    insert into renzvi_internal.zvi_propositions(user_id,id,session_id,outil,args,scope,requete,empreinte,apercu)
    values(u,p_id,sid::uuid,p_outil,p_args,p_scope,renzvi_internal.zvi_empreinte(jsonb_build_array(p_outil,p_args,p_scope)),decode(plan->>'hash','hex'),plan->'public') returning * into r;
    return r.apercu || jsonb_build_object('confirmation',r.confirmation);
  end if;
  if p_operation='annuler' then
    if r.etat='restaure' then
      w := r.apercu->>'widget';
      resultat := jsonb_build_object('ok',true,'deja',true,'message','Contenu déjà restauré.','cahier',coalesce(r.apercu->'cahier','false'));
      if w is not null then
        select data,updated_at into actuel,horodatage from public.widget_state where user_id=u and widget=w;
        resultat := resultat || jsonb_build_object('widget',w,'data',coalesce(actuel,'{}'),'updated_at',horodatage);
      end if;
      return resultat;
    end if;
    if r.etat<>'execute' or r.avant is null then return renzvi_internal.zvi_erreur('restauration','Cette action ne peut pas être restaurée.'); end if;
    w := r.avant->>'w'; v := r.avant->'vue';
    cle := r.avant->>'note';
    if cle is not null then
      actuel := renzvi_internal.zvi_note_vue(u,cle);
      if renzvi_internal.zvi_empreinte(actuel) is distinct from r.apres then return conflit; end if;
      horodatage := renzvi_internal.zvi_note_ecrire(u,cle,actuel,v);
    elsif r.outil='annotation_creer' then
      select to_jsonb(m) into actuel from public.study_annotations m where user_id=u and id=(r.avant->>'annotation_id')::uuid for update;
      if renzvi_internal.zvi_empreinte(actuel) is distinct from r.apres then return conflit; end if;
      delete from public.study_annotations where user_id=u and id=(r.avant->>'annotation_id')::uuid;
    else
      actuel := renzvi_internal.zvi_capture(u,w,(r.avant->>'passages')::boolean,(r.avant->>'chapitres')::boolean);
      if renzvi_internal.zvi_empreinte(actuel) is distinct from r.apres then return conflit; end if;
      if w is not null then horodatage := renzvi_internal.zvi_ecrire_widget(u,w,actuel->'data',v->'data'); end if;
      perform renzvi_internal.zvi_restaurer_cahier(u,v);
    end if;
    update renzvi_internal.zvi_propositions set etat='restaure',avant=null where user_id=u and id=p_id;
    return jsonb_strip_nulls(jsonb_build_object('ok',true,'message','Contenu restauré.','widget',w,
      'updated_at',horodatage,'cahier',r.outil='annotation_creer' or r.avant->>'passages'='true' or (cle is not null and cle<>'widget')))
       || case when w is not null then jsonb_build_object('data',coalesce(v->'data','{}')) else '{}'::jsonb end;
  end if;
  if r.etat='restaure' then return renzvi_internal.zvi_erreur('restaure','Cette action a été annulée.'); end if;
  if r.etat='execute' and r.outil not in ('notes_lire','taches_lire','taches_aujourdhui') then
    -- Renvoyer le widget actuel : une réponse perdue ne doit ni réécrire l'action,
    -- ni remplacer dans le navigateur une saisie postérieure par un état ancien.
    w := r.apercu->>'widget';
    resultat := r.apercu || '{"ok":true,"deja":true}';
    if w is not null then
      select data,updated_at into actuel,horodatage from public.widget_state where user_id=u and widget=w;
      resultat := resultat || jsonb_build_object('data',coalesce(actuel,'{}'),'updated_at',horodatage);
    end if;
    return resultat;
  end if;
  plan := renzvi_internal.zvi_plan(u,p_id,r.outil,r.args,r.scope);
  -- Une lecture et un ajout à identifiant stable repartent des tâches actuelles.
  -- Les autres actions continuent de vérifier l'instantané préparé.
  if r.outil in ('taches_aujourdhui','tache_creer') then
    if not (plan->>'ok')::boolean then return plan; end if;
  elsif not (plan->>'ok')::boolean or decode(plan->>'hash','hex') is distinct from r.empreinte then
    return conflit;
  end if;
  apercu := plan->'public';
  if (r.apercu->>'restaurable')::boolean and not (apercu->>'restaurable')::boolean then return conflit; end if;
  if plan->>'client'='true' then
    resultat := apercu || jsonb_build_object('client',true,'outil',r.outil,'args',plan->'args','message','Action autorisée.');
  else
    w := plan->>'w'; v := plan->'vue';
    if r.outil in ('notes_lire','taches_lire','taches_aujourdhui') then
      update renzvi_internal.zvi_propositions set etat='execute' where user_id=u and id=p_id;
      if r.outil='taches_aujourdhui' then
        select coalesce(jsonb_agg(jsonb_build_object('text',it->>'text','due',it->>'due','done',it->'done') order by ord),'[]')
          into resultat from jsonb_array_elements(coalesce(v#>'{data,items}','[]')) with ordinality x(it,ord);
        return apercu || jsonb_build_object('taches',resultat);
      end if;
      if r.outil='notes_lire' then
        return apercu || jsonb_build_object('message',coalesce(nullif(v#>>'{data,text}',''),'Le widget Notes est vide.'));
      end if;
      select string_agg((case when it->>'done'='true' then '☑ ' else '☐ ' end) || (it->>'text')
          || coalesce(' · ' || (it->>'due'),''), E'\n' order by ord) into resultat_message
      from jsonb_array_elements(coalesce(v#>'{data,items}','[]')) with ordinality x(it,ord);
      return apercu || jsonb_build_object('message',coalesce(resultat_message,'Ta liste de tâches est vide.'));
    end if;
    if plan ? 'note' then
      cle := plan->>'note';
      horodatage := renzvi_internal.zvi_note_ecrire(u,cle,v,plan->'suivant');
      apres := renzvi_internal.zvi_note_vue(u,cle);
      if cle='widget' then w := 'notes'; nouveau := apres->'data'; end if;
      copie := jsonb_build_object('w',w,'vue',v,'note',cle);
    elsif r.outil='annotation_creer' then
      selection := r.scope->'selection';
      insert into public.study_annotations(user_id,course_id,kind,page,pos,length,quote,note)
      values(u,(selection->>'course_id')::uuid,'passage',(selection->>'page')::int,(selection->>'pos')::int,(selection->>'length')::int,selection->>'quote',r.args->>'texte')
      returning id into annotation;
      select to_jsonb(m) into apres from public.study_annotations m where user_id=u and id=annotation;
      if (apercu->>'restaurable')::boolean then copie := jsonb_build_object('annotation_id',annotation); end if;
    else
      if w is not null then
        nouveau := plan->'suivant';
        horodatage := renzvi_internal.zvi_ecrire_widget(u,w,v->'data',nouveau);
      end if;
      if (plan->>'passages')::boolean or (plan->>'chapitres')::boolean then perform renzvi_internal.zvi_effacer_cahier(u,v); end if;
      apres := renzvi_internal.zvi_capture(u,w,(plan->>'passages')::boolean,(plan->>'chapitres')::boolean);
      if (apercu->>'restaurable')::boolean then
        copie := jsonb_build_object('w',w,'vue',v,'passages',plan->'passages','chapitres',plan->'chapitres');
      end if;
    end if;
    resultat := apercu || jsonb_strip_nulls(jsonb_build_object('widget',w,'annotation_id',annotation,'updated_at',horodatage,
      'cahier',r.outil='annotation_creer' or coalesce((plan->>'passages')::boolean,false) or (cle is not null and cle<>'widget'),'message',case r.outil
        when 'note_supprimer' then 'Note supprimée.' when 'note_reecrire' then 'Note réécrite et enregistrée.'
        when 'notes_supprimer' then format('%s élément(s) supprimé(s).',apercu->>'nombre')
        when 'annotations_supprimer' then format('%s note(s) de passage supprimée(s).',apercu->>'nombre')
        when 'tache_supprimer' then 'Tâche supprimée.' when 'tache_creer' then format('Tâche « %s » ajoutée.',r.args->>'texte')
        when 'tache_modifier' then 'Tâche modifiée.' when 'tache_cocher' then case when coalesce(r.args->>'fait','true')='true' then 'Tâche cochée.' else 'Tâche décochée.' end
        when 'annotation_creer' then 'Annotation ajoutée dans le Cahier.' when 'notes_modifier' then 'Texte du widget Notes modifié.' else 'Texte ajouté dans le widget Notes.' end));
  end if;
  update renzvi_internal.zvi_propositions set etat='execute',args='{}',scope='{}',avant=copie,apres=renzvi_internal.zvi_empreinte(moteur.apres),apercu=resultat
  where user_id=u and id=p_id;
  if w is not null then resultat := resultat || jsonb_build_object('data',nouveau); end if;
  return resultat;
exception
  when serialization_failure or unique_violation or foreign_key_violation then return conflit;
  when check_violation then return renzvi_internal.zvi_erreur('limite','La limite de stockage du widget ou du Cahier est atteinte.');
end $$;
