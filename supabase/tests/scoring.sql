-- Match scoring and solve time. Rolled back by the final error; "PASSED" means OK. Needs 5+ published questions.
do $t$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); mid uuid; s jsonb; got int; secs int; expect int; n int;
  vid uuid; qid uuid; topic uuid;

begin
  -- Solve time: estimated on insert, admin value kept, bad value refused.
  if public.estimate_seconds('What is speed?', null, '[]', 'easy') <> 20 then raise exception 'estimate recall'; end if;
  if public.estimate_seconds('A car covers $20\,m$ in $4\,s$. Speed?', null, '[]', 'medium') <> 55 then raise exception 'estimate numeric'; end if;
  select id into topic from public.topics limit 1;
  qid := gen_random_uuid(); vid := gen_random_uuid();
  insert into public.questions(id, topic_id, status, current_version_id, content_hash) values (qid, topic, 'draft', vid, 'timer-test');
  insert into public.question_versions(id, question_id, version, stem, options, correct, suggested_time_limit_seconds) values (vid, qid, 1, 'x', '["a","b","c","d"]', 0, 77);
  if (select time_source || suggested_time_limit_seconds from public.question_versions where id = vid) <> 'admin77' then raise exception 'admin time lost'; end if;
  if (public.parse_question('{"question":"q","options":["1","2","3","4"],"answer":"A","suggested_time_limit_seconds":45}')->>'seconds') <> '45' then raise exception 'parse time'; end if;
  begin perform public.parse_question('{"question":"q","options":["1","2","3","4"],"answer":"A","suggested_time_limit_seconds":5}'); raise exception 'bad time accepted';
  exception when others then if sqlerrm = 'bad time accepted' then raise; end if; end;

  insert into auth.users(id, email) values (a, 'sa@x.test'), (b, 'sb@x.test');
  insert into public.matches(mode, format, scope_kind, size, seconds, total) values ('ranked', 'standard', 'mixed', 2, 30, 5) returning id into mid;
  insert into public.match_players(match_id, user_id) values (mid, a), (mid, b);
  perform public.start_match(mid);
  if (select count(*) from public.match_questions where match_id = mid and seconds between 10 and 180 and opens_after is not null) <> 5 then raise exception 'no timer snapshot'; end if;
  update public.match_questions set seconds = 30, opens_after = (position - 1) * 34 where match_id = mid;

  -- Question 1 is open now.
  update public.matches set starts_at = now() - interval '2 seconds' where id = mid;
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  s := public.match_state(mid);
  if (s->>'position')::int <> 1 or (s->>'seconds')::int <> 30 or s->'question'->>'correct' is not null then raise exception 'state: %', s; end if;
  select v.correct into got from public.match_questions q join public.question_versions v on v.id = q.version_id where q.match_id = mid and q.position = 1;
  perform public.answer_match(mid, 1, got);
  perform public.answer_match(mid, 1, (got + 1) % 4); -- a second try changes nothing
  if (select selected from public.match_answers where match_id = mid and user_id = a and position = 1) <> got then raise exception 'answer replaced'; end if;

  -- Exact values at the boundaries, on a 30 s question: a answers, b mixes the rest.
  delete from public.match_answers where match_id = mid;
  insert into public.match_answers(match_id, user_id, position, selected, correct, ms)
  values (mid, a, 1, 0, true, 9999), (mid, a, 2, 0, true, 10000), (mid, a, 3, 0, true, 20000), (mid, a, 4, 1, false, 100),
         (mid, b, 1, 1, false, 100), (mid, b, 2, -1, false, 100);
  update public.matches set starts_at = now() - interval '1 hour' where id = mid;
  begin perform public.answer_match(mid, 5, 0); raise exception 'late accepted';
  exception when others then if sqlerrm = 'late accepted' then raise; end if; end;
  perform public.finalize_match(mid);
  perform public.finalize_match(mid);
  -- a: 110 + 105 + 100 - 25 - 5 = 285. b: -25 - 5 - 5 - 5 - 5 = -45.
  select score into got from public.match_players where match_id = mid and user_id = a;
  select score into expect from public.match_players where match_id = mid and user_id = b;
  if got <> 285 or expect <> -45 then raise exception 'scores % %', got, expect; end if;
  if (select outcome from public.match_players where match_id = mid and user_id = a) <> 'win' then raise exception 'winner'; end if;
  if (select count(*) from public.rating_events where match_id = mid) <> 2 then raise exception 'rating'; end if;
  s := public.match_state(mid);
  if s->'review'->0->'points'->>'bonus' <> '10' or s->'review'->4->'points'->>'result' <> 'timeout' then raise exception 'breakdown: %', s->'review'; end if;

  -- Tie on points and correct answers: the quicker total wins.
  insert into public.matches(mode, format, scope_kind, size, seconds, total) values ('quick', 'standard', 'mixed', 2, 30, 5) returning id into mid;
  insert into public.match_players(match_id, user_id) values (mid, a), (mid, b);
  perform public.start_match(mid);
  update public.match_questions set seconds = 60, opens_after = (position - 1) * 64 where match_id = mid;
  insert into public.match_answers(match_id, user_id, position, selected, correct, ms)
  values (mid, a, 1, 0, true, 15000), (mid, b, 1, 0, true, 12000);
  update public.matches set starts_at = now() - interval '1 hour' where id = mid;
  perform public.tick_matches();
  if (select outcome from public.match_players where match_id = mid and user_id = b) <> 'win'
     or (select score from public.match_players where match_id = mid and user_id = a) <> 90 then raise exception 'tie-break'; end if;

  if has_function_privilege('authenticated', 'public.match_points(uuid)', 'execute') then raise exception 'points readable'; end if;
  raise exception 'PASSED';
end $t$;
