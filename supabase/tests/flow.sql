-- A student's core journey against the real functions. Needs at least one published question and one admin.
-- Everything is rolled back by the final error; "PASSED" in that message means every step worked.
do $t$
declare stu uuid := gen_random_uuid(); sid uuid; topics uuid[]; res jsonb;
begin
  insert into auth.users(id, email) values (stu, 'flow@x.test');
  if not exists (select 1 from public.profiles where id = stu) then raise exception 'no profile was created'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', stu)::text, true);
  select array_agg(distinct topic_id) into topics from public.questions where status = 'published';
  sid := public.create_session(topics, 'all', array['easy','medium','hard'], 5, 'tutor');
  perform public.answer_question(sid, 1, 0, 5);
  perform public.finish_session(sid);
  res := public.get_session(sid);
  if res->'questions'->0->'key' is null then raise exception 'no answer key after finishing'; end if;
  if (public.my_dashboard()->>'total_answered')::int <> 1 then raise exception 'dashboard did not count the answer'; end if;
  if (public.my_progression()->>'xp') is null then raise exception 'no progression'; end if;
  if public.can('staff') then raise exception 'a new student has staff rights'; end if;
  begin perform public.admin_overview(); raise exception 'student opened the admin overview';
  exception when others then if sqlerrm = 'student opened the admin overview' then raise; end if; end;
  raise exception 'PASSED';
end $t$;
