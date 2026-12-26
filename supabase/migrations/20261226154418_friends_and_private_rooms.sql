-- Friends, blocking, friend challenges and private rooms. No messaging. Room matches never touch ratings or XP.

create function public.new_player_id() returns text language sql volatile set search_path = '' as
$$ select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 8) $$;
alter table public.profiles add column player_id text not null unique default public.new_player_id(),
  add column friend_requests boolean not null default true;
-- A volatile default is worked out once per existing row, so every student already has their own ID.
revoke execute on function public.new_player_id() from public, anon;
grant execute on function public.new_player_id() to authenticated, service_role, supabase_auth_admin;

-- One row per pair of students.
create table public.friendships (
  a uuid not null references public.profiles(id) on delete cascade,
  b uuid not null references public.profiles(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (a, b), check (a < b), check (requested_by in (a, b))
);
create index on public.friendships (b);
create table public.blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (blocker, blocked), check (blocker <> blocked)
);
create index on public.blocks (blocked);

alter table public.matches drop constraint matches_mode_check;
alter table public.matches add constraint matches_mode_check check (mode in ('quick','ranked','team','ffa','private')),
  add column room_code text unique, add column host uuid references public.profiles(id) on delete set null;
alter table public.match_players add column ready boolean not null default false;
create table public.room_invites (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  at timestamptz not null default now(),
  primary key (match_id, user_id)
);
create index on public.room_invites (user_id, status);

alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.room_invites enable row level security;
revoke all on public.friendships, public.blocks, public.room_invites from anon, authenticated;

create function public.is_blocked(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.blocks where (blocker = x and blocked = y) or (blocker = y and blocked = x)) $$;
create function public.is_friend(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.friendships where a = least(x, y) and b = greatest(x, y) and accepted) $$;

-- The signed-in, not suspended student.
create function public.social_user() returns uuid language plpgsql stable security definer set search_path = '' as
$$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if (select suspended_at from public.profiles where id = uid) is not null then raise exception 'This account is suspended'; end if;
  return uid;
end $$;

-- What one student may see of another: name, picture, class and match rating.
create function public.player_card(p uuid) returns jsonb language sql stable security definer set search_path = '' as
$$
  select jsonb_build_object('id', pr.id, 'name', pr.display_name, 'avatar', case when pr.show_avatar then pr.avatar end, 'level', pr.level,
    'rating', case when r.season < public.season_start() then (r.rating + 1000) / 2 else coalesce(r.rating, 1000) end,
    'games', case when r.season < public.season_start() then 0 else coalesce(r.games, 0) end)
  from public.profiles pr left join public.ratings r on r.user_id = pr.id where pr.id = p
$$;

create function public.notify_social(p_user uuid, p_kind text, p_key text, p_title text, p_href text) returns void
language sql security definer set search_path = '' as
$$
  insert into public.notifications(user_id, kind, key, title, body, href)
  select p_user, p_kind, p_key, p_title, '', p_href
  where not coalesce((select notify->'off' from public.profiles where id = p_user), '[]'::jsonb) ? p_kind
  on conflict (user_id, key) do nothing
$$;

create function public.my_friends() returns jsonb language plpgsql stable security definer set search_path = '' as
$$
declare uid uuid := public.social_user();
begin
  return (select jsonb_build_object('player_id', player_id, 'open', friend_requests) from public.profiles where id = uid) || jsonb_build_object(
    'friends', (select coalesce(jsonb_agg(public.player_card(case when a = uid then b else a end) order by created_at), '[]') from public.friendships where uid in (a, b) and accepted),
    'incoming', (select coalesce(jsonb_agg(public.player_card(requested_by) order by created_at desc), '[]') from public.friendships where uid in (a, b) and not accepted and requested_by <> uid),
    'outgoing', (select coalesce(jsonb_agg(public.player_card(case when a = uid then b else a end) order by created_at desc), '[]') from public.friendships where uid in (a, b) and not accepted and requested_by = uid),
    'blocked', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name) order by k.at desc), '[]') from public.blocks k join public.profiles p on p.id = k.blocked where k.blocker = uid),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('match_id', m.id, 'name', p.display_name, 'format', m.format, 'scope_name', m.scope_name, 'total', m.total) order by i.at desc), '[]')
      from public.room_invites i join public.matches m on m.id = i.match_id join public.profiles p on p.id = i.invited_by
      where i.user_id = uid and i.status = 'pending' and m.status = 'waiting' and m.created_at > now() - interval '15 minutes'
        and exists (select 1 from public.match_players h where h.match_id = m.id and h.user_id = m.host)));
end $$;

create function public.friend_request(p_player_id text) returns text language plpgsql security definer set search_path = '' as
$$
declare uid uuid := public.social_user(); other public.profiles; f public.friendships; me text;
begin
  perform pg_advisory_xact_lock(hashtext('friends'));
  select * into other from public.profiles where player_id = upper(regexp_replace(coalesce(p_player_id, ''), '[^A-Za-z0-9]', '', 'g'));
  if other.id = uid then raise exception 'That is your own ID'; end if;
  -- The same answer for a wrong ID, a block, a suspension or closed requests, so none of them can be found out.
  if other.id is null or other.suspended_at is not null or public.is_blocked(uid, other.id) then raise exception 'No student can be added with that ID'; end if;
  select * into f from public.friendships where a = least(uid, other.id) and b = greatest(uid, other.id);
  select display_name into me from public.profiles where id = uid;
  if f.a is not null then
    if f.accepted then raise exception 'You are already friends'; end if;
    if f.requested_by = uid then raise exception 'You already asked'; end if;
    update public.friendships set accepted = true where a = f.a and b = f.b;
    perform public.notify_social(other.id, 'friend', 'friend-ok:' || uid, me || ' accepted your friend request', '/friends');
    return other.display_name;
  end if;
  if not other.friend_requests then raise exception 'No student can be added with that ID'; end if;
  if (select count(*) from public.friendships where requested_by = uid and not accepted) >= 30 then raise exception 'You have too many requests waiting'; end if;
  insert into public.friendships(a, b, requested_by) values (least(uid, other.id), greatest(uid, other.id), uid);
  perform public.notify_social(other.id, 'friend', 'friend:' || uid || ':' || current_date, me || ' sent you a friend request', '/friends');
  return other.display_name;
end $$;

create function public.friend_respond(p_id uuid, p_action text) returns void language plpgsql security definer set search_path = '' as
$$
declare uid uuid := public.social_user(); me text;
begin
  perform pg_advisory_xact_lock(hashtext('friends'));
  if p_action = 'accept' then
    update public.friendships set accepted = true where a = least(uid, p_id) and b = greatest(uid, p_id) and not accepted and requested_by = p_id;
    if not found then raise exception 'That request is gone'; end if;
    select display_name into me from public.profiles where id = uid;
    perform public.notify_social(p_id, 'friend', 'friend-ok:' || uid, me || ' accepted your friend request', '/friends');
  elsif p_action in ('decline','cancel','remove','block') then
    if p_action = 'block' then
      if p_id = uid or not exists (select 1 from public.profiles where id = p_id) then raise exception 'Invalid player'; end if;
      insert into public.blocks(blocker, blocked) values (uid, p_id) on conflict do nothing;
    end if;
    delete from public.friendships where a = least(uid, p_id) and b = greatest(uid, p_id);
    update public.room_invites set status = 'declined' where status = 'pending' and ((user_id = uid and invited_by = p_id) or (user_id = p_id and invited_by = uid));
  elsif p_action = 'unblock' then
    delete from public.blocks where blocker = uid and blocked = p_id;
  else
    raise exception 'Invalid action';
  end if;
end $$;

create function public.set_friend_requests(p_open boolean) returns void language plpgsql security definer set search_path = '' as
$$ begin update public.profiles set friend_requests = p_open where id = public.social_user(); end $$;

create function public.friend_profile(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as
$$
declare uid uuid := public.social_user();
begin
  if not public.is_friend(uid, p_id) then raise exception 'You can only open a friend''s profile'; end if;
  return public.player_card(p_id) || (select jsonb_build_object(
      'played', count(*), 'won', count(*) filter (where me.outcome = 'win'), 'lost', count(*) filter (where me.outcome = 'loss'))
    from public.match_players me join public.match_players them on them.match_id = me.match_id and them.user_id = p_id
    join public.matches m on m.id = me.match_id and m.status = 'done' where me.user_id = uid);
end $$;

-- Puts a student in a waiting room, or says why not. Callers hold the matchmaking lock.
create function public.enter_room(p_match uuid, p_user uuid) returns uuid language plpgsql security definer set search_path = '' as
$$
declare m public.matches; running uuid;
begin
  select * into m from public.matches where id = p_match and mode = 'private';
  if exists (select 1 from public.match_players where match_id = p_match and user_id = p_user) then return p_match; end if;
  if m.id is null or m.status <> 'waiting' or m.created_at < now() - interval '30 minutes'
    or not exists (select 1 from public.match_players where match_id = m.id and user_id = m.host)
    or exists (select 1 from public.match_players where match_id = m.id and public.is_blocked(user_id, p_user)) then
    raise exception 'This room is closed'; end if;
  if (select count(*) from public.match_players where match_id = m.id) >= m.size then raise exception 'This room is full'; end if;
  select x.id into running from public.matches x join public.match_players p on p.match_id = x.id
  where p.user_id = p_user and not p.forfeited and x.status = 'live' and public.match_ends(x) > now() limit 1;
  if running is not null then raise exception 'Finish your running match first'; end if;
  delete from public.match_players p using public.matches x where p.match_id = x.id and x.status = 'waiting' and p.user_id = p_user;
  insert into public.match_players(match_id, user_id) values (m.id, p_user);
  return m.id;
end $$;

create function public.room_invite(p_match uuid, p_friend uuid) returns void language plpgsql security definer set search_path = '' as
$$
declare uid uuid := public.social_user(); me text;
begin
  if not exists (select 1 from public.matches m join public.match_players p on p.match_id = m.id and p.user_id = uid
      where m.id = p_match and m.mode = 'private' and m.status = 'waiting') then raise exception 'This room is closed'; end if;
  if not public.is_friend(uid, p_friend) then raise exception 'You can only invite friends'; end if;
  if (select count(*) from public.room_invites where invited_by = uid and at > now() - interval '1 hour') >= 30 then raise exception 'Too many invites in one hour'; end if;
  insert into public.room_invites(match_id, user_id, invited_by) values (p_match, p_friend, uid) on conflict do nothing;
  select display_name into me from public.profiles where id = uid;
  perform public.notify_social(p_friend, 'challenge', 'challenge:' || p_match, me || ' challenged you', '/friends');
end $$;

create function public.create_room(p_format text, p_kind text default 'mixed', p_scope uuid default null, p_total int default 10, p_size int default 2, p_invite uuid default null)
returns uuid language plpgsql security definer set search_path = '' as
$$
declare uid uuid := public.social_user(); me public.profiles; mid uuid; lvl text; label text; secs int; running uuid;
begin
  if not (select enabled from public.feature_flags where key = 'arena') then raise exception 'The arena is switched off for now'; end if;
  if p_format not in ('standard','speed','accuracy','mixed') or p_kind not in ('mixed','subject','chapter','topic') or p_total not in (5,10,15,20) or p_size not between 2 and 4 then
    raise exception 'Invalid option'; end if;
  perform pg_advisory_xact_lock(hashtext('matchmaking'));
  select * into me from public.profiles where id = uid;
  lvl := me.level;
  if p_kind = 'subject' then select s.name, s.level into label, lvl from public.subjects s where s.id = p_scope;
  elsif p_kind = 'chapter' then select c.name, s.level into label, lvl from public.chapters c join public.subjects s on s.id = c.subject_id where c.id = p_scope;
  elsif p_kind = 'topic' then select t.name, s.level into label, lvl from public.topics t join public.chapters c on c.id = t.chapter_id join public.subjects s on s.id = c.subject_id where t.id = p_scope;
  end if;
  if p_kind <> 'mixed' and label is null then raise exception 'Choose what to play'; end if;
  if p_kind = 'mixed' then p_scope := null; end if;
  if (select count(*) from public.match_pool(lvl, p_kind, p_scope)) < 5 then raise exception 'Not enough questions for a match yet'; end if;
  select x.id into running from public.matches x join public.match_players p on p.match_id = x.id
  where p.user_id = uid and not p.forfeited and x.status = 'live' and public.match_ends(x) > now() limit 1;
  if running is not null then raise exception 'Finish your running match first'; end if;
  if (select count(*) from public.match_players where user_id = uid and joined_at > now() - interval '1 hour') >= 30 then raise exception 'Too many matches in one hour'; end if;
  delete from public.match_players p using public.matches x where p.match_id = x.id and x.status = 'waiting' and p.user_id = uid;
  secs := case p_format when 'speed' then 12 when 'accuracy' then 45 else 30 end;
  insert into public.matches(mode, format, level, scope_kind, scope_id, scope_name, size, seconds, total, host, room_code)
  values ('private', p_format, lvl, p_kind, p_scope, label, p_size, secs, p_total, uid, substr(public.new_player_id(), 1, 6)) returning id into mid;
  insert into public.match_players(match_id, user_id) values (mid, uid);
  if p_invite is not null then perform public.room_invite(mid, p_invite); end if;
  return mid;
end $$;

create function public.join_room(p_code text) returns uuid language plpgsql security definer set search_path = '' as
$$
declare uid uuid := public.social_user(); mid uuid;
begin
  -- Guessing codes is limited.
  if (select count(*) from public.match_players where user_id = uid and joined_at > now() - interval '1 hour') >= 30 then raise exception 'Too many matches in one hour'; end if;
  perform pg_advisory_xact_lock(hashtext('matchmaking'));
  select id into mid from public.matches where room_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  return public.enter_room(mid, uid);
end $$;

create function public.respond_invite(p_match uuid, p_accept boolean) returns uuid language plpgsql security definer set search_path = '' as
$$
declare uid uuid := public.social_user();
begin
  perform pg_advisory_xact_lock(hashtext('matchmaking'));
  update public.room_invites set status = case when p_accept then 'accepted' else 'declined' end where match_id = p_match and user_id = uid and status = 'pending';
  if not found then raise exception 'That challenge is gone'; end if;
  if not p_accept then return null; end if;
  return public.enter_room(p_match, uid);
end $$;

-- The match starts when everyone in the room, at least two, is ready.
create function public.room_ready(p_match uuid, p_ready boolean) returns void language plpgsql security definer set search_path = '' as
$$
declare uid uuid := public.social_user();
begin
  perform pg_advisory_xact_lock(hashtext('matchmaking'));
  update public.match_players p set ready = p_ready, last_seen = now() from public.matches m
  where p.match_id = p_match and p.user_id = uid and m.id = p_match and m.mode = 'private' and m.status = 'waiting';
  if not found then raise exception 'This room is closed'; end if;
  if (select count(*) >= 2 and bool_and(ready) from public.match_players where match_id = p_match) then perform public.start_match(p_match); end if;
end $$;

-- Small changes to existing functions; each must find the text it replaces.
create or replace function pg_temp.patch(fn regprocedure, variadic pairs text[]) returns void language plpgsql as $f$
declare d text := pg_get_functiondef(fn); i int := 1;
begin
  while i < array_length(pairs, 1) loop
    if position(pairs[i] in d) = 0 then raise exception 'patch text not found in %: %', fn, pairs[i]; end if;
    d := replace(d, pairs[i], pairs[i + 1]); i := i + 2;
  end loop;
  execute d;
end $f$;

-- A room waits longer for a player who looks away, shows its code and names, and closes when the host is gone.
select pg_temp.patch('public.match_state(uuid)',
  'last_seen < now() - interval ''10 seconds''', 'last_seen < now() - case when m.mode = ''private'' then interval ''90 seconds'' else interval ''10 seconds'' end',
  '''position'', pos,', '''code'', m.room_code, ''hosting'', m.host = uid, ''position'', pos,',
  '''me'', p.user_id = uid,', '''me'', p.user_id = uid, ''ready'', p.ready,',
  'p.user_id = uid or pr.leaderboard then pr.display_name', 'p.user_id = uid or pr.leaderboard or m.mode = ''private'' then pr.display_name',
  'p.user_id = uid or (pr.leaderboard and pr.show_avatar)', 'p.user_id = uid or ((pr.leaderboard or m.mode = ''private'') and pr.show_avatar)');
select pg_temp.patch('public.leave_match(uuid)', 'delete from public.match_players where match_id = p_match and user_id = auth.uid();',
  'update public.matches set status = ''cancelled'' where id = p_match and host = auth.uid();
    delete from public.match_players where match_id = p_match and user_id = auth.uid();');
-- Room matches give no XP, so friends cannot farm it.
select pg_temp.patch('public.finalize_match(uuid)', 'where mp.match_id = m.id and not mp.forfeited', 'where mp.match_id = m.id and m.mode <> ''private'' and not mp.forfeited');

revoke execute on function public.is_blocked(uuid, uuid), public.is_friend(uuid, uuid), public.social_user(), public.player_card(uuid),
  public.notify_social(uuid, text, text, text, text), public.my_friends(), public.friend_request(text), public.friend_respond(uuid, text),
  public.set_friend_requests(boolean), public.friend_profile(uuid), public.enter_room(uuid, uuid), public.room_invite(uuid, uuid),
  public.create_room(text, text, uuid, int, int, uuid), public.join_room(text), public.respond_invite(uuid, boolean), public.room_ready(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.my_friends(), public.friend_request(text), public.friend_respond(uuid, text), public.set_friend_requests(boolean),
  public.friend_profile(uuid), public.room_invite(uuid, uuid), public.create_room(text, text, uuid, int, int, uuid), public.join_room(text),
  public.respond_invite(uuid, boolean), public.room_ready(uuid, boolean) to authenticated;
