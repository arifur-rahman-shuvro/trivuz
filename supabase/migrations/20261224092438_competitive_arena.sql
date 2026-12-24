create table public.matches (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('quick','ranked','team','ffa')),
  format text not null check (format in ('standard','speed','accuracy','survival','mixed')),
  level text,
  scope_kind text not null default 'mixed' check (scope_kind in ('mixed','subject','chapter','topic')),
  scope_id uuid,
  scope_name text,
  size int not null,
  seconds int not null,
  gap int not null default 4,
  total int not null,
  status text not null default 'waiting' check (status in ('waiting','live','done','cancelled')),
  rematch_of uuid references public.matches(id) on delete set null,
  created_at timestamptz not null default now(),
  starts_at timestamptz
);
create index on public.matches (status, mode, format);
create table public.match_players (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  team int not null default 0,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  forfeited boolean not null default false,
  score int not null default 0,
  correct int not null default 0,
  placement int,
  outcome text check (outcome in ('win','draw','loss')),
  delta int not null default 0,
  primary key (match_id, user_id)
);
create index on public.match_players (user_id);
create table public.match_questions (
  match_id uuid not null references public.matches(id) on delete cascade,
  position int not null,
  question_id uuid not null references public.questions(id),
  version_id uuid not null references public.question_versions(id),
  primary key (match_id, position)
);
create table public.match_answers (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  position int not null,
  selected int not null,
  correct boolean not null,
  ms int not null,
  at timestamptz not null default now(),
  primary key (match_id, user_id, position)
);
create index on public.match_answers (user_id);
create table public.ratings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  rating int not null default 1000,
  games int not null default 0,
  wins int not null default 0,
  season date not null
);
create table public.rating_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  before int not null,
  after int not null,
  at timestamptz not null default now(),
  unique (user_id, match_id)
);
create table public.match_flags (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  reason text not null,
  at timestamptz not null default now(),
  unique (user_id, match_id, reason)
);
alter table public.matches enable row level security;
alter table public.match_players enable row level security;
alter table public.match_questions enable row level security;
alter table public.match_answers enable row level security;
alter table public.ratings enable row level security;
alter table public.rating_events enable row level security;
alter table public.match_flags enable row level security;
revoke all on public.matches, public.match_players, public.match_questions, public.match_answers, public.ratings, public.rating_events, public.match_flags from anon, authenticated;
insert into public.feature_flags(key, enabled) values ('arena', true) on conflict do nothing;

alter table public.xp_events drop constraint xp_events_kind_check;
alter table public.xp_events add constraint xp_events_kind_check check (kind in ('first','review','exam','test','target','streak','badge','quest','boss','match'));

create function public.season_start() returns date language sql stable set search_path = '' as
$$ select date_trunc('quarter', now() at time zone 'Asia/Dhaka')::date $$;

-- Questions a match may draw from.
create function public.match_pool(p_level text, p_kind text, p_scope uuid) returns table(id uuid, vid uuid)
language sql stable security definer set search_path = '' as
$$
  select q.id, q.current_version_id from public.questions q
  join public.topics t on t.id = q.topic_id join public.chapters c on c.id = t.chapter_id join public.subjects s on s.id = c.subject_id
  where q.status = 'published' and (p_level is null or s.level = p_level)
    and case p_kind when 'subject' then s.id = p_scope when 'chapter' then c.id = p_scope when 'topic' then t.id = p_scope else true end
$$;

create function public.start_match(p_match uuid) returns void language plpgsql security definer set search_path = '' as
$$
declare m public.matches; n int;
begin
  select * into m from public.matches where id = p_match for update;
  if m.status <> 'waiting' then return; end if;
  insert into public.match_questions(match_id, position, question_id, version_id)
  select m.id, row_number() over (), x.id, x.vid from (select * from public.match_pool(m.level, m.scope_kind, m.scope_id) order by random() limit m.total) x;
  get diagnostics n = row_count;
  if m.mode = 'team' then
    -- Strongest with weakest, so the sides are even.
    update public.match_players p set team = case when r.n in (1, 4) then 1 else 2 end
    from (select mp.user_id, row_number() over (order by coalesce(ra.rating, 1000) desc, mp.joined_at) as n
          from public.match_players mp left join public.ratings ra on ra.user_id = mp.user_id where mp.match_id = m.id) r
    where p.match_id = m.id and p.user_id = r.user_id;
  else
    update public.match_players p set team = r.n from (select user_id, row_number() over (order by joined_at) as n from public.match_players where match_id = m.id) r
    where p.match_id = m.id and p.user_id = r.user_id;
  end if;
  update public.matches set status = 'live', total = n, starts_at = now() + interval '5 seconds' where id = m.id;
end $$;

create function public.join_match(p_mode text, p_format text, p_kind text default 'mixed', p_scope uuid default null, p_rematch uuid default null)
returns uuid language plpgsql security definer set search_path = '' as
$$
declare
  uid uuid := auth.uid(); me public.profiles; old public.matches; mid uuid; lvl text; label text; size int; secs int; total int; mine int; n int;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into me from public.profiles where id = uid;
  if me.suspended_at is not null then raise exception 'This account is suspended'; end if;
  if not (select enabled from public.feature_flags where key = 'arena') then raise exception 'The arena is switched off for now'; end if;
  perform pg_advisory_xact_lock(hashtext('matchmaking'));

  if p_rematch is not null then
    select * into old from public.matches where id = p_rematch and status = 'done' and created_at > now() - interval '1 hour';
    if not found or not exists (select 1 from public.match_players where match_id = p_rematch and user_id = uid) then raise exception 'This match cannot be replayed'; end if;
    p_mode := old.mode; p_format := old.format; p_kind := old.scope_kind; p_scope := old.scope_id;
  end if;
  if p_mode not in ('quick','ranked','team','ffa') or p_format not in ('standard','speed','accuracy','survival','mixed') or p_kind not in ('mixed','subject','chapter','topic') then
    raise exception 'Invalid option'; end if;
  if p_mode = 'ranked' and p_format = 'survival' then raise exception 'Survival is not a ranked format'; end if;

  -- A match already running is the one to go back to.
  select m.id into mid from public.matches m join public.match_players p on p.match_id = m.id
  where p.user_id = uid and not p.forfeited and m.status = 'live'
    and m.starts_at + make_interval(secs => m.total * (m.seconds + m.gap)) > now() limit 1;
  if mid is not null then return mid; end if;
  delete from public.match_players p using public.matches m where p.match_id = m.id and m.status = 'waiting' and p.user_id = uid;

  if (select count(*) from public.match_players where user_id = uid and joined_at > now() - interval '1 hour') >= 30 then raise exception 'Too many matches in one hour'; end if;

  lvl := me.level;
  if p_kind = 'subject' then select s.name, s.level into label, lvl from public.subjects s where s.id = p_scope;
  elsif p_kind = 'chapter' then select c.name, s.level into label, lvl from public.chapters c join public.subjects s on s.id = c.subject_id where c.id = p_scope;
  elsif p_kind = 'topic' then select t.name, s.level into label, lvl from public.topics t join public.chapters c on c.id = t.chapter_id join public.subjects s on s.id = c.subject_id where t.id = p_scope;
  end if;
  if p_kind <> 'mixed' and label is null then raise exception 'Choose what to play'; end if;
  if p_kind = 'mixed' then p_scope := null; end if;
  if (select count(*) from public.match_pool(lvl, p_kind, p_scope)) < 5 then raise exception 'Not enough questions for a match yet'; end if;

  size := case when p_mode in ('team','ffa') then 4 else 2 end;
  if old.id is not null then select count(*) into size from public.match_players where match_id = old.id and not forfeited; end if;
  if size < 2 then raise exception 'The other players have left'; end if;
  secs := case p_format when 'speed' then 12 when 'accuracy' then 45 when 'survival' then 20 else 30 end;
  total := case p_format when 'survival' then 20 else 10 end;
  mine := coalesce((select rating from public.ratings where user_id = uid), 1000);

  select m.id into mid from public.matches m
  where m.status = 'waiting' and m.mode = p_mode and m.format = p_format and m.level is not distinct from lvl
    and m.scope_kind = p_kind and m.scope_id is not distinct from p_scope and m.rematch_of is not distinct from p_rematch
    and exists (select 1 from public.match_players p where p.match_id = m.id and p.last_seen > now() - interval '10 seconds')
    and (select count(*) from public.match_players p where p.match_id = m.id) < m.size
    -- Ranked opponents start close in rating; the range widens while someone waits.
    and (p_mode <> 'ranked' or p_rematch is not null or (select abs(coalesce(r.rating, 1000) - mine) from public.match_players p left join public.ratings r on r.user_id = p.user_id
        where p.match_id = m.id order by p.joined_at limit 1) <= 150 + 10 * extract(epoch from now() - m.created_at))
  order by m.created_at limit 1;

  if mid is null then
    insert into public.matches(mode, format, level, scope_kind, scope_id, scope_name, size, seconds, total, rematch_of)
    values (p_mode, p_format, lvl, p_kind, p_scope, label, size, secs, total, p_rematch) returning id into mid;
  end if;
  insert into public.match_players(match_id, user_id) values (mid, uid) on conflict do nothing;
  select count(*) into n from public.match_players where match_id = mid;
  if n >= (select m.size from public.matches m where m.id = mid) then perform public.start_match(mid); end if;
  return mid;
end $$;

create function public.finalize_match(p_match uuid) returns void language plpgsql security definer set search_path = '' as
$$
declare m public.matches; p record; k int; d int; before int; capped boolean; today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  select * into m from public.matches where id = p_match for update;
  if m.status <> 'live' then return; end if;
  update public.matches set status = 'done' where id = m.id;

  update public.match_players mp set
    score = coalesce((select sum(case
        when m.format = 'speed' then case when a.correct then 50 + floor(150 * greatest(0, 1 - a.ms / (m.seconds * 1000.0))) else 0 end
        when m.format = 'accuracy' then case when a.correct then 100 else -50 end
        when m.format = 'survival' then case when a.correct then 100 else 0 end
        else case when a.correct then 100 + floor(50 * greatest(0, 1 - a.ms / (m.seconds * 1000.0))) else 0 end end)
      from public.match_answers a where a.match_id = m.id and a.user_id = mp.user_id), 0),
    correct = (select count(*) from public.match_answers a where a.match_id = m.id and a.user_id = mp.user_id and a.correct),
    -- Never answering and gone before half time counts as leaving.
    forfeited = mp.forfeited or (not exists (select 1 from public.match_answers a where a.match_id = m.id and a.user_id = mp.user_id)
      and mp.last_seen < m.starts_at + make_interval(secs => m.total * (m.seconds + m.gap) / 2))
  where mp.match_id = m.id;

  with side as (
    select team, sum(score) filter (where not forfeited) as points, bool_and(forfeited) as gone from public.match_players where match_id = m.id group by team
  ), placed as (select team, rank() over (order by gone, points desc nulls last) as place from side)
  update public.match_players mp set placement = placed.place,
    outcome = case when mp.forfeited then 'loss' when placed.place > 1 then 'loss'
      when (select count(*) from placed x where x.place = 1) > 1 then 'draw' else 'win' end
  from placed where mp.match_id = m.id and mp.team = placed.team;

  -- The same players meeting again and again does not move ratings.
  capped := exists (
    select 1 from public.match_players a join public.match_players b on b.match_id = a.match_id and b.user_id > a.user_id
    where a.match_id = m.id and (
      select count(*) from public.match_players x join public.match_players y on y.match_id = x.match_id and y.user_id = b.user_id
      join public.matches z on z.id = x.match_id
      where x.user_id = a.user_id and z.mode = 'ranked' and z.status = 'done' and (z.created_at at time zone 'Asia/Dhaka')::date = today) > 3);

  if m.mode = 'ranked' then
    insert into public.ratings(user_id, season) select user_id, public.season_start() from public.match_players where match_id = m.id on conflict do nothing;
    -- A new season pulls everyone halfway back and asks for placement matches again.
    update public.ratings r set rating = (r.rating + 1000) / 2, games = 0, wins = 0, season = public.season_start()
    where r.season < public.season_start() and r.user_id in (select user_id from public.match_players where match_id = m.id);
    for p in
      select mp.user_id, r.rating, r.games,
        (select avg((case when mp.placement < o.placement then 1.0 when mp.placement = o.placement then 0.5 else 0 end)
            - 1.0 / (1 + power(10, (ro.rating - r.rating) / 400.0)))
         from public.match_players o join public.ratings ro on ro.user_id = o.user_id where o.match_id = m.id and o.team <> mp.team) as diff
      from public.match_players mp join public.ratings r on r.user_id = mp.user_id where mp.match_id = m.id
    loop
      k := case when p.games < 5 then 64 else 32 end;
      d := case when capped then 0 else round(k * coalesce(p.diff, 0))::int end;
      before := p.rating;
      update public.match_players set delta = d where match_id = m.id and user_id = p.user_id;
      insert into public.rating_events(user_id, match_id, before, after) values (p.user_id, m.id, before, greatest(before + d, 0)) on conflict do nothing;
    end loop;
    update public.ratings r set rating = greatest(r.rating + mp.delta, 0), games = r.games + 1, wins = r.wins + (mp.outcome = 'win')::int
    from public.match_players mp where mp.match_id = m.id and mp.user_id = r.user_id;
  end if;

  -- XP for playing properly, at most five matches a day.
  insert into public.xp_events(user_id, kind, ref, amount, day)
  select mp.user_id, 'match', m.id::text, case when mp.outcome = 'win' then 30 else 10 end, today
  from public.match_players mp
  where mp.match_id = m.id and not mp.forfeited
    and (select count(*) from public.match_answers a where a.match_id = m.id and a.user_id = mp.user_id) * 2 >= case when m.format = 'survival' then 1 else m.total end
    and (select count(*) from public.xp_events e where e.user_id = mp.user_id and e.kind = 'match' and e.day = today) < 5
  on conflict (user_id, kind, ref) do nothing;

  insert into public.match_flags(user_id, match_id, reason)
  select a.user_id, m.id, 'Several correct answers in under 1 second' from public.match_answers a
  where a.match_id = m.id and a.correct and a.ms < 1000 group by a.user_id having count(*) >= 3
  on conflict do nothing;
  if capped then
    insert into public.match_flags(user_id, match_id, reason) select user_id, m.id, 'Same ranked opponents more than 3 times today' from public.match_players where match_id = m.id on conflict do nothing;
  end if;
end $$;

create function public.match_state(p_match uuid) returns jsonb language plpgsql security definer set search_path = '' as
$$
declare uid uuid := auth.uid(); m public.matches; step int; pos int := 0; closed int := 0; opens timestamptz; out_at int;
begin
  if not exists (select 1 from public.match_players where match_id = p_match and user_id = uid) then raise exception 'Match not found'; end if;
  update public.match_players set last_seen = now() where match_id = p_match and user_id = uid;
  select * into m from public.matches where id = p_match;

  if m.status = 'waiting' then
    perform pg_advisory_xact_lock(hashtext('matchmaking'));
    delete from public.match_players where match_id = p_match and last_seen < now() - interval '10 seconds';
    if m.mode = 'ffa' and m.created_at < now() - interval '30 seconds' and (select count(*) from public.match_players where match_id = p_match) >= 3 then
      perform public.start_match(p_match);
    end if;
    select * into m from public.matches where id = p_match;
  end if;

  step := m.seconds + m.gap;
  if m.status = 'live' and (now() >= m.starts_at + make_interval(secs => m.total * step - m.gap)) then
    perform public.finalize_match(p_match);
    select * into m from public.matches where id = p_match;
  end if;
  if m.status = 'live' and now() >= m.starts_at then
    pos := least(floor(extract(epoch from now() - m.starts_at) / step)::int + 1, m.total);
    opens := m.starts_at + make_interval(secs => (pos - 1) * step);
    closed := case when now() >= opens + make_interval(secs => m.seconds) then pos else pos - 1 end;
  elsif m.status = 'done' then
    closed := m.total; pos := m.total;
  end if;

  -- In survival the first miss ends a player's run.
  if m.format = 'survival' and m.status = 'live' then
    select min(q.position) into out_at from public.match_questions q where q.match_id = p_match and q.position <= closed
      and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = uid and a.position = q.position and a.correct);
    if not exists (select 1 from public.match_players p where p.match_id = p_match and not p.forfeited and not exists (
        select 1 from public.match_questions q where q.match_id = p_match and q.position <= closed
          and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.position = q.position and a.correct))) then
      perform public.finalize_match(p_match);
      select * into m from public.matches where id = p_match;
    end if;
  end if;

  return jsonb_build_object(
    'id', m.id, 'status', m.status, 'mode', m.mode, 'format', m.format, 'scope_name', m.scope_name, 'size', m.size,
    'seconds', m.seconds, 'gap', m.gap, 'total', m.total, 'server_now', now(), 'starts_at', m.starts_at,
    'position', pos, 'eliminated', out_at is not null,
    'question', case when m.status = 'live' and pos > 0 then (
      select jsonb_build_object('stem', v.stem, 'stimulus', v.stimulus, 'statements', v.statements, 'options', v.options,
        'selected', (select selected from public.match_answers a where a.match_id = p_match and a.user_id = uid and a.position = pos),
        -- The key is sent only once the time for this question is over, for every player alike.
        'correct', case when closed >= pos then v.correct end)
      from public.match_questions q join public.question_versions v on v.id = q.version_id where q.match_id = p_match and q.position = pos) end,
    'review', case when m.status = 'done' then (
      select jsonb_agg(jsonb_build_object('stem', v.stem, 'options', v.options, 'correct', v.correct, 'explanation', v.explanation,
        'selected', (select selected from public.match_answers a where a.match_id = p_match and a.user_id = uid and a.position = q.position)) order by q.position)
      from public.match_questions q join public.question_versions v on v.id = q.version_id where q.match_id = p_match) end,
    'players', (select jsonb_agg(jsonb_build_object(
        'me', p.user_id = uid,
        'name', case when p.user_id = uid or pr.leaderboard then pr.display_name else 'Player' end,
        'avatar', case when p.user_id = uid or pr.leaderboard then pr.avatar end,
        'team', p.team, 'forfeited', p.forfeited, 'outcome', p.outcome, 'placement', p.placement, 'delta', p.delta,
        'score', case when m.status = 'done' then p.score else
          (select count(*) * 100 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.correct and a.position <= closed) end,
        'connected', p.last_seen > now() - interval '8 seconds',
        'answered', exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.position = pos))
        order by p.placement nulls last, p.team, p.joined_at)
      from public.match_players p join public.profiles pr on pr.id = p.user_id where p.match_id = p_match));
end $$;

create function public.answer_match(p_match uuid, p_position int, p_selected int) returns void language plpgsql security definer set search_path = '' as
$$
declare uid uuid := auth.uid(); m public.matches; step int; opens timestamptz; closes timestamptz; v public.question_versions; waiting int;
begin
  select * into m from public.matches where id = p_match for update;
  if not found or m.status <> 'live' or not exists (select 1 from public.match_players where match_id = p_match and user_id = uid and not forfeited) then
    raise exception 'This match is not running'; end if;
  step := m.seconds + m.gap;
  opens := m.starts_at + make_interval(secs => (p_position - 1) * step);
  closes := opens + make_interval(secs => m.seconds);
  if p_position < 1 or p_position > m.total or now() < opens or now() > closes + interval '1 second' then raise exception 'Time is over for this question'; end if;
  if m.format = 'survival' and exists (select 1 from public.match_questions q where q.match_id = p_match and q.position < p_position
      and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = uid and a.position = q.position and a.correct)) then
    raise exception 'You are out of this match'; end if;
  select w.* into v from public.match_questions q join public.question_versions w on w.id = q.version_id where q.match_id = p_match and q.position = p_position;
  if p_selected < 0 or p_selected >= jsonb_array_length(to_jsonb(v.options)) then raise exception 'Invalid option'; end if;
  insert into public.match_answers(match_id, user_id, position, selected, correct, ms)
  values (p_match, uid, p_position, p_selected, p_selected = v.correct, greatest(0, extract(epoch from now() - opens) * 1000)::int)
  on conflict do nothing;
  update public.match_players set last_seen = now() where match_id = p_match and user_id = uid;
  -- When everyone still playing has answered, move on without waiting out the clock.
  select count(*) into waiting from public.match_players p where p.match_id = p_match and not p.forfeited
    and not (m.format = 'survival' and exists (select 1 from public.match_questions q where q.match_id = p_match and q.position < p_position
      and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.position = q.position and a.correct)))
    and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.position = p_position);
  if waiting = 0 and now() < closes then update public.matches set starts_at = starts_at - (closes - now()) where id = p_match; end if;
end $$;

create function public.leave_match(p_match uuid) returns void language plpgsql security definer set search_path = '' as
$$
declare st text;
begin
  select status into st from public.matches where id = p_match;
  if st = 'waiting' then
    delete from public.match_players where match_id = p_match and user_id = auth.uid();
    update public.matches set status = 'cancelled' where id = p_match and not exists (select 1 from public.match_players where match_id = p_match);
  elsif st = 'live' then
    update public.match_players set forfeited = true where match_id = p_match and user_id = auth.uid();
    if (select count(distinct team) from public.match_players where match_id = p_match and not forfeited) < 2 then perform public.finalize_match(p_match); end if;
  end if;
end $$;

create function public.arena_home() returns jsonb language plpgsql security definer set search_path = '' as
$$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform public.finalize_match(m.id) from public.matches m join public.match_players p on p.match_id = m.id
  where p.user_id = uid and m.status = 'live' and m.starts_at + make_interval(secs => m.total * (m.seconds + m.gap)) <= now();
  return jsonb_build_object(
    'rating', (select jsonb_build_object('rating', case when r.season < public.season_start() then (r.rating + 1000) / 2 else r.rating end,
        'games', case when r.season < public.season_start() then 0 else r.games end, 'wins', case when r.season < public.season_start() then 0 else r.wins end)
      from public.ratings r where r.user_id = uid),
    'live', (select m.id from public.matches m join public.match_players p on p.match_id = m.id where p.user_id = uid and not p.forfeited and m.status = 'live' limit 1),
    'history', (select coalesce(jsonb_agg(to_jsonb(h) order by h.at desc), '[]') from (
      select m.id, m.mode, m.format, m.scope_name, m.created_at as at, p.outcome, p.placement, p.score, p.correct, m.total, p.delta
      from public.matches m join public.match_players p on p.match_id = m.id where p.user_id = uid and m.status = 'done' order by m.created_at desc limit 20) h));
end $$;

create function public.admin_match_flags() returns table(id bigint, user_id uuid, display_name text, reason text, at timestamptz)
language plpgsql stable security definer set search_path = '' as
$$
begin
  if not public.can('users') then raise exception 'Not allowed'; end if;
  return query select f.id, f.user_id, p.display_name, f.reason, f.at from public.match_flags f join public.profiles p on p.id = f.user_id order by f.at desc limit 100;
end $$;

revoke execute on function public.season_start(), public.match_pool(text, text, uuid), public.start_match(uuid), public.finalize_match(uuid),
  public.join_match(text, text, text, uuid, uuid), public.match_state(uuid), public.answer_match(uuid, int, int), public.leave_match(uuid),
  public.arena_home(), public.admin_match_flags() from public, anon, authenticated;
grant execute on function public.join_match(text, text, text, uuid, uuid), public.match_state(uuid), public.answer_match(uuid, int, int), public.leave_match(uuid),
  public.arena_home(), public.admin_match_flags() to authenticated;
