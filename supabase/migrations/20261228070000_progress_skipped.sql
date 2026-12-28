-- Questions left unanswered in tests that are over, for the Progress breakdown. Read only.
create function public.my_skipped() returns int language sql stable security definer set search_path = '' as
$$
  select count(*)::int
  from public.session_questions sq join public.sessions s on s.id = sq.session_id
  where s.user_id = auth.uid() and sq.selected is null and (s.finished_at is not null or s.deadline < now())
    and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
    and s.created_at > now() - interval '366 days'
    and exists (select 1 from public.session_questions a where a.session_id = s.id and a.selected is not null)
$$;
revoke execute on function public.my_skipped() from public, anon;
grant execute on function public.my_skipped() to authenticated;
