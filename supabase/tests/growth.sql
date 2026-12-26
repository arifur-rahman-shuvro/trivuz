-- Question types, practice order and rank history. Rolled back by the final error; "PASSED" means OK. Needs 5+ published questions.
do $t$
declare a uuid := gen_random_uuid(); topics uuid[]; sid uuid; h jsonb; mid uuid; i int;
begin
  insert into auth.users(id, email) values (a, 'ga@x.test');
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  select array_agg(id) into topics from public.topics;

  sid := public.create_session(topics, 'all', array['easy','medium','hard'], 100, 'tutor', p_order => 'oldest');
  if exists (select 1 from (
      select q.created_at, lag(q.created_at) over (order by sq.position) as before, q.group_id
      from public.session_questions sq join public.questions q on q.id = sq.question_id where sq.session_id = sid) x
    where x.group_id is null and x.before > x.created_at) then raise exception 'order'; end if;
  begin
    sid := public.create_session(topics, 'all', array['easy','medium','hard'], 100, 'tutor', p_types => array['single']);
    if exists (select 1 from public.session_questions sq join public.question_versions v on v.id = sq.version_id
      where sq.session_id = sid and (jsonb_array_length(to_jsonb(v.statements)) > 0 or coalesce(v.stimulus, '') <> '')) then raise exception 'type'; end if;
  exception when others then if sqlerrm <> 'No questions match this selection' then raise; end if; end;
  begin perform public.create_session(topics, 'all', array['easy','medium','hard'], 5, 'tutor', p_types => array['nothing']); raise exception 'bad type';
  exception when others then if sqlerrm <> 'No questions match this selection' then raise; end if; end;

  if public.my_rank_history()->>'best' is not null then raise exception 'best without matches'; end if;
  for i in 1..6 loop
    insert into public.matches(mode, format, scope_kind, size, seconds, total) values ('ranked', 'standard', 'mixed', 2, 30, 5) returning id into mid;
    insert into public.rating_events(user_id, match_id, before, after, at) values (a, mid, 1000, case when i = 2 then 1500 else 1000 + i * 10 end, date_trunc('quarter', now()) + make_interval(days => 1, mins => i));
  end loop;
  h := public.my_rank_history();
  if (h->'best'->>'rating')::int <> 1060 or jsonb_array_length(h->'points') <> 6 then raise exception 'history %', h; end if;
  raise exception 'PASSED';
end $t$;
