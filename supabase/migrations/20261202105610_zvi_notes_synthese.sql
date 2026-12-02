alter function renzvi_internal.zvi_arguments(text,jsonb,jsonb) rename to zvi_arguments_avant_synthese;
alter function renzvi_internal.zvi_plan(uuid,uuid,text,jsonb,jsonb) rename to zvi_plan_avant_synthese;

create function renzvi_internal.zvi_arguments(o text, a jsonb, s jsonb) returns boolean
language plpgsql set search_path = '' as $$
begin
  if o='note_reecrire' and a ? 'extrait' then
    return not (a ? 'ajouter') and a ? 'cible' and jsonb_typeof(a->'extrait')='string'
      and char_length(a->>'extrait') between 1 and 16000
      and renzvi_internal.zvi_arguments_avant_synthese(o,a-'extrait',s);
  elsif o='note_reecrire' and a ? 'ajouter' then
    return a->'ajouter'='true'::jsonb and a->>'perimetre'='cahier'
      and coalesce((a->>'cible') ~ '^c:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[A-Za-z0-9_-]{1,40}$',false)
      and renzvi_internal.zvi_arguments_avant_synthese(o,a-'ajouter',s);
  end if;
  return renzvi_internal.zvi_arguments_avant_synthese(o,a,s);
end $$;

create function renzvi_internal.zvi_plan(u uuid,i uuid,o text,a jsonb,s jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  p jsonb; vue jsonb; suivant jsonb; cle text;
  extrait text := a->>'extrait'; ajout text := a->>'texte'; avant text; champ text;
begin
  p := renzvi_internal.zvi_plan_avant_synthese(u,i,o,a-array['extrait','ajouter'],s);
  if o<>'note_reecrire' or not (a ?| array['extrait','ajouter']) then return p; end if;
  if a ? 'ajouter' and p->>'raison'='cible' then
    cle := a->>'cible';
    if not exists(select from public.study_courses c, lateral jsonb_array_elements(c.chapters) ch
        where c.user_id=u and c.id=substring(cle from 3 for 36)::uuid and ch->>'id'=substring(cle from 40)) then
      return p;
    end if;
    vue := renzvi_internal.zvi_note_vue(u,cle);
    if vue->'ligne' is distinct from 'null'::jsonb then
      return renzvi_internal.zvi_erreur('conflit','La note du chapitre a changé. Réessaie.');
    end if;
    suivant := jsonb_build_object('ligne',jsonb_build_object('user_id',u,'course_id',substring(cle from 3 for 36),
      'chapter_id',substring(cle from 40),'body',ajout,'updated_at',clock_timestamp()));
    return jsonb_build_object('ok',true,
      'public',jsonb_build_object('ok',true,'nombre',1,'confirmer',false,'restaurable',true,'cible_note',cle),
      'note',cle,'vue',vue,'suivant',suivant,'hash',encode(renzvi_internal.zvi_empreinte(jsonb_build_array(cle,vue)),'hex'));
  end if;
  if p->>'ok' is distinct from 'true' then return p; end if;
  cle := p->>'note';
  vue := p->'vue';
  if cle='widget' then
    avant := vue#>>'{data,text}';
    if (select count(*) from regexp_split_to_table(avant,E'\n[\t ]*\n') bloc where bloc=extrait) <> 1
      or strpos(substring(avant from strpos(avant,extrait)+length(extrait)),extrait)>0
      or (strpos(avant,extrait)>1 and right(left(avant,strpos(avant,extrait)-1),1)<>E'\n') then
      return renzvi_internal.zvi_erreur('conflit','Le texte de la note a changé ou apparaît plusieurs fois. Précise la note.');
    end if;
    suivant := jsonb_set(p->'suivant','{data,text}',to_jsonb(overlay(avant placing ajout from strpos(avant,extrait) for length(extrait))));
  else
    champ := case when left(cle,2)='a:' then 'note' else 'body' end;
    avant := vue->'ligne'->>champ;
    if a ? 'ajouter' then
      ajout := avant || E'\n\n' || ajout;
    elsif avant is distinct from extrait then
      return renzvi_internal.zvi_erreur('conflit','Le texte de la note a changé. Demande une nouvelle synthèse.');
    end if;
    suivant := jsonb_set(vue,array['ligne',champ],to_jsonb(ajout));
  end if;
  return jsonb_set(p,'{suivant}',suivant);
end $$;

revoke all on function renzvi_internal.zvi_arguments(text,jsonb,jsonb),
  renzvi_internal.zvi_plan(uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated,service_role;
