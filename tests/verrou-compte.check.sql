begin;
do $$
declare
  compte uuid := gen_random_uuid();
  autre uuid := gen_random_uuid();
  session_avant uuid := gen_random_uuid();
  session_apres uuid := gen_random_uuid();
  r jsonb;
begin
  insert into auth.users(id) values (compte), (autre);
  insert into auth.sessions values (session_avant, compte, clock_timestamp() - interval '1 minute');
  set local role anon;
  begin
    perform public.verrou_compte('etat');
    raise exception 'Accès anonyme au verrou';
  exception when insufficient_privilege then null;
  end;

  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', compte, 'session_id', session_avant)::text, true);
  set local role authenticated;
  assert not (public.verrou_compte('definir', p_nouveau => '111111')->>'ok')::boolean;
  r := public.verrou_compte('definir', p_nouveau => '482915', p_auto => 15);
  assert (r->>'ok')::boolean and r->>'revision' is not null and r->>'auto' = '15';
  assert not (r ? 'empreinte');
  assert not (public.verrou_compte('definir', p_nouveau => '593817')->>'ok')::boolean;
  assert (public.verrou_compte('verifier', '482915')->>'ok')::boolean;
  assert (public.verrou_compte('definir', '482915', '593817')->>'ok')::boolean;
  assert not (public.verrou_compte('verifier', '482915')->>'ok')::boolean;
  assert (public.verrou_compte('verifier', '593817')->>'ok')::boolean;

  perform set_config('request.jwt.claims', json_build_object('sub', autre)::text, true);
  assert public.verrou_compte('etat')->>'revision' is null;
  begin
    perform empreinte from renzvi_internal.verrous_compte;
    raise exception 'Lecture de l’empreinte par le navigateur';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', compte, 'session_id', session_avant)::text, true);
  for i in 1..5 loop
    r := public.verrou_compte('verifier', '000000');
    assert (r->>'fails')::integer = i;
  end loop;
  assert (public.verrou_compte('etat')->>'until')::numeric > 0;
  assert not (public.verrou_compte('verifier', '593817')->>'ok')::boolean;
  assert not (public.verrou_compte('desactiver', '593817')->>'ok')::boolean;

  assert (public.verrou_compte('recuperer')->>'ok')::boolean;
  assert public.verrou_compte('etat')->>'revision' is not null;
  reset role;
  insert into auth.sessions values (session_apres, compte, clock_timestamp());
  perform set_config('request.jwt.claims', json_build_object('sub', compte, 'session_id', session_apres)::text, true);
  set local role authenticated;
  assert public.verrou_compte('etat')->>'revision' is null;
  assert (public.verrou_compte('definir', p_nouveau => '482915')->>'ok')::boolean;
  assert (public.verrou_compte('desactiver', '482915')->>'ok')::boolean;
  assert public.verrou_compte('etat')->>'revision' is null;
end;
$$;
rollback;
