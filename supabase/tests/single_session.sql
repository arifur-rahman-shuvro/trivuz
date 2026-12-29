-- One active session per account. Rolled back by the final error; "PASSED" means OK.
do $t$
declare u uuid := gen_random_uuid(); other uuid := gen_random_uuid(); a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
begin
  insert into auth.users(id, email) values (u, 'one@x.test'), (other, 'two@x.test');
  insert into auth.sessions(id, user_id, created_at, updated_at) values (c, other, now(), now());
  insert into auth.sessions(id, user_id, created_at, updated_at) values (a, u, now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'session_id', a)::text, true);
  perform guard.check_session();

  insert into auth.sessions(id, user_id, created_at, updated_at) values (b, u, now(), now());
  if (select count(*) from auth.sessions where user_id = u) <> 1 then raise exception 'two sessions'; end if;
  if not exists (select 1 from auth.sessions where id = c) then raise exception 'another person was signed out'; end if;
  if guard.session_is_live() then raise exception 'old token still accepted'; end if;
  begin
    perform guard.check_session();
    raise exception 'old request allowed';
  exception when sqlstate 'PT401' then null; end;

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'session_id', b)::text, true);
  perform guard.check_session();
  delete from auth.sessions where id = b; -- logout
  if guard.session_is_live() then raise exception 'logged out token accepted'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  if guard.session_is_live() then raise exception 'token without a session accepted'; end if;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform guard.check_session();
  raise exception 'PASSED';
end $t$;
