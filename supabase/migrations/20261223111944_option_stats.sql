-- Anonymous totals of which option students chose. Only for a question whose key the caller can already see,
-- and only once at least 10 students have answered that version.
create function public.option_stats(p_session uuid, p_position int) returns int[]
language plpgsql stable security definer set search_path = '' as
$$
declare vid uuid; res int[]; total int;
begin
  select sq.version_id into vid from public.session_questions sq join public.sessions s on s.id = sq.session_id
  where s.id = p_session and s.user_id = auth.uid() and sq.position = p_position
    and (s.finished_at is not null or s.deadline < now() or (s.mode = 'tutor' and sq.selected is not null));
  if vid is null then return null; end if;

  with latest as (
    select distinct on (s.user_id) sq.selected
    from public.session_questions sq join public.sessions s on s.id = sq.session_id
    where sq.version_id = vid and sq.selected is not null
      and (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now())
    order by s.user_id, sq.answered_at desc
  )
  select array_agg((select count(*)::int from latest where selected = i.n) order by i.n), (select count(*)::int from latest)
  into res, total
  from public.question_versions v, generate_series(0, jsonb_array_length(v.options) - 1) i(n)
  where v.id = vid;

  if total < 10 then return null; end if;
  return res;
end $$;
create index on public.session_questions (version_id);
revoke execute on function public.option_stats(uuid, int) from public, anon;
grant execute on function public.option_stats(uuid, int) to authenticated;
