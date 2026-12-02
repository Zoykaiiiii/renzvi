-- Tests transactionnels dans le Postgres jetable de rls.check.sh.
begin;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); sa uuid := gen_random_uuid(); sb uuid := gen_random_uuid();
  sa2 uuid := gen_random_uuid(); ca uuid := gen_random_uuid(); cb uuid := gen_random_uuid();
  id uuid := gen_random_uuid(); second uuid; ticket uuid; ticket2 uuid; r jsonb; marque uuid := gen_random_uuid();
  passage uuid := gen_random_uuid(); total integer; outil text; args jsonb; verrou uuid;
begin
  insert into auth.users(id) values(a),(b);
  insert into auth.sessions(id,user_id,created_at) values(sa,a,now()),(sb,b,now()),(sa2,a,now());
  insert into public.abonnements(user_id,plan,statut) values(a,'worker','actif'),(b,'worker','actif');
  insert into public.widget_state(user_id,widget,data) values
    (a,'notes','{"text":"Brouillon A","couleur":"rouge"}'),(b,'notes','{"text":"Privé B"}'),
    (a,'ecran','{"widgets":["notes","minuteur","cahier"],"pages":[{"id":"study","name":"Study"}]}');
  insert into public.study_courses(id,user_id,subject,title,kind,file_name,file_size,page_count,text_chars,chapters) values
    (ca,a,'Langue','Cours A','texte','cours.txt',100,1,100,'[{"id":"c1","title":"Chapitre A"}]'),
    (cb,b,'Langue','Cours B','texte','cours.txt',100,1,100,'[]');
  insert into public.study_annotations(id,user_id,course_id,kind,page,pos,length,quote,surligne,note) values
    (marque,a,ca,'passage',0,1,3,'abc',true,'note A'),(passage,a,ca,'passage',0,5,2,'de',false,'note B'),
    (gen_random_uuid(),b,cb,'passage',0,1,3,'xyz',true,'note privée de B');
  insert into public.study_notes(user_id,course_id,chapter_id,body) values(a,ca,'c1','Notes du chapitre'),(b,cb,'c2','Notes chapitre B');

  set local role anon;
  begin perform public.zvi_outil('preparer',id,'notes_lire'); raise exception 'RPC accessible à anon';
    exception when insufficient_privilege then null; end;
  begin perform public.compte_ajouter(id,'Événement','2026-12-04'); raise exception 'RPC accessible à anon';
    exception when insufficient_privilege then null; end;
  set local role authenticated;
  perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',sb)::text,true);
  assert public.zvi_outil('preparer',id,'notes_lire')->>'raison'='session';
  perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',sa)::text,true);
  r := public.compte_ajouter(id,'Finir la landing page','2026-12-04');
  assert r->>'ok'='true' and r#>>'{data,items,0,date}'='2026-12-04',r::text;
  assert public.compte_ajouter(id,'Finir la landing page','2026-12-04')->>'deja'='true';
  assert public.compte_ajouter(id,'Finir la landing page','2026-12-05')->>'raison'='invalide';
  assert public.compte_ajouter(gen_random_uuid(),repeat('x',61),'2026-12-05')->>'raison'='invalide';
  assert (select jsonb_array_length(data->'items') from public.widget_state where widget='compte')=1;
  perform set_config('request.jwt.claims',json_build_object('sub',b,'session_id',sb)::text,true);
  assert not exists(select from public.widget_state where widget='compte');
  assert public.compte_ajouter(id,'Autre compte','2026-12-06')#>>'{data,items,0,title}'='Autre compte';
  perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',sa)::text,true);
  assert (select data#>>'{items,0,title}' from public.widget_state where widget='compte')='Finir la landing page';
  begin perform renzvi_internal.zvi_capture(b,'notes',false,false); raise exception 'Lecture directe intercompte';
    exception when insufficient_privilege then null; end;
  begin perform * from renzvi_internal.zvi_propositions; raise exception 'Reçus accessibles directement';
    exception when insufficient_privilege then null; end;

  r:=public.zvi_outil('preparer',id,'notes_lire','{"user_id":"x"}'); assert r->>'raison'='arguments',r::text;
  r:=public.zvi_outil('preparer',id,'notes_lire'); assert (r->>'ok')::boolean and not (r::text like '%Brouillon%'),r::text; ticket:=(r->>'confirmation')::uuid;
  assert public.zvi_outil('preparer',id,'notes_lire')->>'confirmation'=ticket::text;
  assert public.zvi_outil('preparer',id,'taches_lire')->>'raison'='identifiant';
  perform set_config('request.jwt.claims',json_build_object('sub',b,'session_id',sb)::text,true);
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'raison'='confirmation';
  perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',sa2)::text,true);
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'raison'='confirmation';
  perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',sa)::text,true);
  assert public.zvi_outil('executer',id,p_confirmation=>gen_random_uuid())->>'raison'='confirmation';
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'message'='Brouillon A';
  assert public.zvi_outil('preparer',gen_random_uuid(),'cours_ouvrir',jsonb_build_object('cible',cb))->>'raison'='cible';
  assert public.zvi_outil('preparer',gen_random_uuid(),'annotation_creer','{"texte":"N"}','{}')->>'raison'='arguments';
  assert public.zvi_outil('preparer',gen_random_uuid(),'annotation_creer','{"texte":"N"}',
    jsonb_build_object('selection',jsonb_build_object('course_id',cb,'page',0,'pos',0,'length',1,'quote','x')))->>'raison'='selection';

  -- Les trois périmètres : le texte entier est un élément, chaque passage et
  -- chaque note de chapitre est compté séparément. Un signet reste un signet.
  id:=gen_random_uuid();
  r:=public.zvi_outil('preparer',id,'notes_supprimer');
  assert r->>'raison'='perimetre' and r->>'widget'='1' and r->>'annotations'='2' and r->>'chapitres'='1',r::text;
  r:=public.zvi_outil('preparer',id,'notes_supprimer','{"perimetre":"tous"}');
  assert r->>'nombre'='4' and r->>'confirmer'='true',r::text; ticket:=(r->>'confirmation')::uuid;
  assert public.zvi_outil('executer',id,p_args=>'{"perimetre":"widget"}',p_confirmation=>ticket)->>'raison'='confirmation';
  r:=public.zvi_outil('executer',id,p_confirmation=>ticket);
  assert r#>>'{data,text}'='' and r#>>'{data,couleur}'='rouge' and r->>'restaurable'='true',r::text;
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'deja'='true';
  assert exists(select from public.study_annotations an where an.id=marque and surligne and note is null);
  assert not exists(select from public.study_annotations an where an.id=passage);
  assert not exists(select from public.study_notes where user_id=a);
  r:=public.zvi_outil('annuler',id,p_confirmation=>ticket);
  assert r#>>'{data,text}'='Brouillon A' and r->>'cahier'='true',r::text;
  assert exists(select from public.study_annotations an where an.id=marque and note='note A' and surligne);
  assert exists(select from public.study_annotations an where an.id=passage and note='note B');
  assert exists(select from public.study_notes where course_id=ca and body='Notes du chapitre');
  assert public.zvi_outil('annuler',id,p_confirmation=>ticket)->>'deja'='true';
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'raison'='restaure';

  id:=gen_random_uuid(); ticket:=(public.zvi_outil('preparer',id,'notes_supprimer','{"perimetre":"widget"}')->>'confirmation')::uuid;
  update public.widget_state set data=data||'{"text":"Saisie plus récente"}' where user_id=a and widget='notes';
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'raison'='conflit';
  assert (select data->>'text' from public.widget_state where user_id=a and widget='notes')='Saisie plus récente';
  assert public.zvi_outil('abandonner',id,p_confirmation=>ticket)->>'ok'='true';
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'raison'='abandonne';

  id:=gen_random_uuid(); ticket:=(public.zvi_outil('preparer',id,'annotations_supprimer','{"perimetre":"cahier"}')->>'confirmation')::uuid;
  update public.study_annotations set note='Modification récente' where study_annotations.id=marque;
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'raison'='conflit';
  assert exists(select from public.study_annotations an where an.id=marque and note='Modification récente');

  -- Un retry de création ne duplique pas la tâche. Les deux annulations dans
  -- l'ordre inverse ramènent jusqu'à l'absence originelle de ligne du widget.
  id:=gen_random_uuid(); second:=gen_random_uuid();
  ticket:=(public.zvi_outil('preparer',id,'tache_creer','{"texte":"Première","echeance":"2026-12-05"}')->>'confirmation')::uuid;
  ticket2:=(public.zvi_outil('preparer',second,'tache_creer','{"texte":"Deuxième"}')->>'confirmation')::uuid;
  r:=public.zvi_outil('executer',id,p_confirmation=>ticket); assert r#>>'{data,items,0,due}'='2026-12-05',r::text;
  r:=public.zvi_outil('executer',second,p_confirmation=>ticket2); assert jsonb_array_length(r#>'{data,items}')=2;
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)#>>'{data,items,0,text}'='Deuxième';
  assert public.zvi_outil('annuler',id,p_confirmation=>ticket)->>'raison'='conflit';
  assert public.zvi_outil('annuler',second,p_confirmation=>ticket2)->>'ok'='true';
  assert public.zvi_outil('annuler',id,p_confirmation=>ticket)->>'ok'='true';
  assert not exists(select from public.widget_state where user_id=a and widget='taches');


  -- La lecture Aujourd'hui ignore toute cible fournie par l'appelant.
  assert public.zvi_outil('preparer',gen_random_uuid(),'taches_aujourdhui',jsonb_build_object('user_id',b))->>'raison'='arguments';
  insert into public.widget_state(user_id,widget,data) values(a,'taches','{"items":[{"text":"À faire","done":false}]}');
  id:=gen_random_uuid();
  ticket:=(public.zvi_outil('preparer',id,'taches_aujourdhui')->>'confirmation')::uuid;
  r:=public.zvi_outil('executer',id,p_confirmation=>ticket);
  assert r#>>'{taches,0,text}'='À faire',r::text;
  assert public.zvi_outil('preparer',gen_random_uuid(),'vol_demarrer','{"minutes":4}')->>'raison'='arguments';
  assert public.zvi_outil('preparer',gen_random_uuid(),'vol_demarrer','{"minutes":"non"}')->>'raison'='arguments';
  assert public.zvi_outil('preparer',gen_random_uuid(),'vol_demarrer','{"minutes":25}')->>'raison'='cible';
  update public.widget_state set data=jsonb_set(data,'{widgets}',(data->'widgets')||'["vol"]') where user_id=a and widget='ecran';
  id:=gen_random_uuid();
  ticket:=(public.zvi_outil('preparer',id,'vol_demarrer','{"minutes":25}')->>'confirmation')::uuid;
  r:=public.zvi_outil('executer',id,p_confirmation=>ticket);
  assert r->>'outil'='vol_demarrer' and r#>>'{args,minutes}'='25' and r->>'client'='true',r::text;

  -- Plusieurs notes donnent un choix, puis la modification ciblée et son annulation utilisent le reçu.
  r:=public.zvi_outil('preparer',gen_random_uuid(),'note_supprimer');
  assert r->>'raison'='note_ambigue' and jsonb_array_length(r->'choix')=4 and r::text not like '%privée%',r::text;
  assert public.zvi_outil('preparer',gen_random_uuid(),'note_supprimer',jsonb_build_object('cible','c:'||cb||':c2'))->>'raison'='cible';
  id:=gen_random_uuid();
  r:=public.zvi_outil('preparer',id,'note_reecrire',jsonb_build_object('texte','Chapitre réécrit','cible','Chapitre A'));
  assert r->>'confirmer'='false' and r->>'restaurable'='true',r::text; ticket:=(r->>'confirmation')::uuid;
  r:=public.zvi_outil('executer',id,p_confirmation=>ticket);
  assert r->>'cahier'='true' and exists(select from public.study_notes where course_id=ca and body='Chapitre réécrit'),r::text;
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'deja'='true';
  assert public.zvi_outil('annuler',id,p_confirmation=>ticket)->>'ok'='true';
  assert exists(select from public.study_notes where course_id=ca and body='Notes du chapitre');

  for outil in select unnest(array['a:'||marque,'a:'||passage,'c:'||ca||':c1','widget'])
  loop
    id:=gen_random_uuid();
    r:=public.zvi_outil('preparer',id,'note_supprimer',jsonb_build_object('cible',outil));
    assert r->>'confirmer'='false',r::text; ticket:=(r->>'confirmation')::uuid;
    r:=public.zvi_outil('executer',id,p_confirmation=>ticket);
    assert r->>'ok'='true' and r->>'restaurable'='true',r::text;
    if outil='a:'||marque then
      assert exists(select from public.study_annotations an where an.id=marque and surligne and note is null);
    end if;
    if outil='widget' then assert r#>>'{data,text}'='',r::text; end if;
    r:=public.zvi_outil('annuler',id,p_confirmation=>ticket);
    assert r->>'ok'='true',r::text;
  end loop;
  assert exists(select from public.study_annotations an where an.id=passage and note='note B');
  assert exists(select from public.study_annotations an where an.id=marque and note='Modification récente' and surligne);
  assert exists(select from public.study_notes where course_id=ca and body='Notes du chapitre');
  assert (select data->>'text' from public.widget_state where user_id=a and widget='notes')='Saisie plus récente';

  for outil,args in select * from (values
    ('widget_ajouter','{"cible":"taches","mode":"study"}'::jsonb),('widget_ouvrir','{"cible":"notes"}'),
    ('widget_retirer','{"cible":"notes"}'),('widget_deplacer','{"cible":"notes","page":1}'),
    ('widget_redimensionner','{"cible":"notes","largeur":4,"hauteur":3}'),
    ('mode_ouvrir','{"cible":"Study"}'),('page_ouvrir','{"page":1,"mode":"study"}'),
    ('cours_ouvrir',jsonb_build_object('cible',ca)),('chapitre_ouvrir',jsonb_build_object('cible',ca,'chapitre','c1')),
    ('focus_demarrer','{"minutes":25}'),('focus_pause','{}'),('focus_reprendre','{}'),('focus_arreter','{}')) x(o,args)
  loop
    if outil like 'focus_%' then
      insert into public.widget_state(user_id,widget,data) values(a,'minuteur',
        jsonb_build_object('run',case when outil in ('focus_pause','focus_arreter') then jsonb_build_object('end',floor(extract(epoch from now())*1000)+60000)
                                      when outil='focus_reprendre' then '{"left":60000}'::jsonb else 'null'::jsonb end))
        on conflict(user_id,widget) do update set data=excluded.data;
    end if;
    id:=gen_random_uuid(); r:=public.zvi_outil('preparer',id,outil,args);
    assert r->>'ok'='true',outil||r::text; ticket:=(r->>'confirmation')::uuid;
    r:=public.zvi_outil('executer',id,p_confirmation=>ticket); assert r->>'client'='true' and r->>'outil'=outil,r::text;
  end loop;

  id:=gen_random_uuid();
  ticket:=(public.zvi_outil('preparer',id,'annotation_creer','{"texte":"Mon passage"}',
    jsonb_build_object('selection',jsonb_build_object('course_id',ca,'page',0,'pos',2,'length',2,'quote','😀')))->>'confirmation')::uuid;
  r:=public.zvi_outil('executer',id,p_confirmation=>ticket);
  assert r->>'ok'='true' and exists(select from public.study_annotations where user_id=a and quote='😀' and note='Mon passage'),r::text;
  assert public.zvi_outil('annuler',id,p_confirmation=>ticket)->>'ok'='true';

  id:=gen_random_uuid();
  ticket:=(public.zvi_outil('preparer',id,'notes_ajouter','{"texte":"Nouvelle note"}')->>'confirmation')::uuid;
  reset role; update public.abonnements set fin=now()-interval '1 minute' where user_id=a;
  set local role authenticated;
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'raison'='plan_worker';
  assert public.zvi_outil('preparer',gen_random_uuid(),'taches_lire')->>'raison'='plan_worker';
  reset role; update public.abonnements set fin=null where user_id=a; delete from auth.sessions where sessions.id=sa;
  set local role authenticated;
  assert public.zvi_outil('executer',id,p_confirmation=>ticket)->>'raison'='session';
  perform set_config('request.jwt.claims',json_build_object('sub',b,'session_id',sb)::text,true);
  assert (select data->>'text' from public.widget_state where widget='notes')='Privé B';
  assert exists(select from public.study_annotations where user_id=b and note='note privée de B');
  assert exists(select from public.study_notes where user_id=b and body='Notes chapitre B');
end $$;
rollback;
