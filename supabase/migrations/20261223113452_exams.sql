create table public.exams (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  kind text not null check (kind in ('board','previous','model','subject','chapter','topic','syllabus','weekly','monthly','custom')),
  level text not null check (level in ('SSC','HSC')),
  duration_min int not null check (duration_min between 1 and 300),
  question_count int not null check (question_count between 1 and 200),
  total_marks numeric(6,2) not null check (total_marks > 0),
  negative numeric(5,2) not null default 0 check (negative >= 0),
  shuffle_options boolean not null default false,
  attempt_limit int check (attempt_limit between 1 and 100),
  opens_at timestamptz,
  closes_at timestamptz,
  release_at timestamptz,
  status text not null default 'published' check (status in ('published','archived')),
  created_at timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
-- The paper is frozen when the exam is made: everyone gets these exact question versions.
create table public.exam_questions (
  exam_id uuid not null references public.exams(id) on delete cascade,
  position int not null,
  question_id uuid not null references public.questions(id) on delete restrict,
  version_id uuid not null references public.question_versions(id) on delete restrict,
  primary key (exam_id, position)
);
alter table public.sessions add column exam_id uuid references public.exams(id) on delete restrict, add column exam jsonb;
create index on public.sessions (exam_id, user_id);
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
revoke all on public.exams, public.exam_questions from anon, authenticated;
grant select on public.exams to authenticated;
grant update (status) on public.exams to authenticated;
create policy read_exams on public.exams for select to authenticated using (status = 'published' or (select public.is_admin()));
create policy admin_update_exams on public.exams for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create function public.admin_create_exam(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as
$$
declare e public.exams; n int; v_source text := coalesce(p->>'source','published');
  v_topics uuid[]; v_boards text[]; v_years int[];
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if v_source not in ('published','draft') then raise exception 'Invalid question source'; end if;
  select array_agg(x::uuid) into v_topics from jsonb_array_elements_text(coalesce(p->'topics','[]')) x;
  select array_agg(initcap(trim(x))) into v_boards from jsonb_array_elements_text(coalesce(p->'boards','[]')) x;
  select array_agg(x::int) into v_years from jsonb_array_elements_text(coalesce(p->'years','[]')) x;
  if v_topics is null then raise exception 'Choose at least one topic'; end if;
  insert into public.exams(title, kind, level, duration_min, question_count, total_marks, negative, shuffle_options, attempt_limit, opens_at, closes_at, release_at)
  values (trim(p->>'title'), p->>'kind', p->>'level', (p->>'duration_min')::int, (p->>'question_count')::int, (p->>'total_marks')::numeric,
    coalesce((p->>'negative')::numeric, 0), coalesce((p->>'shuffle_options')::boolean, false), (p->>'attempt_limit')::int,
    (p->>'opens_at')::timestamptz, (p->>'closes_at')::timestamptz, (p->>'release_at')::timestamptz)
  returning * into e;

  with pool as (
    select q.id, q.current_version_id as vid, coalesce(q.group_id, q.id) as g, q.created_at
    from public.questions q join public.question_versions v on v.id = q.current_version_id
    where q.status = v_source and q.topic_id = any(v_topics)
      and (v_boards is null or v.board = any(v_boards)) and (v_years is null or v.year = any(v_years))
  ), grp as (
    select g, count(*) as size, random() as r from pool group by g
  ), picked as (
    select g, r from (select g, r, sum(size) over (order by r, g) - size as before from grp) x where before < e.question_count
  )
  insert into public.exam_questions(exam_id, position, question_id, version_id)
  select e.id, row_number() over (order by picked.r, pool.g, pool.created_at, pool.id), pool.id, pool.vid from pool join picked using (g);
  get diagnostics n = row_count;
  if n < e.question_count then raise exception 'Only % questions match; the exam asks for %', n, e.question_count; end if;
  update public.exams set question_count = n where id = e.id;
  return jsonb_build_object('id', e.id, 'questions', n);
end $$;

create function public.start_exam(p_exam uuid) returns uuid
language plpgsql security definer set search_path = '' as
$$
declare e public.exams; sid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text || p_exam::text));
  select * into e from public.exams where id = p_exam and status = 'published';
  if not found then raise exception 'Exam not found'; end if;
  -- A refresh or lost connection resumes the running attempt.
  select id into sid from public.sessions where user_id = auth.uid() and exam_id = p_exam and finished_at is null and deadline > now() limit 1;
  if sid is not null then return sid; end if;
  if e.opens_at > now() then raise exception 'This exam has not opened yet'; end if;
  if e.closes_at <= now() then raise exception 'This exam is closed'; end if;
  if e.attempt_limit <= (select count(*) from public.sessions where user_id = auth.uid() and exam_id = p_exam) then raise exception 'You have used all your attempts'; end if;
  if (select count(*) from public.sessions where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 60 then raise exception 'Too many tests in one hour'; end if;
  insert into public.sessions(user_id, mode, deadline, exam_id, exam)
  values (auth.uid(), 'timed', least(now() + make_interval(mins => e.duration_min), e.closes_at), e.id,
    jsonb_build_object('title', e.title, 'total_marks', e.total_marks, 'negative', e.negative, 'shuffle', e.shuffle_options, 'release_at', e.release_at))
  returning id into sid;
  -- Each student gets their own order; shared-stem sets stay together.
  insert into public.session_questions(session_id, position, question_id, version_id)
  select sid, row_number() over (order by md5(coalesce(q.group_id, q.id)::text || sid::text), x.position), x.question_id, x.version_id
  from public.exam_questions x join public.questions q on q.id = x.question_id
  where x.exam_id = e.id;
  return sid;
end $$;

create function public.my_exam_attempts() returns table(id uuid, exam_id uuid, title text, kind text, created_at timestamptz, finished boolean,
  released boolean, total int, correct int, wrong int, unanswered int, score numeric, total_marks numeric, seconds int)
language sql stable security definer set search_path = '' as
$$
  with t as (
    select s.id, s.exam_id, s.exam, s.created_at, (s.finished_at is not null or s.deadline < now()) as finished,
      count(*)::int as total, count(sq.selected)::int as answered, count(*) filter (where sq.selected = v.correct)::int as correct,
      coalesce(sum(sq.seconds), 0)::int as seconds
    from public.sessions s
    join public.session_questions sq on sq.session_id = s.id
    join public.question_versions v on v.id = sq.version_id
    where s.user_id = auth.uid() and s.exam_id is not null
    group by s.id
  )
  select t.id, t.exam_id, t.exam->>'title', e.kind, t.created_at, t.finished, r.released, t.total,
    case when r.released then t.correct end, case when r.released then t.answered - t.correct end, t.total - t.answered,
    case when r.released then round(t.correct * (t.exam->>'total_marks')::numeric / t.total - (t.answered - t.correct) * (t.exam->>'negative')::numeric, 2) end,
    (t.exam->>'total_marks')::numeric, t.seconds
  from t
  join public.exams e on e.id = t.exam_id
  cross join lateral (select t.finished and coalesce((t.exam->>'release_at')::timestamptz <= now(), true) as released) r
  order by t.created_at desc limit 100
$$;

-- Answers stay hidden until the release time everywhere, and exams are kept out of practice statistics.
do $do$
declare f text; def text; fixed text;
  rel constant text := $q$coalesce((s.exam->>'release_at')::timestamptz <= now(), true)$q$;
  seen constant text := $q$(s.mode = 'tutor' or s.finished_at is not null or s.deadline < now())$q$;
begin
  foreach f in array array['public.my_last_results()','public.my_difficulty_stats()','public.my_revision()','public.my_notebook()','public.option_stats(uuid,int)'] loop
    def := pg_get_functiondef(f::regprocedure);
    fixed := replace(def, seen, seen || ' and ' || rel);
    if fixed = def then raise exception '% changed', f; end if;
    if f like '%option_stats%' then
      def := fixed;
      fixed := replace(def, $q$and (s.finished_at is not null or s.deadline < now() or$q$, 'and ' || rel || $q$ and (s.finished_at is not null or s.deadline < now() or$q$);
      if fixed = def then raise exception '% changed', f; end if;
    end if;
    if f like '%difficulty%' then
      fixed := replace(fixed, 'where s.user_id = auth.uid()', 'where s.user_id = auth.uid() and s.exam_id is null');
    end if;
    execute fixed;
  end loop;

  def := pg_get_functiondef('public.my_sessions()'::regprocedure);
  fixed := replace(def, 'where s.user_id = auth.uid()', 'where s.user_id = auth.uid() and s.exam_id is null');
  if fixed = def then raise exception 'my_sessions changed'; end if;
  execute fixed;

  def := pg_get_functiondef('public.get_session(uuid)'::regprocedure);
  fixed := replace(def, $q$'server_now', now(),$q$, $q$'server_now', now(), 'exam', s.exam,$q$);
  fixed := replace(fixed, $q$case when s.finished_at is not null or (s.mode = 'tutor' and sq.selected is not null)$q$,
    'case when ' || rel || $q$ and (s.finished_at is not null or (s.mode = 'tutor' and sq.selected is not null))$q$);
  if position(rel in fixed) = 0 or position($q$'exam', s.exam$q$ in fixed) = 0 then raise exception 'get_session changed'; end if;
  execute fixed;
end $do$;

revoke execute on function public.admin_create_exam(jsonb), public.start_exam(uuid), public.my_exam_attempts() from public, anon;
grant execute on function public.admin_create_exam(jsonb), public.start_exam(uuid), public.my_exam_attempts() to authenticated;
