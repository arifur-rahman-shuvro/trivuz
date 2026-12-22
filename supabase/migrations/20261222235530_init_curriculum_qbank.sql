create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Student' check (char_length(display_name) between 1 and 40),
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  level text not null check (level in ('SSC','HSC')),
  name text not null check (char_length(trim(name)) > 0),
  group_name text check (group_name in ('Science','Humanities','Business Studies')),
  curriculum text not null default 'NCTB 2012',
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (level, name)
);
create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  paper smallint check (paper in (1,2)),
  name text not null check (char_length(trim(name)) > 0),
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique nulls not distinct (subject_id, paper, name)
);
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (chapter_id, name)
);
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete restrict,
  group_id uuid,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  current_version_id uuid,
  content_hash text not null unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.question_versions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  version int not null,
  stimulus text,
  stem text not null,
  statements jsonb not null default '[]',
  options jsonb not null,
  correct smallint not null check (correct >= 0),
  explanation text,
  option_explanations jsonb not null default '[]',
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  source text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (question_id, version)
);
alter table public.questions add foreign key (current_version_id) references public.question_versions(id) deferrable initially deferred;
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('tutor','timed')),
  created_at timestamptz not null default now(),
  deadline timestamptz,
  finished_at timestamptz
);
create table public.session_questions (
  session_id uuid not null references public.sessions(id) on delete cascade,
  position int not null,
  question_id uuid not null references public.questions(id) on delete restrict,
  version_id uuid not null references public.question_versions(id) on delete restrict,
  selected smallint,
  answered_at timestamptz,
  flagged boolean not null default false,
  seconds int not null default 0,
  primary key (session_id, position),
  unique (session_id, question_id)
);
create table public.bookmarks (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
create index on public.chapters (subject_id);
create index on public.topics (chapter_id);
create index on public.questions (topic_id) where status = 'published';
create index on public.sessions (user_id, created_at desc);
create index on public.session_questions (question_id);

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'display_name'),40),''),'Student'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.topics enable row level security;
alter table public.questions enable row level security;
alter table public.question_versions enable row level security;
alter table public.sessions enable row level security;
alter table public.session_questions enable row level security;
alter table public.bookmarks enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.subjects, public.chapters, public.topics to authenticated;
grant select on public.questions, public.question_versions to authenticated;
grant update (status, topic_id) on public.questions to authenticated;
grant select, insert, delete on public.bookmarks to authenticated;

create policy own_profile_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_profile_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy read_subjects on public.subjects for select to authenticated using (true);
create policy read_chapters on public.chapters for select to authenticated using (true);
create policy read_topics on public.topics for select to authenticated using (true);
create policy admin_ins_subjects on public.subjects for insert to authenticated with check ((select public.is_admin()));
create policy admin_upd_subjects on public.subjects for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_del_subjects on public.subjects for delete to authenticated using ((select public.is_admin()));
create policy admin_ins_chapters on public.chapters for insert to authenticated with check ((select public.is_admin()));
create policy admin_upd_chapters on public.chapters for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_del_chapters on public.chapters for delete to authenticated using ((select public.is_admin()));
create policy admin_ins_topics on public.topics for insert to authenticated with check ((select public.is_admin()));
create policy admin_upd_topics on public.topics for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_del_topics on public.topics for delete to authenticated using ((select public.is_admin()));
create policy admin_read_questions on public.questions for select to authenticated using ((select public.is_admin()));
create policy admin_update_questions on public.questions for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_read_versions on public.question_versions for select to authenticated using ((select public.is_admin()));
create policy own_bookmarks on public.bookmarks for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Validate one pasted question and return it normalised, or raise with a readable reason.
create function public.parse_question(q jsonb) returns jsonb language plpgsql immutable set search_path = '' as
$$
declare
  v_stem text; v_stimulus text; v_opts jsonb; v_st jsonb; v_oe jsonb; v_ans text; v_correct int; v_diff text; v_n int;
begin
  if jsonb_typeof(q) is distinct from 'object' then raise exception 'each question must be an object'; end if;
  v_stem := trim(coalesce(q->>'question',''));
  if v_stem = '' then raise exception '"question" is empty'; end if;
  v_stimulus := nullif(trim(coalesce(q->>'stimulus','')),'');
  if jsonb_typeof(q->'options') is distinct from 'array' then raise exception '"options" must be a list'; end if;
  select jsonb_agg(trim(x) order by i), count(*) into v_opts, v_n from jsonb_array_elements_text(q->'options') with ordinality t(x,i);
  if coalesce(v_n,0) < 4 or v_n > 6 then raise exception '"options" needs 4 to 6 items'; end if;
  if exists (select 1 from jsonb_array_elements_text(v_opts) t(x) where x is null or x = '') then raise exception 'an option is empty'; end if;
  if (select count(distinct x) from jsonb_array_elements_text(v_opts) t(x)) <> v_n then raise exception 'two options are the same'; end if;
  v_ans := upper(trim(coalesce(q->>'answer','')));
  v_correct := case v_ans
    when 'A' then 0 when 'B' then 1 when 'C' then 2 when 'D' then 3 when 'E' then 4 when 'F' then 5
    when 'ক' then 0 when 'খ' then 1 when 'গ' then 2 when 'ঘ' then 3 when 'ঙ' then 4 when 'চ' then 5
    else null end;
  if v_correct is null or v_correct >= v_n then raise exception '"answer" must be the letter of one of the options (A, B, C, D)'; end if;
  v_st := coalesce(q->'statements','[]'::jsonb);
  if jsonb_typeof(v_st) <> 'array' then raise exception '"statements" must be a list'; end if;
  v_oe := coalesce(q->'option_explanations','[]'::jsonb);
  if jsonb_typeof(v_oe) <> 'array' or (jsonb_array_length(v_oe) not in (0, v_n)) then raise exception '"option_explanations" must be empty or have one item per option'; end if;
  v_diff := lower(coalesce(nullif(trim(q->>'difficulty'),''),'medium'));
  if v_diff not in ('easy','medium','hard') then raise exception '"difficulty" must be easy, medium or hard'; end if;
  return jsonb_build_object(
    'stem', v_stem, 'stimulus', v_stimulus, 'statements', v_st, 'options', v_opts, 'correct', v_correct,
    'explanation', nullif(trim(coalesce(q->>'explanation','')),''), 'option_explanations', v_oe,
    'difficulty', v_diff, 'source', nullif(trim(coalesce(q->>'source','')),''),
    'hash', md5(lower(regexp_replace(normalize(
        coalesce(v_stimulus,'') || '|' || v_stem || '|' || v_st::text || '|' ||
        (select string_agg(x, '|' order by x) from jsonb_array_elements_text(v_opts) t(x)), NFC), '\s+', ' ', 'g'))));
end $$;

create function public.admin_import_questions(p_payload jsonb, p_publish boolean, p_dry_run boolean) returns jsonb
language plpgsql security definer set search_path = '' as
$$
declare
  blocks jsonb; b jsonb; q jsonb; p jsonb; errors jsonb := '[]'; ready jsonb := '[]'; dups jsonb := '[]';
  hashes text[] := '{}'; groups jsonb := '{}'; v_topic uuid; v_name text; i int; bi int := 0; gkey text; gid uuid; qid uuid; vid uuid;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  blocks := case when jsonb_typeof(p_payload) = 'array' then p_payload else jsonb_build_array(p_payload) end;
  for b in select value from jsonb_array_elements(blocks) loop
    bi := bi + 1;
    if jsonb_typeof(b->'questions') is distinct from 'array' then
      errors := errors || jsonb_build_object('item', 'block ' || bi, 'message', '"questions" list is missing'); continue;
    end if;
    i := 0;
    for q in select value from jsonb_array_elements(b->'questions') loop
      i := i + 1;
      v_name := coalesce(nullif(trim(q->>'topic'),''), b->>'topic', '');
      select t.id into v_topic from public.topics t
        join public.chapters c on c.id = t.chapter_id join public.subjects s on s.id = c.subject_id
        where s.level = upper(trim(coalesce(b->>'level','')))
          and lower(s.name) = lower(trim(coalesce(b->>'subject','')))
          and c.paper is not distinct from nullif(b->>'paper','')::smallint
          and lower(c.name) = lower(trim(coalesce(b->>'chapter','')))
          and lower(t.name) = lower(trim(v_name));
      if v_topic is null then
        errors := errors || jsonb_build_object('item', 'question ' || i, 'message',
          format('Topic not found: %s / %s / %s / %s. Create it first or fix the spelling.', b->>'level', b->>'subject', b->>'chapter', v_name));
        continue;
      end if;
      begin
        p := public.parse_question(q);
      exception when others then
        errors := errors || jsonb_build_object('item', 'question ' || i, 'message', sqlerrm); continue;
      end;
      if (p->>'hash') = any(hashes) or exists (select 1 from public.questions where content_hash = p->>'hash') then
        dups := dups || jsonb_build_object('item', 'question ' || i, 'message', left(p->>'stem', 80)); continue;
      end if;
      hashes := hashes || (p->>'hash');
      gkey := case when nullif(trim(q->>'group'),'') is null then null else bi || ':' || trim(q->>'group') end;
      if gkey is not null and not groups ? gkey then groups := groups || jsonb_build_object(gkey, gen_random_uuid()); end if;
      ready := ready || (p || jsonb_build_object('topic_id', v_topic, 'group_id', case when gkey is null then null else groups->>gkey end));
    end loop;
  end loop;

  if jsonb_array_length(errors) = 0 and not p_dry_run then
    for p in select value from jsonb_array_elements(ready) loop
      qid := gen_random_uuid(); vid := gen_random_uuid(); gid := (p->>'group_id')::uuid;
      insert into public.questions(id, topic_id, group_id, status, current_version_id, content_hash, created_by)
      values (qid, (p->>'topic_id')::uuid, gid, case when p_publish then 'published' else 'draft' end, vid, p->>'hash', auth.uid());
      insert into public.question_versions(id, question_id, version, stimulus, stem, statements, options, correct, explanation, option_explanations, difficulty, source, created_by)
      values (vid, qid, 1, p->>'stimulus', p->>'stem', p->'statements', p->'options', (p->>'correct')::smallint, p->>'explanation', p->'option_explanations', p->>'difficulty', p->>'source', auth.uid());
    end loop;
  end if;

  return jsonb_build_object('valid', jsonb_array_length(ready), 'errors', errors, 'duplicates', dups,
    'inserted', case when jsonb_array_length(errors) = 0 and not p_dry_run then jsonb_array_length(ready) else 0 end);
end $$;

-- A correction adds a version; finished attempts keep the one they saw.
create function public.admin_update_question(p_question uuid, p_item jsonb) returns void
language plpgsql security definer set search_path = '' as
$$
declare p jsonb; vid uuid := gen_random_uuid(); n int;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  p := public.parse_question(p_item);
  perform 1 from public.questions where id = p_question for update;
  if not found then raise exception 'Question not found'; end if;
  select coalesce(max(version),0) + 1 into n from public.question_versions where question_id = p_question;
  insert into public.question_versions(id, question_id, version, stimulus, stem, statements, options, correct, explanation, option_explanations, difficulty, source, created_by)
  values (vid, p_question, n, p->>'stimulus', p->>'stem', p->'statements', p->'options', (p->>'correct')::smallint, p->>'explanation', p->'option_explanations', p->>'difficulty', p->>'source', auth.uid());
  update public.questions set current_version_id = vid, content_hash = p->>'hash' where id = p_question;
end $$;

-- Latest result per question for the signed-in student.
create function public.my_last_results() returns table(question_id uuid, correct boolean)
language sql stable security definer set search_path = '' as
$$
  select distinct on (sq.question_id) sq.question_id, sq.selected = v.correct
  from public.session_questions sq
  join public.sessions s on s.id = sq.session_id
  join public.question_versions v on v.id = sq.version_id
  where s.user_id = auth.uid() and sq.selected is not null
    and (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now())
  order by sq.question_id, sq.answered_at desc
$$;

create function public.qbank_counts() returns table(topic_id uuid, difficulty text, total int, unused int, incorrect int, bookmarked int)
language sql stable security definer set search_path = '' as
$$
  select q.topic_id, v.difficulty, count(*)::int,
    count(*) filter (where r.question_id is null)::int,
    count(*) filter (where r.correct = false)::int,
    count(*) filter (where b.question_id is not null)::int
  from public.questions q
  join public.question_versions v on v.id = q.current_version_id
  left join public.my_last_results() r on r.question_id = q.id
  left join public.bookmarks b on b.question_id = q.id and b.user_id = auth.uid()
  where q.status = 'published' and auth.uid() is not null
  group by q.topic_id, v.difficulty
$$;

create function public.create_session(p_topics uuid[], p_filter text, p_difficulty text[], p_count int, p_mode text) returns uuid
language plpgsql security definer set search_path = '' as
$$
declare sid uuid; n int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'Choose 1 to 100 questions'; end if;
  if p_mode not in ('tutor','timed') or p_filter not in ('all','unused','incorrect','bookmarked') then raise exception 'Invalid option'; end if;
  if (select count(*) from public.sessions where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 60 then raise exception 'Too many tests in one hour'; end if;
  insert into public.sessions(user_id, mode) values (auth.uid(), p_mode) returning id into sid;

  with pool as (
    select q.id, q.current_version_id as vid, coalesce(q.group_id, q.id) as g, q.created_at
    from public.questions q
    join public.question_versions v on v.id = q.current_version_id
    left join public.my_last_results() r on r.question_id = q.id
    where q.status = 'published' and q.topic_id = any(p_topics) and v.difficulty = any(p_difficulty)
      and (p_filter = 'all'
        or (p_filter = 'unused' and r.question_id is null)
        or (p_filter = 'incorrect' and r.correct = false)
        or (p_filter = 'bookmarked' and exists (select 1 from public.bookmarks b where b.question_id = q.id and b.user_id = auth.uid())))
  ), grp as (
    select g, count(*) as size, random() as r from pool group by g
  ), picked as (
    -- whole shared-stem sets only; a set may take the total slightly past the requested count
    select g, r from (select g, r, sum(size) over (order by r, g) - size as before from grp) x where before < p_count
  )
  insert into public.session_questions(session_id, position, question_id, version_id)
  select sid, row_number() over (order by picked.r, pool.g, pool.created_at, pool.id), pool.id, pool.vid
  from pool join picked using (g);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'No questions match this selection'; end if;
  if p_mode = 'timed' then update public.sessions set deadline = now() + make_interval(mins => n) where id = sid; end if;
  return sid;
end $$;

create function public.get_session(p_session uuid) returns jsonb
language plpgsql security definer set search_path = '' as
$$
declare s public.sessions;
begin
  select * into s from public.sessions where id = p_session and user_id = auth.uid();
  if not found then raise exception 'Session not found'; end if;
  if s.finished_at is null and s.deadline < now() then
    update public.sessions set finished_at = deadline where id = s.id returning * into s;
  end if;
  return jsonb_build_object('id', s.id, 'mode', s.mode, 'finished', s.finished_at is not null,
    'created_at', s.created_at, 'deadline', s.deadline, 'server_now', now(),
    'questions', (
      select jsonb_agg(jsonb_build_object(
          'position', sq.position, 'question_id', sq.question_id, 'selected', sq.selected, 'flagged', sq.flagged, 'seconds', sq.seconds,
          'stimulus', v.stimulus, 'stem', v.stem, 'statements', v.statements, 'options', v.options,
          'difficulty', v.difficulty, 'source', v.source,
          'bookmarked', exists (select 1 from public.bookmarks b where b.user_id = auth.uid() and b.question_id = sq.question_id),
          'topic', t.name, 'chapter', c.name, 'subject', su.name,
          'key', case when s.finished_at is not null or (s.mode = 'tutor' and sq.selected is not null)
            then jsonb_build_object('correct', v.correct, 'explanation', v.explanation, 'option_explanations', v.option_explanations) end
        ) order by sq.position)
      from public.session_questions sq
      join public.question_versions v on v.id = sq.version_id
      join public.questions q on q.id = sq.question_id
      join public.topics t on t.id = q.topic_id
      join public.chapters c on c.id = t.chapter_id
      join public.subjects su on su.id = c.subject_id
      where sq.session_id = s.id));
end $$;

create function public.answer_question(p_session uuid, p_position int, p_selected int, p_seconds int) returns void
language plpgsql security definer set search_path = '' as
$$
declare s public.sessions; sq public.session_questions; n int;
begin
  select * into s from public.sessions where id = p_session and user_id = auth.uid() for update;
  if not found then raise exception 'Session not found'; end if;
  if s.finished_at is not null then raise exception 'This test is already finished'; end if;
  if s.deadline is not null and now() > s.deadline + interval '10 seconds' then raise exception 'Time is over'; end if;
  select * into sq from public.session_questions where session_id = p_session and position = p_position;
  if not found then raise exception 'Question not found'; end if;
  if s.mode = 'tutor' and sq.selected is not null then raise exception 'Already answered'; end if;
  select jsonb_array_length(options) into n from public.question_versions where id = sq.version_id;
  if p_selected is null or p_selected < 0 or p_selected >= n then raise exception 'Invalid option'; end if;
  update public.session_questions set selected = p_selected, answered_at = now(),
    seconds = least(greatest(coalesce(p_seconds,0),0), 3600)
  where session_id = p_session and position = p_position;
end $$;

create function public.set_flag(p_session uuid, p_position int, p_flagged boolean) returns void
language sql security definer set search_path = '' as
$$
  update public.session_questions sq set flagged = p_flagged
  from public.sessions s
  where s.id = sq.session_id and s.user_id = auth.uid() and sq.session_id = p_session and sq.position = p_position
$$;

create function public.finish_session(p_session uuid) returns void
language sql security definer set search_path = '' as
$$
  update public.sessions set finished_at = least(now(), coalesce(deadline, now()))
  where id = p_session and user_id = auth.uid() and finished_at is null
$$;

create function public.my_sessions() returns table(id uuid, mode text, created_at timestamptz, finished boolean, total int, answered int, correct int)
language sql stable security definer set search_path = '' as
$$
  select s.id, s.mode, s.created_at, (s.finished_at is not null or coalesce(s.deadline < now(), false)),
    count(*)::int, count(sq.selected)::int,
    case when s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()
      then count(*) filter (where sq.selected = v.correct)::int end
  from public.sessions s
  join public.session_questions sq on sq.session_id = s.id
  join public.question_versions v on v.id = sq.version_id
  where s.user_id = auth.uid()
  group by s.id order by s.created_at desc limit 30
$$;

revoke execute on all functions in schema public from public, anon;
revoke execute on function public.handle_new_user(), public.parse_question(jsonb) from authenticated;
grant execute on function public.is_admin(), public.admin_import_questions(jsonb, boolean, boolean), public.admin_update_question(uuid, jsonb),
  public.my_last_results(), public.qbank_counts(), public.create_session(uuid[], text, text[], int, text), public.get_session(uuid),
  public.answer_question(uuid, int, int, int), public.set_flag(uuid, int, boolean), public.finish_session(uuid), public.my_sessions() to authenticated;
