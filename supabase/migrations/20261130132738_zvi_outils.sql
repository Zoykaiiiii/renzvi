-- Les propositions Zvi sont privées. Une confirmation ne transporte ni le contenu à
-- écrire ni l'identité du compte. Elle est liée à la session, aux arguments et à la
-- version des données que la personne a vues au moment de la proposition.
create table renzvi_internal.zvi_propositions (
  user_id uuid not null references auth.users on delete cascade,
  id uuid not null,
  session_id uuid not null references auth.sessions on delete cascade,
  confirmation uuid not null default gen_random_uuid(),
  outil text not null,
  args jsonb not null,
  scope jsonb not null,
  requete bytea not null,
  empreinte bytea not null,
  apercu jsonb not null,
  etat text not null default 'prepare',
  avant jsonb,
  apres bytea,
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);
create index zvi_propositions_age on renzvi_internal.zvi_propositions(created_at);
create index zvi_propositions_compte_age on renzvi_internal.zvi_propositions(user_id,created_at);
alter table renzvi_internal.zvi_propositions enable row level security;
revoke all on renzvi_internal.zvi_propositions from public, anon, authenticated;

-- Le reçu minimal déduplique pendant sept jours. Les contenus de préparation
-- expirent après dix minutes et les sauvegardes de restauration après un jour.
create function renzvi_internal.zvi_purger(u uuid) returns void
language plpgsql set search_path = '' as $$
begin
  update renzvi_internal.zvi_propositions set args='{}', scope='{}', avant=null, apercu='{}'
  where (u is null or user_id=u) and apercu<>'{}'
    and (created_at<now()-interval '24 hours' or (etat='prepare' and created_at<now()-interval '10 minutes'));
  delete from renzvi_internal.zvi_propositions
  where (u is null or user_id=u) and created_at < now()-interval '7 days';
end $$;
revoke all on function renzvi_internal.zvi_purger(uuid) from public,anon,authenticated,service_role;
-- Supabase fournit pg_cron. Le Postgres autonome des tests utilise le même
-- nettoyage à la prochaine préparation, sans dépendre d'une extension externe.
do $$
begin
  if exists(select from pg_extension where extname='pg_cron') or (
    'pg_cron'=any(regexp_split_to_array(current_setting('shared_preload_libraries'),' *, *'))
    and exists(select from pg_available_extensions where name='pg_cron')) then
    create extension if not exists pg_cron;
    perform cron.schedule('zvi-purger-les-recus', '*/10 * * * *', 'select renzvi_internal.zvi_purger(null)');
  end if;
end $$;

create function renzvi_internal.zvi_erreur(code text, message text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'raison', code, 'message', message);
$$;

-- Ce widget compte ses longueurs en unités UTF-16, comme textarea.maxLength.
create function renzvi_internal.zvi_longueur(t text) returns integer
language sql immutable set search_path = '' as $$
  select length(t) + length(regexp_replace(t, U&'[^\+010000-\+10FFFF]', '', 'g'));
$$;

create function renzvi_internal.zvi_arguments(o text, a jsonb, s jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  cles text[];
  k text;
  v jsonb;
  sel jsonb := s->'selection';
begin
  if a is null or s is null or jsonb_typeof(a) <> 'object' or jsonb_typeof(s) <> 'object'
     or octet_length(a::text) > 70000 or octet_length(s::text) > 12000 then return false; end if;
  cles := case o
    when 'notes_lire' then array[]::text[] when 'taches_lire' then array[]::text[]
    when 'notes_creer' then array['texte'] when 'notes_ajouter' then array['texte']
    when 'notes_modifier' then array['texte','cible']
    when 'notes_supprimer' then array['perimetre'] when 'annotations_supprimer' then array['perimetre']
    when 'annotation_creer' then array['texte']
    when 'tache_creer' then array['texte','echeance']
    when 'tache_modifier' then array['cible','texte','echeance']
    when 'tache_cocher' then array['cible','fait'] when 'tache_supprimer' then array['cible']
    when 'widget_ajouter' then array['cible','mode','page']
    when 'widget_ouvrir' then array['cible'] when 'widget_retirer' then array['cible']
    when 'widget_deplacer' then array['cible','mode','page','colonne','ligne']
    when 'widget_redimensionner' then array['cible','largeur','hauteur']
    when 'mode_ouvrir' then array['cible','mode'] when 'page_ouvrir' then array['mode','page']
    when 'cours_ouvrir' then array['cible'] when 'chapitre_ouvrir' then array['cible','chapitre']
    when 'focus_demarrer' then array['minutes'] when 'focus_pause' then array[]::text[]
    when 'focus_reprendre' then array[]::text[] when 'focus_arreter' then array[]::text[]
    else null end;
  if cles is null or (a - cles) <> '{}'::jsonb then return false; end if;
  for k, v in select * from jsonb_each(a) loop
    if k in ('texte','cible','mode','chapitre','perimetre','echeance') then
      if k = 'echeance' and v = 'null'::jsonb and o = 'tache_modifier' then continue; end if;
      if jsonb_typeof(v) <> 'string' or nullif(btrim(a->>k), '') is null
        or renzvi_internal.zvi_longueur(a->>k) > (case when k <> 'texte' then 200 when o like 'tache_%' then 140 when o = 'annotation_creer' then 4000 else 15000 end) then return false; end if;
      if k = 'perimetre' and a->>k not in ('widget','cahier','tous') then return false; end if;
      if k = 'echeance' and (a->>k !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (a->>k)::date not between date '2000-01-01' and date '2100-12-31') then return false; end if;
    elsif k = 'fait' then
      if jsonb_typeof(v) <> 'boolean' then return false; end if;
    elsif jsonb_typeof(v) <> 'number' or v::text !~ '^[1-9][0-9]{0,2}$'
       or v::int > (case when k = 'minutes' then 180 when k = 'page' then 12 when k in ('ligne','hauteur') then 6 else 12 end) then return false;
    end if;
  end loop;
  if o = 'annotation_creer' then
    if s - 'selection' <> '{}'::jsonb or jsonb_typeof(sel) is distinct from 'object'
       or (sel - array['course_id','page','pos','length','quote']) <> '{}'::jsonb
       or not (sel ?& array['course_id','page','pos','length','quote']) then return false; end if;
    if jsonb_typeof(sel->'course_id') <> 'string' or sel->>'course_id' !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      or jsonb_typeof(sel->'quote') <> 'string' or nullif(btrim(sel->>'quote'),'') is null then return false; end if;
    foreach k in array array['page','pos','length'] loop
      if jsonb_typeof(sel->k) <> 'number' or sel->>k !~ '^[0-9]{1,8}$' then return false; end if;
    end loop;
    if (sel->>'length')::int not between 1 and 2000 or (sel->>'length')::int <> renzvi_internal.zvi_longueur(sel->>'quote') then return false; end if;
  elsif s <> '{}'::jsonb then return false;
  end if;
  return case
    when o in ('notes_creer','notes_ajouter','notes_modifier','annotation_creer','tache_creer') then a ? 'texte'
    when o = 'tache_modifier' then a ? 'cible' and a ?| array['texte','echeance']
    when o = 'mode_ouvrir' then a ?| array['cible','mode'] and not a ?& array['cible','mode']
    when o = 'page_ouvrir' then a ? 'page'
    when o = 'chapitre_ouvrir' then a ?& array['cible','chapitre']
    when o = 'widget_deplacer' then a ? 'cible' and a ?| array['page','mode','ligne','colonne'] and (a ? 'ligne') = (a ? 'colonne')
    when o = 'widget_redimensionner' then a ? 'cible' and a ?| array['largeur','hauteur']
    when o like 'widget_%' or o in ('cours_ouvrir','tache_cocher','tache_supprimer') then a ? 'cible'
    when o = 'annotations_supprimer' then coalesce(a->>'perimetre', 'cahier') = 'cahier'
    else true end;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;

-- Capture seulement la portée demandée. Les lignes d'annotations sont verrouillées
-- avant le calcul. Toute suppression utilise exactement les clés présentes ici.
create function renzvi_internal.zvi_capture(u uuid, w text, passages boolean, chapitres boolean) returns jsonb
language plpgsql set search_path = '' as $$
declare v jsonb := '{}'; d jsonb;
begin
  if w is not null then
    select data into d from public.widget_state where user_id=u and widget=w for update;
    if found then v := jsonb_build_object('data', d); end if;
  end if;
  if passages then
    select coalesce(jsonb_agg(to_jsonb(m) order by m.id), '[]') into d from (
      select t.* from public.study_annotations t join public.study_courses c on c.id=t.course_id and c.user_id=u
      where t.user_id=u and t.kind='passage' and t.note is not null order by t.id for update of t
    ) m;
    v := v || jsonb_build_object('passages',d);
  end if;
  if chapitres then
    select coalesce(jsonb_agg(to_jsonb(n) order by n.course_id,n.chapter_id),'[]') into d from (
      select t.* from public.study_notes t join public.study_courses c on c.id=t.course_id and c.user_id=u
      where t.user_id=u order by t.course_id,t.chapter_id for update of t
    ) n;
    v := v || jsonb_build_object('chapitres',d);
  end if;
  return v;
end $$;

create function renzvi_internal.zvi_empreinte(v jsonb) returns bytea
language sql immutable set search_path = '' as $$
  select sha256(convert_to(v::text,'UTF8'));
$$;

-- L'autorisation d'un geste du tableau renvoie sa cible dans l'espace du compte.
-- L'app confirme séparément que son moteur natif a effectivement appliqué le geste.
create function renzvi_internal.zvi_interface(u uuid, o text, a jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  e jsonb := renzvi_internal.zvi_capture(u,'ecran',false,false);
  tableau jsonb := coalesce(e->'data','{}');
  modes jsonb := coalesce(nullif(tableau->'pages','[]'),'[{"id":"p1","name":"Mon écran"}]');
  cible text := a->>'cible';
  mode_id text := case when o='mode_ouvrir' then coalesce(cible,a->>'mode') else a->>'mode' end;
  n int;
  m text;
  c public.study_courses%rowtype;
  chapitre text;
  minuterie jsonb; minuterie_etat text; disposition jsonb;
  connus constant text[] := array['cahier','cartes','revisions','quiz','schemas','guide','etude','vol','taches','heure','minuteur','semaine','notes','habitudes','respiration','ambiance','compte','raccourcis','playlist','pause','lecture','inspiration','jardin','dessin','coloriage','puzzle','tangram','fenetre','ambiances','cinq','dictee','repas','aujourdhui','agenda','courses','depenses','abos'];
begin
  if mode_id is not null then
    select count(*),min(p->>'id') into n,m from jsonb_array_elements(modes) p
    where p->>'id'=mode_id or lower(p->>'name')=lower(mode_id);
    if n <> 1 then return renzvi_internal.zvi_erreur('cible','Précise le mode de ton tableau.'); end if;
    if o='mode_ouvrir' and a ? 'cible' then a := a || jsonb_build_object('cible',m);
    else a := a || jsonb_build_object('mode',m); end if;
  end if;
  if a ? 'page' then
    m := coalesce(m, tableau#>>array['where',cible],modes#>>'{0,id}');
    disposition := tableau#>array['vues','places','pages',m];
    if jsonb_typeof(disposition->'n')='number' and disposition->>'n' ~ '^[0-9]{1,2}$' and (a->>'page')::int > (disposition->>'n')::int then
      return renzvi_internal.zvi_erreur('cible','Cette page n’existe pas dans ce mode.');
    end if;
  end if;
  if o like 'widget_%' then
    if o='widget_ajouter' and coalesce((tableau->'widgets') ? cible, false) then
      return renzvi_internal.zvi_erreur('cible','Ce widget est déjà installé.');
    end if;
    if not cible=any(connus) then return renzvi_internal.zvi_erreur('cible','Ce widget est inconnu.'); end if;
    if o <> 'widget_ajouter' and not coalesce((tableau->'widgets') ? cible, false) then
      return renzvi_internal.zvi_erreur('cible','Ce widget est absent de ton tableau.');
    end if;
  elsif o in ('cours_ouvrir','chapitre_ouvrir') then
    select count(*) into n from public.study_courses where user_id=u and (id::text=cible or lower(title)=lower(cible));
    if n <> 1 then return renzvi_internal.zvi_erreur('cible','Précise un cours de ton Cahier.'); end if;
    select * into strict c from public.study_courses where user_id=u and (id::text=cible or lower(title)=lower(cible)) for share;
    a := a || jsonb_build_object('cible',c.id);
    e := e || jsonb_build_object('cours',c.id,'chapitres',c.chapters);
    if o='chapitre_ouvrir' then
      select count(*),min(p->>'id') into n,chapitre from jsonb_array_elements(
        coalesce(nullif(c.chapters,'[]'),'[{"id":"tout","title":"Tout le cours"}]')) p
      where p->>'id'=a->>'chapitre' or lower(p->>'title')=lower(a->>'chapitre');
      if n<>1 then return renzvi_internal.zvi_erreur('cible','Précise le chapitre de ce cours.'); end if;
      a := a || jsonb_build_object('chapitre',chapitre);
    end if;
  elsif o like 'focus_%' then
    if not coalesce((tableau->'widgets') ? 'minuteur',false) then
      return renzvi_internal.zvi_erreur('cible','Ajoute le Minuteur focus à ton tableau.');
    end if;
    minuterie := renzvi_internal.zvi_capture(u,'minuteur',false,false);
    minuterie_etat := case when coalesce(minuterie#>>'{data,run,end}','') ~ '^[0-9]{1,16}$'
                              and (minuterie#>>'{data,run,end}')::numeric > extract(epoch from clock_timestamp())*1000 then 'run'
                           when coalesce(minuterie#>>'{data,run,left}','') ~ '^[1-9][0-9]{0,8}$' then 'pause' else 'idle' end;
    if (o='focus_demarrer' and minuterie_etat<>'idle') or (o='focus_pause' and minuterie_etat<>'run')
       or (o='focus_reprendre' and minuterie_etat<>'pause') or (o='focus_arreter' and minuterie_etat='idle') then
      return renzvi_internal.zvi_erreur('etat','La commande ne correspond pas à l’état actuel du minuteur.');
    end if;
    e := e || jsonb_build_object('minuteur',minuterie);
  end if;
  return jsonb_build_object('ok',true,'client',true,'empreinte',encode(renzvi_internal.zvi_empreinte(e),'hex'),'args',a);
end $$;

-- Construit la proposition à partir des données courantes. La même fonction est
-- rappelée sous verrou à l'exécution, y compris pour les relectures d'état.
create function renzvi_internal.zvi_plan(u uuid, i uuid, o text, a jsonb, s jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  vue jsonb; suivant jsonb; w text; message text; apercu jsonb;
  portee text := a->>'perimetre';
  passages boolean := false; chapitres boolean := false;
  cible text := a->>'cible'; texte text := a->>'texte';
  notes text; items jsonb; t jsonb; idx int; n int := 1;
  nw int; na int; nc int;
  confirmer boolean := o in ('notes_modifier','notes_supprimer','annotations_supprimer','tache_supprimer','widget_retirer')
                         or (o='tache_modifier' and a ? 'texte');
  restaurable boolean := false; selection jsonb := s->'selection'; cours public.study_courses%rowtype;
begin
  if o like 'widget_%' or o like 'focus_%' or o in ('mode_ouvrir','page_ouvrir','cours_ouvrir','chapitre_ouvrir') then
    vue := renzvi_internal.zvi_interface(u,o,a);
    if not (vue->>'ok')::boolean then return vue; end if;
    apercu := jsonb_build_object('ok',true,'nombre',1,'confirmer',confirmer,'restaurable',false,'message',
      case o when 'widget_retirer' then format('Retirer le widget « %s » du tableau ? Son contenu sera conservé.',a->>'cible')
             else 'Action prête.' end);
    return jsonb_build_object('ok',true,'public',apercu,'client',true,'args',vue->'args','hash',vue->'empreinte');
  end if;
  if o='annotation_creer' then
    select * into cours from public.study_courses where id=(selection->>'course_id')::uuid and user_id=u for share;
    if not found or (selection->>'page')::int >= cours.page_count or (selection->>'pos')::bigint+(selection->>'length')::int > cours.text_chars then
      return renzvi_internal.zvi_erreur('selection','Sélectionne un passage dans ton Cahier.');
    end if;
    vue := jsonb_build_object('cours',cours.id,'version',cours.updated_at,'selection',selection);
    message := 'Ajouter une annotation au passage sélectionné.'; restaurable := true;
  elsif o like 'notes_%' or o='annotations_supprimer' then
    w := 'notes';
    if o in ('notes_supprimer','annotations_supprimer') then
      if o='annotations_supprimer' then portee := 'cahier'; end if;
      passages := portee is null or portee in ('cahier','tous');
      chapitres := passages and o <> 'annotations_supprimer';
      if portee='cahier' then w := null; end if;
    end if;
    vue := renzvi_internal.zvi_capture(u,w,passages,chapitres);
    if w is not null and vue ? 'data' and (jsonb_typeof(vue->'data') <> 'object'
      or (vue->'data' ? 'text' and jsonb_typeof(vue#>'{data,text}') <> 'string')) then
      return renzvi_internal.zvi_erreur('format','Le format des notes a changé.');
    end if;
    notes := coalesce(vue#>>'{data,text}','');
    nw := case when notes<>'' then 1 else 0 end;
    na := coalesce(jsonb_array_length(vue->'passages'),0);
    nc := coalesce(jsonb_array_length(vue->'chapitres'),0);
    if o in ('notes_supprimer','annotations_supprimer') then
      if portee is null and nw>0 and na+nc>0 then
        return renzvi_internal.zvi_erreur('perimetre','Quelles notes veux-tu supprimer ?') ||
          jsonb_build_object('portees',jsonb_build_array('widget','cahier','tous'),'widget',nw,'annotations',na,'chapitres',nc);
      end if;
      if portee is null then
        portee := case when nw=0 and na+nc>0 then 'cahier' else 'widget' end;
        -- Conserver les catégories inspectées dans le hash empêche d'élargir
        -- implicitement une confirmation si des notes apparaissent ailleurs.
        if portee='cahier' then w := null; end if;
      end if;
      n := (case when portee in ('widget','tous') then nw else 0 end) +
           (case when portee in ('cahier','tous') then na+nc else 0 end);
      if n=0 then return renzvi_internal.zvi_erreur('vide','Il n’y a aucune note à supprimer dans cette portée.'); end if;
      message := case portee
        when 'widget' then format('Supprimer le texte du widget Notes (%s caractères) ?',renzvi_internal.zvi_longueur(notes))
        when 'cahier' then format('Supprimer %s note(s) du Cahier (%s de passage, %s de chapitre) ?',n,na,nc)
        else format('Supprimer %s éléments : le texte du widget Notes (%s caractères) et les notes du Cahier (%s de passage, %s de chapitre) ?',n,renzvi_internal.zvi_longueur(notes),na,nc) end;
      if w is not null then suivant := (coalesce(vue->'data','{}')-'zviAjouts') || '{"text":""}'; end if;
      restaurable := octet_length(vue::text) <= 131072;
    elsif o='notes_lire' then message := 'Lire le widget Notes.'; n := nw;
    else
      if o in ('notes_ajouter','notes_creer') then
        notes := concat_ws(E'\n\n',nullif(notes,''),texte);
        message := 'Ajouter ce texte dans le widget Notes.';
      elsif cible is null then
        message := format('Remplacer le texte du widget Notes (%s caractères) par « %s%s » ?',renzvi_internal.zvi_longueur(notes),left(texte,100),case when length(texte)>100 then '…' else '' end);
        notes := texte;
      else
        if position(cible in notes)=0 or position(cible in substring(notes from position(cible in notes)+1))>0 then
          return renzvi_internal.zvi_erreur('cible','Précise un passage unique du widget Notes.');
        end if;
        notes := replace(notes,cible,texte);
        message := format('Dans le widget Notes, remplacer « %s%s » par « %s%s » ?',left(cible,80),case when length(cible)>80 then '…' else '' end,left(texte,100),case when length(texte)>100 then '…' else '' end);
      end if;
      if renzvi_internal.zvi_longueur(notes)>15000 then return renzvi_internal.zvi_erreur('limite','Le widget Notes est limité à 15 000 caractères.'); end if;
      suivant := (coalesce(vue->'data','{}') - case when o='notes_modifier' then 'zviAjouts' else '' end) || jsonb_build_object('text',notes);
      restaurable := true;
    end if;
  else
    w := 'taches'; vue := renzvi_internal.zvi_capture(u,w,false,false);
    items := coalesce(vue#>'{data,items}','[]');
    if jsonb_typeof(items)<>'array' or (vue ? 'data' and jsonb_typeof(vue->'data')<>'object') then
      return renzvi_internal.zvi_erreur('format','Le format des tâches a changé.');
    end if;
    if o='taches_lire' then message := 'Lire la liste de tâches.'; n := jsonb_array_length(items);
    else
      if o='tache_creer' then
        if jsonb_array_length(items)>=100 then return renzvi_internal.zvi_erreur('limite','La liste contient déjà 100 tâches.'); end if;
        t := jsonb_build_object('id',i,'text',texte,'done',false);
        if exists(select from jsonb_array_elements(items) it where it->>'id'=i::text) then return renzvi_internal.zvi_erreur('conflit','Cette tâche existe déjà.'); end if;
        if a ? 'echeance' then t := t || jsonb_build_object('due',a->'echeance'); end if;
        items := jsonb_build_array(t) || items; message := format('Ajouter la tâche « %s ».',texte);
      else
        select count(*),min(ord)::int-1 into n,idx from jsonb_array_elements(items) with ordinality x(it,ord)
        where it->>'id'=cible or lower(it->>'text')=lower(cible);
        if n <> 1 then return renzvi_internal.zvi_erreur('cible','Précise une tâche unique de ta liste.'); end if;
        t := items->idx;
        if o='tache_supprimer' then
          items := items-idx; message := format('Supprimer la tâche « %s » ?',t->>'text');
        else
          if o='tache_cocher' then t := t || jsonb_build_object('done',coalesce(a->'fait','true'::jsonb)); message := 'Modifier le statut de la tâche.';
          else
            message := case when a ? 'texte' then format('Renommer la tâche « %s » en « %s » ?',t->>'text',texte) else 'Modifier l’échéance de la tâche.' end;
            if a ? 'texte' then t := t || jsonb_build_object('text',texte); end if;
            if a ? 'echeance' then
              t := t - 'due';
              if a->'echeance' <> 'null'::jsonb then t := t || jsonb_build_object('due',a->'echeance'); end if;
            end if;
          end if;
          items := jsonb_set(items,array[idx::text],t);
        end if;
      end if;
      suivant := coalesce(vue->'data','{}') || jsonb_build_object('items',items); restaurable := true;
    end if;
  end if;
  if restaurable and (select coalesce(sum(pg_column_size(avant)),0) from renzvi_internal.zvi_propositions where user_id=u and avant is not null)
       + pg_column_size(vue) + 256 > 4194304 then restaurable := false; end if;
  if confirmer and not restaurable and o in ('notes_modifier','notes_supprimer','annotations_supprimer','tache_supprimer','tache_modifier') then
    message := message || ' La restauration sera indisponible.';
  end if;
  apercu := jsonb_strip_nulls(jsonb_build_object('ok',true,'nombre',n,'message',message,'confirmer',confirmer,
     'restaurable',restaurable,'perimetre',portee,'annotations',na,'chapitres',nc));
  return jsonb_build_object('ok',true,'public',apercu,'vue',vue,'hash',encode(renzvi_internal.zvi_empreinte(vue),'hex'),
    'w',w,'suivant',suivant,'passages',passages,'chapitres',chapitres);
end $$;

create function renzvi_internal.zvi_ecrire_widget(u uuid,w text,ancien jsonb,nouveau jsonb) returns timestamptz
language plpgsql set search_path = '' as $$
declare horodatage timestamptz;
begin
  if ancien is null and nouveau is null then return null; end if;
  if ancien is null then
    insert into public.widget_state(user_id,widget,data,updated_at) values(u,w,nouveau,clock_timestamp())
      on conflict(user_id,widget) do nothing returning updated_at into horodatage;
  elsif nouveau is null then
    delete from public.widget_state where user_id=u and widget=w and data=ancien returning updated_at into horodatage;
  else
    update public.widget_state set data=nouveau,updated_at=greatest(clock_timestamp(),updated_at+interval '1 microsecond')
    where user_id=u and widget=w and data=ancien returning updated_at into horodatage;
  end if;
  if not found then raise serialization_failure; end if;
  return horodatage;
end $$;

create function renzvi_internal.zvi_effacer_cahier(u uuid,v jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  -- Retirer la note seule conserve les surlignages et soulignements du passage.
  update public.study_annotations a set note=null,updated_at=clock_timestamp()
  from jsonb_to_recordset(v->'passages') m(id uuid)
  where a.user_id=u and a.id=m.id and (a.surligne or a.souligne);
  delete from public.study_annotations a using jsonb_to_recordset(v->'passages') m(id uuid)
  where a.user_id=u and a.id=m.id and not a.surligne and not a.souligne;
  delete from public.study_notes n using jsonb_to_recordset(v->'chapitres') m(course_id uuid,chapter_id text)
  where n.user_id=u and n.course_id=m.course_id and n.chapter_id=m.chapter_id;
end $$;

create function renzvi_internal.zvi_restaurer_cahier(u uuid,v jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  m public.study_annotations%rowtype; n public.study_notes%rowtype;
begin
  for m in select * from jsonb_populate_recordset(null::public.study_annotations,v->'passages') loop
    if m.user_id<>u or not exists(select from public.study_courses where user_id=u and id=m.course_id) then raise serialization_failure; end if;
    if m.surligne or m.souligne then
      update public.study_annotations a set note=m.note, updated_at=clock_timestamp()
      where a.user_id=u and a.id=m.id and a.note is null
        and (to_jsonb(a)-array['updated_at','note'])=(to_jsonb(m)-array['updated_at','note']);
      if not found then raise serialization_failure; end if;
    else
      insert into public.study_annotations select m.*;
    end if;
  end loop;
  for n in select * from jsonb_populate_recordset(null::public.study_notes,v->'chapitres') loop
    if n.user_id<>u or not exists(select from public.study_courses where user_id=u and id=n.course_id) then raise serialization_failure; end if;
    insert into public.study_notes select n.*;
  end loop;
end $$;

create function renzvi_internal.zvi_outil(p_operation text,p_id uuid,p_outil text,p_args jsonb,p_scope jsonb,p_confirmation uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
<<moteur>>
declare
  u uuid := auth.uid(); sid text := auth.jwt()->>'session_id';
  r renzvi_internal.zvi_propositions%rowtype; plan jsonb; v jsonb; apercu jsonb; resultat jsonb;
  w text; nouveau jsonb; actuel jsonb; horodatage timestamptz; selection jsonb;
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
    if r.outil='annotation_creer' then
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
      'updated_at',horodatage,'cahier',r.outil='annotation_creer' or r.avant->>'passages'='true'))
       || case when w is not null then jsonb_build_object('data',coalesce(v->'data','{}')) else '{}'::jsonb end;
  end if;
  if r.etat='restaure' then return renzvi_internal.zvi_erreur('restaure','Cette action a été annulée.'); end if;
  if r.etat='execute' and r.outil not in ('notes_lire','taches_lire') then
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
  if not (plan->>'ok')::boolean or decode(plan->>'hash','hex') is distinct from r.empreinte then return conflit; end if;
  apercu := plan->'public';
  if (r.apercu->>'restaurable')::boolean and not (apercu->>'restaurable')::boolean then return conflit; end if;
  if plan->>'client'='true' then
    resultat := apercu || jsonb_build_object('client',true,'outil',r.outil,'args',plan->'args','message','Action autorisée.');
  else
    w := plan->>'w'; v := plan->'vue';
    if r.outil in ('notes_lire','taches_lire') then
      update renzvi_internal.zvi_propositions set etat='execute' where user_id=u and id=p_id;
      if r.outil='notes_lire' then
        return apercu || jsonb_build_object('message',coalesce(nullif(v#>>'{data,text}',''),'Le widget Notes est vide.'));
      end if;
      select string_agg((case when it->>'done'='true' then '☑ ' else '☐ ' end) || (it->>'text')
          || coalesce(' · ' || (it->>'due'),''), E'\n' order by ord) into resultat_message
      from jsonb_array_elements(coalesce(v#>'{data,items}','[]')) with ordinality x(it,ord);
      return apercu || jsonb_build_object('message',coalesce(resultat_message,'Ta liste de tâches est vide.'));
    end if;
    if r.outil='annotation_creer' then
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
      'cahier',r.outil='annotation_creer' or (plan->>'passages')::boolean,'message',case r.outil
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

create function public.zvi_outil(p_operation text,p_id uuid,p_outil text default null,p_args jsonb default '{}',p_scope jsonb default '{}',p_confirmation uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select renzvi_internal.zvi_outil(p_operation,p_id,p_outil,p_args,p_scope,p_confirmation);
$$;

-- Les auxiliaires ne sont ni des RPC ni des points d'autorisation.
revoke all on function renzvi_internal.zvi_erreur(text,text), renzvi_internal.zvi_longueur(text),
  renzvi_internal.zvi_arguments(text,jsonb,jsonb), renzvi_internal.zvi_capture(uuid,text,boolean,boolean),
  renzvi_internal.zvi_empreinte(jsonb), renzvi_internal.zvi_interface(uuid,text,jsonb),
  renzvi_internal.zvi_plan(uuid,uuid,text,jsonb,jsonb), renzvi_internal.zvi_ecrire_widget(uuid,text,jsonb,jsonb),
  renzvi_internal.zvi_effacer_cahier(uuid,jsonb), renzvi_internal.zvi_restaurer_cahier(uuid,jsonb),
  renzvi_internal.zvi_outil(text,uuid,text,jsonb,jsonb,uuid), public.zvi_outil(text,uuid,text,jsonb,jsonb,uuid)
  from public,anon,authenticated,service_role;
grant execute on function renzvi_internal.zvi_outil(text,uuid,text,jsonb,jsonb,uuid),
  public.zvi_outil(text,uuid,text,jsonb,jsonb,uuid) to authenticated;
