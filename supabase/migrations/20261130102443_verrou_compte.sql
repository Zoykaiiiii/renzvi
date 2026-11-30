create schema if not exists renzvi_internal;
create extension if not exists pgcrypto with schema extensions;
grant usage on schema renzvi_internal to authenticated;

create table renzvi_internal.verrous_compte (
  user_id uuid primary key references auth.users(id) on delete cascade,
  empreinte text not null,
  revision uuid not null default gen_random_uuid(),
  auto integer not null default 0 check (auto in (0, 5, 15, 30)),
  echecs integer not null default 0,
  attendre timestamptz,
  recuperation timestamptz
);

alter table renzvi_internal.verrous_compte enable row level security;
revoke all on renzvi_internal.verrous_compte from public, anon, authenticated;

create function renzvi_internal.verrou_compte(
  p_action text, p_code text, p_nouveau text, p_auto integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  compte uuid := auth.uid();
  session_id text := auth.jwt() ->> 'session_id';
  verrou renzvi_internal.verrous_compte%rowtype;
  instant timestamptz;
  reussi boolean := false;
begin
  if compte is null then
    raise insufficient_privilege;
  end if;
  if p_action is null or p_action not in ('etat', 'verifier', 'definir', 'desactiver', 'auto', 'recuperer') then
    return jsonb_build_object('ok', false);
  end if;

  -- Sérialise les essais et la première inscription sur plusieurs appareils.
  perform pg_advisory_xact_lock(hashtext('verrou_compte'), hashtext(compte::text));
  instant := clock_timestamp();
  select * into verrou from renzvi_internal.verrous_compte where user_id = compte;

  if p_action = 'etat' then
    if verrou.recuperation > instant - interval '15 minutes' and exists (
      select 1 from auth.sessions s
      where s.id = case when session_id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then session_id::uuid end
        and s.user_id = compte and s.created_at > verrou.recuperation
    ) then
      delete from renzvi_internal.verrous_compte where user_id = compte;
      verrou := null;
    end if;
    reussi := true;
  elsif p_action = 'recuperer' and verrou.revision is not null then
    update renzvi_internal.verrous_compte set recuperation = instant where user_id = compte;
    reussi := true;
  elsif p_action = 'auto' and verrou.revision is not null and p_auto in (0, 5, 15, 30) then
    update renzvi_internal.verrous_compte set auto = p_auto where user_id = compte returning * into verrou;
    reussi := true;
  elsif p_action = 'definir' and (
      p_nouveau is null or p_nouveau !~ '^[0-9]{6}$' or p_nouveau ~ '^([0-9])\1{5}$'
      or position(p_nouveau in '0123456789') > 0 or position(p_nouveau in '9876543210') > 0
      or p_nouveau in ('121212', '112233', '123123', '696969', '159753')
    ) then
    reussi := false;
  elsif p_action in ('verifier', 'definir', 'desactiver') then
    if verrou.revision is null then
      reussi := p_action = 'definir' and p_code is null;
    elsif not coalesce(verrou.attendre > instant, false) and p_code ~ '^[0-9]{6}$' then
      reussi := extensions.crypt(p_code, verrou.empreinte) = verrou.empreinte;
      update renzvi_internal.verrous_compte
      set echecs = case when reussi then 0 else least(10, verrou.echecs + 1) end,
          attendre = case when not reussi and verrou.echecs >= 4
            then instant + make_interval(secs => least(900, 30 * (1 << (verrou.echecs - 4))))
          end
      where user_id = compte returning * into verrou;
    end if;

    if reussi and p_action = 'definir' then
      insert into renzvi_internal.verrous_compte as v (user_id, empreinte, auto)
        values (compte, extensions.crypt(p_nouveau, extensions.gen_salt('bf', 10)),
          coalesce(verrou.auto, case when p_auto in (0, 5, 15, 30) then p_auto else 0 end))
      on conflict (user_id) do update
        set empreinte = excluded.empreinte, revision = excluded.revision, recuperation = null
      returning * into verrou;
    elsif reussi and p_action = 'desactiver' then
      delete from renzvi_internal.verrous_compte where user_id = compte;
      verrou := null;
    end if;
  end if;

  return jsonb_build_object('ok', reussi, 'revision', verrou.revision, 'auto', verrou.auto,
    'fails', coalesce(verrou.echecs, 0), 'until', coalesce(floor(extract(epoch from verrou.attendre) * 1000), 0));
end;
$$;

create function public.verrou_compte(
  p_action text, p_code text default null, p_nouveau text default null, p_auto integer default null
) returns jsonb
language sql security invoker set search_path = '' as $$
  select renzvi_internal.verrou_compte(p_action, p_code, p_nouveau, p_auto);
$$;

revoke all on function renzvi_internal.verrou_compte(text, text, text, integer) from public, anon, authenticated;
revoke all on function public.verrou_compte(text, text, text, integer) from public, anon, authenticated;
grant execute on function renzvi_internal.verrou_compte(text, text, text, integer) to authenticated;
grant execute on function public.verrou_compte(text, text, text, integer) to authenticated;
