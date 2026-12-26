-- Friends, blocking and private rooms. Rolled back by the final error; "PASSED" means OK. Needs 5+ published questions.
do $t$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); mid uuid; s jsonb; code text; pid text;
begin
  insert into auth.users(id, email) values (a, 'fa@x.test'), (b, 'fb@x.test'), (c, 'fc@x.test');
  update public.profiles set level = null where id in (a, b, c);
  if (select count(distinct player_id) from public.profiles where id in (a, b, c)) <> 3 then raise exception 'player ids'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  select player_id into pid from public.profiles where id = b;
  perform public.friend_request(lower(pid));
  begin perform public.friend_request(pid); raise exception 'asked twice'; exception when others then if sqlerrm <> 'You already asked' then raise; end if; end;
  begin perform public.friend_respond(b, 'accept'); raise exception 'self accept'; exception when others then if sqlerrm <> 'That request is gone' then raise; end if; end;
  begin perform public.friend_profile(b); raise exception 'open early'; exception when others then if sqlerrm not like 'You can only%' then raise; end if; end;
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  if jsonb_array_length(public.my_friends()->'incoming') <> 1 then raise exception 'no request'; end if;
  perform public.friend_respond(a, 'accept');
  if public.friend_profile(a)->>'id' <> a::text then raise exception 'profile'; end if;

  -- Challenge: only a friend can be invited, and the match starts when both are ready.
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  begin perform public.create_room('standard', 'mixed', null, 5, 2, c); raise exception 'stranger invited'; exception when others then if sqlerrm <> 'You can only invite friends' then raise; end if; end;
  mid := public.create_room('standard', 'mixed', null, 5, 2, b);
  select room_code into code from public.matches where id = mid;
  perform public.room_ready(mid, true);
  if (select status from public.matches where id = mid) <> 'waiting' then raise exception 'started alone'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  if jsonb_array_length(public.my_friends()->'invites') <> 1 then raise exception 'no invite'; end if;
  if public.respond_invite(mid, true) <> mid then raise exception 'join'; end if;
  s := public.match_state(mid);
  if s->>'code' <> code or (s->>'hosting')::boolean then raise exception 'room state %', s; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', c)::text, true);
  begin perform public.join_room(code); raise exception 'full room joined'; exception when others then if sqlerrm not in ('This room is full', 'This room is closed') then raise; end if; end;
  begin perform public.match_state(mid); raise exception 'outsider read'; exception when others then if sqlerrm <> 'Match not found' then raise; end if; end;
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  perform public.room_ready(mid, true);
  if (select status from public.matches where id = mid) <> 'live' then raise exception 'not started'; end if;
  if (select rules from public.matches where id = mid) is null then raise exception 'no scoring rules'; end if;
  update public.matches set starts_at = now() - interval '1 hour' where id = mid;
  perform public.finalize_match(mid);
  if exists (select 1 from public.rating_events where match_id = mid) or exists (select 1 from public.xp_events where kind = 'match' and ref = mid::text) then raise exception 'room match rewarded'; end if;

  -- Blocking ends the friendship and closes every way back.
  perform public.friend_respond(a, 'block');
  if public.is_friend(a, b) then raise exception 'still friends'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  begin perform public.friend_request(pid); raise exception 'blocked asked'; exception when others then if sqlerrm not like 'No student%' then raise; end if; end;
  mid := public.create_room('speed');
  select room_code into code from public.matches where id = mid;
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  begin perform public.join_room(code); raise exception 'blocked joined'; exception when others then if sqlerrm <> 'This room is closed' then raise; end if; end;
  begin perform public.join_match('private', 'standard'); raise exception 'queue took private'; exception when others then if sqlerrm <> 'Invalid option' then raise; end if; end;

  -- The host leaving closes the room.
  perform set_config('request.jwt.claims', json_build_object('sub', c)::text, true);
  perform public.join_room(code);
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  perform public.leave_match(mid);
  if (select status from public.matches where id = mid) <> 'cancelled' then raise exception 'room still open'; end if;

  if has_table_privilege('authenticated', 'public.friendships', 'select') or has_column_privilege('authenticated', 'public.profiles', 'player_id', 'update') then raise exception 'too open'; end if;
  raise exception 'PASSED';
end $t$;
