-- Curriculum versions, syllabus mapping, optional subjects.
alter table public.subjects
  add column optional boolean not null default false,
  add column archived boolean not null default false,
  add column academic_year text check (char_length(academic_year) <= 12),
  add constraint curriculum_length check (char_length(curriculum) between 1 and 40);
alter table public.subjects drop constraint subjects_level_name_key;
create unique index subjects_current_name on public.subjects(level, name) where not archived;
alter table public.chapters
  add column in_syllabus boolean not null default true,
  add column nctb_ref text check (char_length(nctb_ref) <= 40);

create table public.subtopics (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (topic_id, name)
);
alter table public.subtopics enable row level security;
revoke all on public.subtopics from anon, authenticated;
grant select, insert, update, delete on public.subtopics to authenticated;
create policy read_subtopics on public.subtopics for select to authenticated using (true);
create policy add_subtopics on public.subtopics for insert to authenticated with check ((select public.can('content')));
create policy change_subtopics on public.subtopics for update to authenticated using ((select public.can('content'))) with check ((select public.can('content')));
create policy remove_subtopics on public.subtopics for delete to authenticated using ((select public.is_admin()));
create trigger audit after insert or update or delete on public.subtopics for each row execute function public.write_audit();

alter table public.questions add column subtopic_id uuid references public.subtopics(id) on delete set null;
create index questions_subtopic on public.questions(subtopic_id);

create function public.admin_set_subtopic(p_question uuid, p_subtopic uuid) returns void language plpgsql security definer set search_path = '' as $f$
begin
  if not public.can('content') then raise exception 'Not allowed'; end if;
  if not public.can('review') and exists (select 1 from public.questions where id = p_question and status <> 'draft') then raise exception 'Editors can change drafts only'; end if;
  if p_subtopic is not null and not exists (select 1 from public.questions q join public.subtopics s on s.topic_id = q.topic_id where q.id = p_question and s.id = p_subtopic) then
    raise exception 'That subtopic belongs to another topic'; end if;
  update public.questions set subtopic_id = p_subtopic where id = p_question;
end $f$;

create function public.subtopic_counts() returns table(subtopic_id uuid, total int) language sql stable security definer set search_path = '' as $f$
  select q.subtopic_id, count(*)::int from public.questions q where q.status = 'published' and q.subtopic_id is not null and auth.uid() is not null group by 1
$f$;

create function public.admin_new_curriculum_version(p_subject uuid, p_curriculum text, p_year text) returns uuid language plpgsql security definer set search_path = '' as $f$
declare old public.subjects; nid uuid; c record; t record; cid uuid; tid uuid;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  select * into old from public.subjects where id = p_subject and not archived for update;
  if not found then raise exception 'Subject not found'; end if;
  if char_length(coalesce(trim(p_curriculum), '')) = 0 or trim(p_curriculum) = old.curriculum then raise exception 'Give the new version a different name'; end if;
  update public.subjects set archived = true where id = p_subject;
  insert into public.subjects(level, name, group_name, curriculum, academic_year, optional, position)
  values (old.level, old.name, old.group_name, trim(p_curriculum), nullif(trim(p_year), ''), old.optional, old.position) returning id into nid;
  for c in select * from public.chapters where subject_id = p_subject loop
    insert into public.chapters(subject_id, paper, name, position, in_syllabus, nctb_ref)
    values (nid, c.paper, c.name, c.position, c.in_syllabus, c.nctb_ref) returning id into cid;
    for t in select * from public.topics where chapter_id = c.id loop
      insert into public.topics(chapter_id, name, position) values (cid, t.name, t.position) returning id into tid;
      insert into public.subtopics(topic_id, name, position) select tid, name, position from public.subtopics where topic_id = t.id;
    end loop;
  end loop;
  return nid;
end $f$;

alter table public.profiles
  add column optional_subject_id uuid references public.subjects(id) on delete set null,
  add column weekly_target int check (weekly_target between 10 and 2000);
grant update (optional_subject_id, weekly_target) on public.profiles to authenticated;

-- Worked solution steps.
alter table public.question_versions add column steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) < 12000);

create or replace function public.parse_question(q jsonb) returns jsonb language plpgsql immutable set search_path = '' as $f$
declare p jsonb := public.parse_question_base(q); v_year text := trim(coalesce(q->>'year','')); v_steps jsonb := coalesce(q->'steps', '[]'::jsonb);
begin
  if v_year <> '' and (v_year !~ '^\d{4}$' or v_year::int not between 1990 and 2100) then raise exception '"year" must be a year like 2025'; end if;
  if char_length(trim(coalesce(q->>'board',''))) > 40 then raise exception '"board" is too long'; end if;
  if jsonb_typeof(v_steps) <> 'array' or jsonb_array_length(v_steps) > 12 then raise exception '"steps" must be a list of at most 12 lines'; end if;
  return p || jsonb_build_object('board', nullif(initcap(trim(coalesce(q->>'board',''))),''), 'year', nullif(v_year,''), 'steps', v_steps);
end $f$;

-- Practice by subtopic: topics and subtopics together form the pool.
drop function public.create_session(uuid[], text, text[], integer, text, text[], integer[]);
create function public.create_session(p_topics uuid[], p_filter text, p_difficulty text[], p_count integer, p_mode text, p_boards text[] default null, p_years integer[] default null, p_subtopics uuid[] default null)
returns uuid language plpgsql security definer set search_path = '' as $f$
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
    where q.status = 'published' and (q.topic_id = any(p_topics) or q.subtopic_id = any(p_subtopics)) and v.difficulty = any(p_difficulty)
      and (p_boards is null or v.board = any(p_boards))
      and (p_years is null or v.year = any(p_years))
      and (p_filter = 'all'
        or (p_filter = 'unused' and r.question_id is null)
        or (p_filter = 'incorrect' and r.correct = false)
        or (p_filter = 'bookmarked' and exists (select 1 from public.bookmarks b where b.question_id = q.id and b.user_id = auth.uid())))
  ), grp as (
    select g, count(*) as size, random() as r from pool group by g
  ), picked as (
    select g, r from (select g, r, sum(size) over (order by r, g) - size as before from grp) x where before < p_count
  )
  insert into public.session_questions(session_id, position, question_id, version_id)
  select sid, row_number() over (order by picked.r, pool.g, pool.created_at, pool.id), pool.id, pool.vid
  from pool join picked using (g);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'No questions match this selection'; end if;
  if p_mode = 'timed' then update public.sessions set deadline = now() + make_interval(mins => n) where id = sid; end if;
  return sid;
end $f$;

-- Short notes and formula sheets.
create table public.study_notes (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 20000),
  published boolean not null default false,
  updated_at timestamptz not null default now()
);
create index study_notes_chapter on public.study_notes(chapter_id);
alter table public.study_notes enable row level security;
revoke all on public.study_notes from anon, authenticated;
grant select, insert, update, delete on public.study_notes to authenticated;
create policy read_notes on public.study_notes for select to authenticated using (published or (select public.can('content')));
create policy add_notes on public.study_notes for insert to authenticated with check ((select public.can('content')));
create policy change_notes on public.study_notes for update to authenticated using ((select public.can('content'))) with check ((select public.can('content')));
create policy remove_notes on public.study_notes for delete to authenticated using ((select public.can('content')));
create trigger audit after insert or update or delete on public.study_notes for each row execute function public.write_audit();

create function public.revision_history() returns jsonb language sql stable security definer set search_path = '' as $f$
  with a as (
    select sq.question_id, v.stem, sq.selected = v.correct as ok, coalesce(sq.answered_at, s.created_at) as at
    from public.session_questions sq join public.sessions s on s.id = sq.session_id join public.question_versions v on v.id = sq.version_id
    where s.user_id = auth.uid() and sq.selected is not null
      and (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
  ), r as (
    select a.*, exists (select 1 from a w where w.question_id = a.question_id and not w.ok and w.at < a.at) as again from a
  )
  select coalesce(jsonb_agg(jsonb_build_object('at', at, 'ok', ok, 'stem', left(stem, 140)) order by at desc), '[]')
  from (select * from r where again order by at desc limit 100) x
$f$;

do $g$
declare f text;
begin
  foreach f in array array['admin_set_subtopic(uuid,uuid)','subtopic_counts()','admin_new_curriculum_version(uuid,text,text)','revision_history()',
    'create_session(uuid[],text,text[],integer,text,text[],integer[],uuid[])'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $g$;

do $p$
declare patch record; def text; next text;
begin
  for patch in select * from (values
    ('admin_import_questions', $$topic_id, group_id, status, current_version_id, content_hash, created_by)$$, $$topic_id, group_id, status, current_version_id, content_hash, created_by, subtopic_id)$$),
    ('admin_import_questions', $$vid, p->>'hash', auth.uid());$$, $$vid, p->>'hash', auth.uid(), (p->>'subtopic_id')::uuid);$$),
    ('admin_import_questions', $$option_explanations, difficulty, source, board, year, created_by)$$, $$option_explanations, difficulty, source, board, year, created_by, steps)$$),
    ('admin_import_questions', $$(p->>'year')::smallint, auth.uid());$$, $$(p->>'year')::smallint, auth.uid(), p->'steps');$$),
    ('admin_import_questions', $$where s.level = upper($$, $$where not s.archived and s.level = upper($$),
    ('admin_import_questions', $$      hashes := hashes || (p->>'hash');$$, $$      v_name := trim(coalesce(nullif(trim(q->>'subtopic'),''), b->>'subtopic', ''));
      if v_name <> '' then
        if not exists (select 1 from public.subtopics st where st.topic_id = v_topic and lower(st.name) = lower(v_name)) then
          errors := errors || jsonb_build_object('item', 'question ' || i, 'message', format('Subtopic not found: %s. Create it first or fix the spelling.', v_name)); continue;
        end if;
        p := p || jsonb_build_object('subtopic_id', (select st.id from public.subtopics st where st.topic_id = v_topic and lower(st.name) = lower(v_name)));
      end if;
      hashes := hashes || (p->>'hash');$$),
    ('admin_update_question', $$option_explanations, difficulty, source, board, year, created_by)$$, $$option_explanations, difficulty, source, board, year, created_by, steps)$$),
    ('admin_update_question', $$(p->>'year')::smallint, auth.uid());$$, $$(p->>'year')::smallint, auth.uid(), p->'steps');$$),
    ('get_session', $$'option_explanations', v.option_explanations) end$$, $$'option_explanations', v.option_explanations, 'steps', v.steps) end$$),
    ('my_dashboard', $$'study_days', (select count(*) from days))$$, $$'study_days', (select count(*) from days),
    'week_answered', (select count(*) from a, t where a.day >= date_trunc('week', t.today)::date))$$),
    ('start_daily_challenge', $$where t.id = q.topic_id and su.level$$, $$where t.id = q.topic_id and not su.archived and su.level$$)
  ) as t(fn, old, new) loop
    select pg_get_functiondef(oid) into def from pg_proc where pronamespace = 'public'::regnamespace and proname = patch.fn;
    next := replace(def, patch.old, patch.new);
    if next = def then raise exception 'Nothing to replace in % (%)', patch.fn, patch.old; end if;
    execute next;
  end loop;
end $p$;
