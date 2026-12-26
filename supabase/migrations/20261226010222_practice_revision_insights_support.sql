-- Retry mistakes, ten-minute mission, "attempted" pool, mistake reasons, insights, problem reports, question quality.
do $do$
declare def text;
begin
  select pg_get_functiondef(oid) into strict def from pg_proc where pronamespace = 'public'::regnamespace and proname = 'create_session';
  if position($q$'bookmarked') then$q$ in def) = 0 or position($q$or (p_filter = 'incorrect'$q$ in def) = 0 then raise exception 'create_session changed'; end if;
  def := replace(def, $q$'bookmarked') then$q$, $q$'bookmarked','attempted') then$q$);
  execute replace(def, $q$or (p_filter = 'incorrect'$q$, $q$or (p_filter = 'attempted' and r.question_id is not null)
        or (p_filter = 'incorrect'$q$);
end $do$;

create function public.retry_session(p_session uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.sessions; sid uuid; n int;
begin
  select * into s from public.sessions where id = p_session and user_id = auth.uid();
  if not found then raise exception 'Session not found'; end if;
  if (s.finished_at is null and coalesce(s.deadline > now(), true)) or not coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
    then raise exception 'Answers are not out yet'; end if;
  if (select count(*) from public.sessions where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 60 then raise exception 'Too many tests in one hour'; end if;
  insert into public.sessions(user_id, mode) values (auth.uid(), 'tutor') returning id into sid;
  insert into public.session_questions(session_id, position, question_id, version_id)
  select sid, row_number() over (order by sq.position), q.id, q.current_version_id
  from public.session_questions sq
  join public.question_versions v on v.id = sq.version_id
  join public.questions q on q.id = sq.question_id
  where sq.session_id = s.id and sq.selected is distinct from v.correct
    and q.status = 'published' and q.id not in (select public.locked_questions());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'No mistakes to retry'; end if;
  return sid;
end $$;

-- Ten questions: up to 4 due for revision, up to 3 from topics with mistakes, then new ones.
create function public.start_mission() returns uuid
language plpgsql security definer set search_path = '' as $$
declare sid uuid; n int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if (select count(*) from public.sessions where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 60 then raise exception 'Too many tests in one hour'; end if;
  insert into public.sessions(user_id, mode) values (auth.uid(), 'tutor') returning id into sid;
  with rev as (select * from public.my_revision()),
  done as (select question_id from public.my_last_results()),
  pool as (
    select q.id, q.current_version_id as vid, q.topic_id from public.questions q
    join public.topics t on t.id = q.topic_id join public.chapters c on c.id = t.chapter_id
    where q.status = 'published' and q.id not in (select public.locked_questions()) and c.subject_id in (select public.my_subject_ids())
  ), tagged as (
    select p.id, p.vid, case
      when exists (select 1 from rev r where r.question_id = p.id and r.due <= r.today and r.state <> 'mastered') then 1
      when p.topic_id in (select topic_id from rev where wrong > 0) and p.id not in (select question_id from done) then 2
      when p.id not in (select question_id from done) then 3 else 4 end as bucket
    from pool p
  ), ranked as (
    select id, vid, bucket, row_number() over (partition by bucket order by random()) as k from tagged
  ), picked as (
    select id, vid, bucket, k from ranked
    order by (bucket = 1 and k <= 4 or bucket = 2 and k <= 3 or bucket = 3) desc, bucket, k limit 10
  )
  insert into public.session_questions(session_id, position, question_id, version_id)
  select sid, row_number() over (order by bucket, k), id, vid from picked;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'No questions yet'; end if;
  return sid;
end $$;

alter table public.session_questions add column reason text check (reason in ('unknown','misread','calculation','forgot'));

create function public.set_reason(p_session uuid, p_position int, p_reason text) returns void
language sql security definer set search_path = '' as $$
  update public.session_questions sq set reason = p_reason
  from public.sessions s, public.question_versions v
  where s.id = sq.session_id and s.id = p_session and s.user_id = auth.uid() and sq.position = p_position and v.id = sq.version_id
    and sq.selected is distinct from v.correct and (s.mode = 'tutor' and sq.selected is not null or s.finished_at is not null)
    and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
$$;

create function public.my_insights() returns jsonb
language sql stable security definer set search_path = '' as $$
  with a as (
    select sq.question_id, sq.selected = v.correct as ok, sq.confidence, sq.reason, sq.seconds, coalesce(sq.answered_at, s.created_at) as at,
      t.id as topic_id, t.name as topic, c.name as chapter, su.name as subject
    from public.session_questions sq
    join public.sessions s on s.id = sq.session_id
    join public.question_versions v on v.id = sq.version_id
    join public.questions q on q.id = sq.question_id
    join public.topics t on t.id = q.topic_id join public.chapters c on c.id = t.chapter_id join public.subjects su on su.id = c.subject_id
    where s.user_id = auth.uid() and sq.selected is not null
      and (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
  ), firsts as (select distinct on (question_id) * from a order by question_id, at)
  select jsonb_build_object(
    'weak', (select coalesce(jsonb_agg(w order by w.accuracy, w.attempts desc), '[]') from (
      select topic_id, topic, chapter, subject, count(*)::int as attempts, round(100.0 * count(*) filter (where ok) / count(*))::int as accuracy
      from firsts where at > now() - interval '60 days' group by 1, 2, 3, 4
      having count(*) >= 5 and count(*) filter (where ok) * 2 < count(*) order by 6 limit 8) w),
    'confidence', (select coalesce(jsonb_object_agg(confidence, jsonb_build_object('total', n, 'correct', k)), '{}')
      from (select confidence, count(*)::int as n, count(*) filter (where ok)::int as k from a where confidence is not null group by 1) x),
    'reasons', (select coalesce(jsonb_object_agg(reason, n), '{}') from (select reason, count(*)::int as n from a where reason is not null and not ok group by 1) x),
    'pace', (select coalesce(jsonb_agg(p order by p.seconds desc), '[]') from (
      select subject, count(*)::int as answers, round(avg(seconds))::int as seconds from a where seconds > 0 group by 1 having count(*) >= 5) p))
$$;

create table public.problem_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  page text,
  message text not null check (char_length(trim(message)) between 5 and 1000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id) on delete set null
);
alter table public.problem_reports enable row level security;
revoke all on public.problem_reports from anon, authenticated;
create index on public.problem_reports (user_id, created_at);
create index on public.problem_reports (created_at) where resolved_at is null;

create function public.report_problem(p_message text, p_page text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('problem:' || auth.uid()::text));
  if (select count(*) from public.problem_reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10
    then raise exception 'You have sent many reports today. Try again tomorrow.'; end if;
  insert into public.problem_reports(user_id, page, message) values (auth.uid(), left(p_page, 200), trim(p_message));
end $$;

create function public.admin_problems() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can('content') then raise exception 'Admin only'; end if;
  return (select coalesce(jsonb_agg(x), '[]') from (
    select r.id, r.message, r.page, r.created_at, r.resolved_at, p.display_name as name
    from public.problem_reports r left join public.profiles p on p.id = r.user_id
    order by r.resolved_at is not null, r.created_at desc limit 100) x);
end $$;

create function public.admin_resolve_problem(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can('content') then raise exception 'Admin only'; end if;
  update public.problem_reports set resolved_at = now(), resolved_by = auth.uid() where id = p_id and resolved_at is null;
end $$;

-- Questions whose answers look odd, once at least 20 students have tried them.
create function public.admin_quality() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can('content') then raise exception 'Admin only'; end if;
  return (select coalesce(jsonb_agg(x order by x.accuracy), '[]') from (
    with firsts as (
      select distinct on (s.user_id, sq.version_id) sq.version_id, sq.selected
      from public.session_questions sq join public.sessions s on s.id = sq.session_id
      where sq.selected is not null order by s.user_id, sq.version_id, coalesce(sq.answered_at, s.created_at)
    ), per as (select version_id, selected, count(*) as n from firsts group by 1, 2)
    select q.id, v.stem, sum(per.n)::int as students,
      round(100 * coalesce(sum(per.n) filter (where per.selected = v.correct), 0) / sum(per.n))::int as accuracy,
      coalesce(max(per.n) filter (where per.selected <> v.correct), 0) > coalesce(sum(per.n) filter (where per.selected = v.correct), 0) as wrong_leads
    from per join public.question_versions v on v.id = per.version_id
    join public.questions q on q.current_version_id = v.id and q.status = 'published'
    group by q.id, v.id
    having sum(per.n) >= 20 and (coalesce(sum(per.n) filter (where per.selected = v.correct), 0) < 0.2 * sum(per.n)
      or coalesce(max(per.n) filter (where per.selected <> v.correct), 0) > coalesce(sum(per.n) filter (where per.selected = v.correct), 0))
    limit 50) x);
end $$;

do $do$
declare f text;
begin
  foreach f in array array['retry_session(uuid)','start_mission()','set_reason(uuid,int,text)','my_insights()','report_problem(text,text)','admin_problems()','admin_resolve_problem(uuid)','admin_quality()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $do$;
