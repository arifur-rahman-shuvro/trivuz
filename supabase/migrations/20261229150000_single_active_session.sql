-- One account, one signed-in device. A new sign-in ends every earlier one, and a token from an
-- ended session is refused at once rather than when it expires.
create schema if not exists guard; -- not exposed by the API
grant usage on schema guard to anon, authenticated;

-- True for callers that are not a signed-in person, and for people whose session still exists.
create function guard.session_is_live() returns boolean
language sql stable security definer set search_path = '' as $f$
  select coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' or exists (
    select 1 from auth.sessions
    where id = nullif(auth.jwt() ->> 'session_id', '')::uuid and user_id = auth.uid())
$f$;

-- PostgREST runs this before every request.
create function guard.check_session() returns void
language plpgsql stable set search_path = '' as $f$
begin
  if not guard.session_is_live() then
    raise sqlstate 'PT401' using message = 'SESSION_REVOKED', hint = 'Signed in on another device';
  end if;
end $f$;

-- The lock makes two sign-ins at the same moment take turns, so only one session survives.
create function guard.keep_newest_session() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  delete from auth.sessions where user_id = new.user_id and id <> new.id; -- refresh tokens go with it
  return new;
end $f$;

revoke all on function guard.session_is_live(), guard.check_session(), guard.keep_newest_session() from public;
grant execute on function guard.session_is_live(), guard.check_session() to anon, authenticated;

create trigger keep_newest_session after insert on auth.sessions
  for each row execute function guard.keep_newest_session();

-- Files do not pass through PostgREST, so they need their own rule.
create policy live_session_only on storage.objects as restrictive for all to authenticated
  using ((select guard.session_is_live())) with check ((select guard.session_is_live()));

alter role authenticator set pgrst.db_pre_request = 'guard.check_session';
notify pgrst, 'reload config';
