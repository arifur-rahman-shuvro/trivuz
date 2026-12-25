-- Speed of the busiest queries with 2000 made-up students. Everything is rolled back by the final error,
-- and the numbers are in that error message. Run outside study hours.
do $t$
declare out text := ''; t0 timestamptz; one uuid;
begin
  insert into auth.users(id,email) select gen_random_uuid(), 'load'||i||'@x.test' from generate_series(1,2000) i;
  update public.profiles p set leaderboard = true, level = 'SSC' from auth.users u where u.id = p.id and u.email like 'load%@x.test';
  insert into public.xp_events(user_id,kind,ref,amount,day) select u.id,'first','r'||g, 5, current_date - (g % 20) from auth.users u cross join generate_series(1,20) g where u.email like 'load%@x.test';
  insert into public.sessions(user_id,mode) select id,'tutor' from auth.users where email like 'load%@x.test';
  insert into public.session_questions(session_id,position,question_id,version_id,selected,answered_at,seconds)
  select s.id, row_number() over (partition by s.id order by q.id), q.id, q.current_version_id, 0, now(), 5
  from public.sessions s join auth.users u on u.id=s.user_id cross join (select id, current_version_id from public.questions where current_version_id is not null limit 20) q where u.email like 'load%@x.test';
  analyze public.session_questions; analyze public.xp_events; analyze public.sessions; analyze public.profiles;
  select id into one from auth.users where email='load1@x.test';
  perform set_config('request.jwt.claims', json_build_object('sub',one)::text, true);
  t0 := clock_timestamp(); perform public.my_dashboard(); out := out || ' dashboard=' || round(extract(epoch from clock_timestamp()-t0)*1000) || 'ms';
  t0 := clock_timestamp(); perform count(*) from public.qbank_counts(); out := out || ' question counts=' || round(extract(epoch from clock_timestamp()-t0)*1000) || 'ms';
  t0 := clock_timestamp(); perform public.leaderboard('xp','all'); out := out || ' ranks=' || round(extract(epoch from clock_timestamp()-t0)*1000) || 'ms';
  t0 := clock_timestamp(); perform public.my_progression(); out := out || ' progression=' || round(extract(epoch from clock_timestamp()-t0)*1000) || 'ms';
  raise exception 'RESULT %', out;
end $t$;
