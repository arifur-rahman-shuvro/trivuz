-- Questions of an exam that has not finished releasing answers are hidden from every other picker.
create or replace function public.locked_questions() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select x.question_id from public.exam_questions x join public.exams e on e.id = x.exam_id
  where e.status = 'published' and greatest(e.opens_at, e.closes_at, e.release_at) > now()
$$;
revoke all on function public.locked_questions() from public, anon, authenticated;

do $do$
declare f text; def text; mark constant text := $q$q.status = 'published'$q$;
begin
  foreach f in array array['create_session','start_boss','start_daily_challenge','match_pool','offline_pack','my_revision','qbank_counts','subtopic_counts'] loop
    select pg_get_functiondef(oid) into strict def from pg_proc where pronamespace = 'public'::regnamespace and proname = f;
    if position(mark in def) = 0 then raise exception '% changed', f; end if;
    execute replace(def, mark, mark || ' and q.id not in (select public.locked_questions())');
  end loop;

  -- The phone may report less time than really passed, never more.
  select pg_get_functiondef(oid) into strict def from pg_proc where pronamespace = 'public'::regnamespace and proname = 'answer_question';
  if position($q$seconds = least(greatest(coalesce(p_seconds,0),0), 3600)$q$ in def) = 0 then raise exception 'answer_question changed'; end if;
  execute replace(def, $q$seconds = least(greatest(coalesce(p_seconds,0),0), 3600)$q$,
    $q$seconds = least(greatest(coalesce(p_seconds,0),0), 3600, coalesce(sq.seconds,0) + ceil(extract(epoch from now() -
      coalesce((select max(x.answered_at) from public.session_questions x where x.session_id = p_session), s.created_at)))::int)$q$);
end $do$;
