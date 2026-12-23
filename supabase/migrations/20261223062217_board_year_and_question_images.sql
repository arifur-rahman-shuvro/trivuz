alter table public.question_versions
  add column board text check (char_length(board) <= 40),
  add column year smallint check (year between 1990 and 2100);

alter function public.parse_question(jsonb) rename to parse_question_base;
create function public.parse_question(q jsonb) returns jsonb language plpgsql immutable set search_path = '' as
$$
declare p jsonb := public.parse_question_base(q); v_year text := trim(coalesce(q->>'year',''));
begin
  if v_year <> '' and (v_year !~ '^\d{4}$' or v_year::int not between 1990 and 2100) then raise exception '"year" must be a year like 2025'; end if;
  if char_length(trim(coalesce(q->>'board',''))) > 40 then raise exception '"board" is too long'; end if;
  return p || jsonb_build_object('board', nullif(initcap(trim(coalesce(q->>'board',''))),''), 'year', nullif(v_year,''));
end $$;
revoke execute on function public.parse_question(jsonb), public.parse_question_base(jsonb) from public, anon, authenticated;

create or replace function public.admin_import_questions(p_payload jsonb, p_publish boolean, p_dry_run boolean) returns jsonb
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
      insert into public.question_versions(id, question_id, version, stimulus, stem, statements, options, correct, explanation, option_explanations, difficulty, source, board, year, created_by)
      values (vid, qid, 1, p->>'stimulus', p->>'stem', p->'statements', p->'options', (p->>'correct')::smallint, p->>'explanation', p->'option_explanations', p->>'difficulty', p->>'source', p->>'board', (p->>'year')::smallint, auth.uid());
    end loop;
  end if;

  return jsonb_build_object('valid', jsonb_array_length(ready), 'errors', errors, 'duplicates', dups,
    'inserted', case when jsonb_array_length(errors) = 0 and not p_dry_run then jsonb_array_length(ready) else 0 end);
end $$;

create or replace function public.admin_update_question(p_question uuid, p_item jsonb) returns void
language plpgsql security definer set search_path = '' as
$$
declare p jsonb; vid uuid := gen_random_uuid(); n int;
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  p := public.parse_question(p_item);
  perform 1 from public.questions where id = p_question for update;
  if not found then raise exception 'Question not found'; end if;
  select coalesce(max(version),0) + 1 into n from public.question_versions where question_id = p_question;
  insert into public.question_versions(id, question_id, version, stimulus, stem, statements, options, correct, explanation, option_explanations, difficulty, source, board, year, created_by)
  values (vid, p_question, n, p->>'stimulus', p->>'stem', p->'statements', p->'options', (p->>'correct')::smallint, p->>'explanation', p->'option_explanations', p->>'difficulty', p->>'source', p->>'board', (p->>'year')::smallint, auth.uid());
  update public.questions set current_version_id = vid, content_hash = p->>'hash' where id = p_question;
end $$;

drop function public.qbank_counts();
create function public.qbank_counts() returns table(topic_id uuid, difficulty text, board text, year int, total int, unused int, incorrect int, bookmarked int)
language sql stable security definer set search_path = '' as
$$
  select q.topic_id, v.difficulty, v.board, v.year::int, count(*)::int,
    count(*) filter (where r.question_id is null)::int,
    count(*) filter (where r.correct = false)::int,
    count(*) filter (where b.question_id is not null)::int
  from public.questions q
  join public.question_versions v on v.id = q.current_version_id
  left join public.my_last_results() r on r.question_id = q.id
  left join public.bookmarks b on b.question_id = q.id and b.user_id = auth.uid()
  where q.status = 'published' and auth.uid() is not null
  group by q.topic_id, v.difficulty, v.board, v.year
$$;

drop function public.create_session(uuid[], text, text[], int, text);
create function public.create_session(p_topics uuid[], p_filter text, p_difficulty text[], p_count int, p_mode text, p_boards text[] default null, p_years int[] default null) returns uuid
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
end $$;

create or replace function public.get_session(p_session uuid) returns jsonb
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
          'difficulty', v.difficulty, 'source', v.source, 'board', v.board, 'year', v.year,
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

revoke execute on function public.qbank_counts(), public.create_session(uuid[], text, text[], int, text, text[], int[]) from public, anon;
grant execute on function public.qbank_counts(), public.create_session(uuid[], text, text[], int, text, text[], int[]) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('question-images', 'question-images', true, 1048576, array['image/png','image/jpeg','image/webp']);
create policy admin_upload_question_images on storage.objects for insert to authenticated
  with check (bucket_id = 'question-images' and (select public.is_admin()));
