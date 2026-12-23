alter table public.profiles
  add column level text check (level in ('SSC','HSC')),
  add column group_name text check (group_name in ('Science','Humanities','Business Studies')),
  add column subject_ids uuid[] not null default '{}' check (cardinality(subject_ids) <= 40),
  add column daily_target int not null default 20 check (daily_target between 5 and 200),
  add column exam_date date,
  add column avatar text check (char_length(avatar) <= 8),
  add column consent_at timestamptz;
grant update (level, group_name, subject_ids, daily_target, exam_date, avatar, consent_at) on public.profiles to authenticated;

create function public.my_dashboard() returns jsonb
language sql stable security definer set search_path = '' as
$$
  with a as (
    select (coalesce(sq.answered_at, s.created_at) at time zone 'Asia/Dhaka')::date as day, sq.seconds,
      case when (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
        then sq.selected = v.correct end as ok
    from public.session_questions sq
    join public.sessions s on s.id = sq.session_id
    join public.question_versions v on v.id = sq.version_id
    where s.user_id = auth.uid() and sq.selected is not null
  ), t as (select (now() at time zone 'Asia/Dhaka')::date as today),
  days as (select distinct day from a),
  -- consecutive study days ending today, or yesterday if nothing has been answered yet today
  run as (select day, day + (row_number() over (order by day desc))::int as grp from days),
  streak as (select count(*)::int as n from run, t where run.grp = (select r.grp from run r where r.day >= t.today - 1 order by r.day desc limit 1))
  select jsonb_build_object(
    'today', (select today from t),
    'today_answered', (select count(*) from a, t where a.day = t.today),
    'today_correct', (select count(*) from a, t where a.day = t.today and a.ok),
    'total_answered', (select count(*) from a),
    'total_correct', (select count(*) from a where ok),
    'total_checked', (select count(*) from a where ok is not null),
    'total_seconds', (select coalesce(sum(seconds), 0) from a),
    'streak', (select n from streak),
    'study_days', (select count(*) from days))
$$;

create function public.my_export() returns jsonb
language sql stable security definer set search_path = '' as
$$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'tests', (select coalesce(jsonb_agg(jsonb_build_object('started', s.created_at, 'finished', s.finished_at, 'mode', s.mode, 'exam', s.exam->>'title',
        'answers', (select jsonb_agg(jsonb_build_object('question', v.stem, 'chosen', v.options->>(sq.selected::int), 'seconds', sq.seconds, 'confidence', sq.confidence) order by sq.position)
          from public.session_questions sq join public.question_versions v on v.id = sq.version_id where sq.session_id = s.id)) order by s.created_at), '[]')
      from public.sessions s where s.user_id = auth.uid()),
    'bookmarks', (select coalesce(jsonb_agg(v.stem), '[]') from public.bookmarks b join public.questions q on q.id = b.question_id join public.question_versions v on v.id = q.current_version_id where b.user_id = auth.uid()),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('question', v.stem, 'note', n.note)), '[]') from public.question_notes n join public.questions q on q.id = n.question_id join public.question_versions v on v.id = q.current_version_id where n.user_id = auth.uid()),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('reason', r.reason, 'note', r.note, 'status', r.status, 'at', r.created_at)), '[]') from public.question_reports r where r.user_id = auth.uid()))
$$;

-- The daily challenge now draws from the student's own level (SSC or HSC) once they have chosen one.
do $do$
declare def text := pg_get_functiondef('public.start_daily_challenge()'::regprocedure); fixed text;
begin
  fixed := replace(def, $q$where q.status = 'published' and q.group_id is null$q$,
    $q$where q.status = 'published' and q.group_id is null
    and exists (select 1 from public.topics t join public.chapters c on c.id = t.chapter_id join public.subjects su on su.id = c.subject_id
      where t.id = q.topic_id and su.level = coalesce((select level from public.profiles where id = auth.uid()), su.level))$q$);
  if fixed = def then raise exception 'start_daily_challenge changed'; end if;
  execute fixed;
end $do$;

revoke execute on function public.my_dashboard(), public.my_export() from public, anon;
grant execute on function public.my_dashboard(), public.my_export() to authenticated;
