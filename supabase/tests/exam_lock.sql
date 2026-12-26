-- A question in a scheduled exam must not reach a student before release. Rolled back by the final error; "PASSED" means OK.
-- Needs at least 2 published questions without a shared stem.
do $t$
declare stu uuid := gen_random_uuid(); sid uuid; topics uuid[]; locked uuid; vid uuid; eid uuid; secs int; total int; pack jsonb;
begin
  insert into auth.users(id, email) values (stu, 'lock@x.test');
  perform set_config('request.jwt.claims', json_build_object('sub', stu)::text, true);
  select array_agg(distinct topic_id) into topics from public.questions where status = 'published';
  select id, current_version_id into locked, vid from public.questions where status = 'published' and group_id is null limit 1;
  select coalesce(sum(c.total), 0) into total from public.qbank_counts() c;
  insert into public.exams(title, kind, level, duration_min, question_count, total_marks, opens_at, closes_at, release_at)
  values ('lock test', 'model', 'SSC', 10, 1, 1, now() + interval '1 day', now() + interval '2 days', now() + interval '2 days') returning id into eid;
  insert into public.exam_questions(exam_id, position, question_id, version_id) values (eid, 1, locked, vid);

  sid := public.create_session(topics, 'all', array['easy','medium','hard'], 100, 'tutor');
  if exists (select 1 from public.session_questions where session_id = sid and question_id = locked) then raise exception 'leak: practice'; end if;
  if (select coalesce(sum(c.total), 0) from public.qbank_counts() c) >= total then raise exception 'leak: counts'; end if;
  if exists (select 1 from public.match_pool(null, 'all', null) m where m.id = locked) then raise exception 'leak: arena'; end if;
  begin pack := public.offline_pack(200); exception when others then if sqlerrm <> 'No questions to download yet' then raise; end if; end;
  if exists (select 1 from jsonb_array_elements(coalesce(pack->'questions', '[]')) e where (e->>'question_id')::uuid = locked) then raise exception 'leak: offline'; end if;
  begin
    sid := public.start_daily_challenge();
    if exists (select 1 from public.session_questions where session_id = sid and question_id = locked) then raise exception 'leak: daily'; end if;
  exception when others then if sqlerrm <> 'No questions yet' then raise; end if; end;

  sid := public.create_session(topics, 'all', array['easy','medium','hard'], 1, 'tutor');
  perform public.answer_question(sid, 1, 0, 500);
  select seconds into secs from public.session_questions where session_id = sid and position = 1;
  if secs > 1 then raise exception 'client time was trusted: %', secs; end if;

  update public.exams set opens_at = now() - interval '3 days', closes_at = now() - interval '2 days', release_at = now() - interval '2 days' where id = eid;
  if (select coalesce(sum(c.total), 0) from public.qbank_counts() c) <> total then raise exception 'still locked after release'; end if;
  raise exception 'PASSED';
end $t$;
