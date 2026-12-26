-- Mission, retry, reasons, insights and problem reports. Rolled back by the final error; "PASSED" means OK.
do $t$
declare stu uuid := gen_random_uuid(); sid uuid; rid uuid; topics uuid[]; n int; res jsonb;
begin
  insert into auth.users(id, email) values (stu, 'feat@x.test');
  perform set_config('request.jwt.claims', json_build_object('sub', stu)::text, true);
  select array_agg(distinct topic_id) into topics from public.questions where status = 'published';
  sid := public.create_session(topics, 'all', array['easy','medium','hard'], 6, 'timed');
  begin perform public.retry_session(sid); raise exception 'retried a running test';
  exception when others then if sqlerrm <> 'Answers are not out yet' then raise; end if; end;
  select (v.correct + 1) % jsonb_array_length(to_jsonb(v.options)) into n from public.session_questions q join public.question_versions v on v.id = q.version_id where q.session_id = sid and q.position = 1;
  perform public.set_confidence(sid, 1, 'sure');
  perform public.answer_question(sid, 1, n, 5);
  perform public.set_reason(sid, 1, 'misread');
  if exists (select 1 from public.session_questions where session_id = sid and reason is not null) then raise exception 'reason before result'; end if;
  perform public.finish_session(sid);
  perform public.set_reason(sid, 1, 'misread');
  res := public.my_insights();
  if res->'reasons'->>'misread' <> '1' or res->'confidence'->'sure'->>'total' <> '1' then raise exception 'insights wrong: %', res; end if;
  rid := public.retry_session(sid);
  if not exists (select 1 from public.session_questions where session_id = rid) then raise exception 'empty retry'; end if;
  perform public.create_session(topics, 'attempted', array['easy','medium','hard'], 5, 'tutor');
  rid := public.start_mission();
  select count(*) into n from public.session_questions where session_id = rid;
  if n < 1 or n > 10 then raise exception 'mission size %', n; end if;
  perform public.report_problem('The page did not load', '/practice');
  begin perform public.admin_problems(); raise exception 'student read reports';
  exception when others then if sqlerrm <> 'Admin only' then raise; end if; end;
  begin perform public.admin_quality(); raise exception 'student read quality';
  exception when others then if sqlerrm <> 'Admin only' then raise; end if; end;
  update public.profiles set role = 'admin' where id = stu;
  if jsonb_array_length(public.admin_problems()) < 1 then raise exception 'report missing'; end if;
  perform public.admin_quality();
  raise exception 'PASSED';
end $t$;
