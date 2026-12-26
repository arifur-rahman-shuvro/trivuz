-- Suggested solve time per question, and server-side match scoring: +100 correct, -25 wrong, -5 skipped or
-- timed out, and +10/+5/+0 for a correct answer in the first/middle/final third of that question's timer.

alter table public.question_versions
  add column suggested_time_limit_seconds int check (suggested_time_limit_seconds between 10 and 600),
  add column time_source text not null default 'auto' check (time_source in ('auto','admin'));

create function public.estimate_seconds(p_stem text, p_stimulus text, p_statements jsonb, p_difficulty text)
returns int language sql immutable set search_path = '' as $f$
  with x as (
    select coalesce(p_stimulus,'') || ' ' || coalesce(p_stem,'') as body,
      coalesce(jsonb_array_length(p_statements), 0) as statements
  ), f as (
    select statements, length(body) as len,
      -- A number inside a formula, or next to a unit, usually means working something out.
      body ~ '\$[^$]*[0-9]' or body ~ '[0-9০-৯]+\s*(m/s|km|kg|cm|mol|g|N|J|W|V|A|Hz|Pa)([^a-z]|$)' as numeric,
      position('![' in body) > 0 as image
    from x
  )
  select least(180, greatest(
      case when numeric then case p_difficulty when 'easy' then 40 when 'hard' then 90 else 55 end
        else case p_difficulty when 'easy' then 20 when 'hard' then 45 else 30 end end,
      case when image then 45 else 0 end)
    + case when statements > 0 then 10 else 0 end
    + case when len > 250 then 10 else 0 end)
  from f
$f$;

create function public.fill_solve_time() returns trigger language plpgsql set search_path = '' as $f$
declare guess int := public.estimate_seconds(new.stem, new.stimulus, new.statements, new.difficulty);
begin
  new.time_source := case when new.suggested_time_limit_seconds is null or new.suggested_time_limit_seconds = guess then 'auto' else 'admin' end;
  new.suggested_time_limit_seconds := coalesce(new.suggested_time_limit_seconds, guess);
  return new;
end $f$;
create trigger question_versions_solve_time before insert on public.question_versions for each row execute function public.fill_solve_time();

update public.question_versions set suggested_time_limit_seconds = public.estimate_seconds(stem, stimulus, statements, difficulty)
where suggested_time_limit_seconds is null;
alter table public.question_versions alter column suggested_time_limit_seconds set not null;

alter table public.matches add column rules jsonb;
alter table public.match_questions add column seconds int, add column opens_after int;
alter table public.match_players add column ms int;

-- When question p opens, how long it lasts, and when the whole match ends (older matches had one timer for all).
create function public.match_slot(m public.matches, q public.match_questions, out opens timestamptz, out secs int)
language sql stable set search_path = '' as $f$
  select m.starts_at + make_interval(secs => coalesce(q.opens_after, (q.position - 1) * (m.seconds + m.gap))), coalesce(q.seconds, m.seconds)
$f$;
create function public.match_ends(m public.matches) returns timestamptz language sql stable security definer set search_path = '' as $f$
  select m.starts_at + make_interval(secs => coalesce(
    (select max(q.opens_after + q.seconds) from public.match_questions q where q.match_id = m.id), m.total * (m.seconds + m.gap) - m.gap))
$f$;

-- The one place match points are worked out: live score, final result and the student's breakdown all read it.
create function public.match_points(p_match uuid)
returns table(user_id uuid, "position" int, result text, ms int, secs int, base int, bonus int)
language sql stable security definer set search_path = '' as $f$
  with row as (
    select p.user_id, q.position, a.selected, a.correct, a.ms, s.secs, m.rules,
      s.opens + make_interval(secs => s.secs) <= now() or m.status = 'done' as over
    from public.matches m
    join public.match_players p on p.match_id = m.id
    join public.match_questions q on q.match_id = m.id
    cross join lateral public.match_slot(m, q) s
    left join public.match_answers a on a.match_id = m.id and a.user_id = p.user_id and a.position = q.position
    where m.id = p_match and m.rules is not null
  ), judged as (
    select *, case when selected is null then 'timeout' when selected < 0 then 'skipped' when correct then 'correct' else 'wrong' end as result
    from row where over
  )
  select user_id, position, result,
    case when result in ('correct','wrong') then least(ms, secs * 1000) else secs * 1000 end, secs,
    case result when 'correct' then (rules->>'correct')::int when 'wrong' then (rules->>'wrong')::int else (rules->>'skip')::int end,
    case when result <> 'correct' then 0 when ms::bigint * 3 < secs * 1000 then (rules->'bonus'->>0)::int
      when ms::bigint * 3 < secs * 2000 then (rules->'bonus'->>1)::int else (rules->'bonus'->>2)::int end
  from judged
$f$;
revoke execute on function public.match_slot(public.matches, public.match_questions), public.match_ends(public.matches), public.match_points(uuid) from public, anon, authenticated;
revoke execute on function public.estimate_seconds(text, text, jsonb, text), public.fill_solve_time() from public, anon, authenticated;

create or replace function public.start_match(p_match uuid) returns void language plpgsql security definer set search_path = '' as $f$
declare m public.matches; n int;
begin
  select * into m from public.matches where id = p_match for update;
  if m.status <> 'waiting' then return; end if;
  -- The question, its version, its timer and its place are fixed here; later edits do not reach this match.
  insert into public.match_questions(match_id, position, question_id, version_id, seconds, opens_after)
  select m.id, position, id, vid, secs, coalesce(sum(secs + m.gap) over (order by position rows between unbounded preceding and 1 preceding), 0)
  from (
    select row_number() over () as position, x.id, x.vid,
      case when m.format in ('standard','accuracy','mixed') then least(180, v.suggested_time_limit_seconds) else m.seconds end as secs
    from (select * from public.match_pool(m.level, m.scope_kind, m.scope_id) order by random() limit m.total) x
    join public.question_versions v on v.id = x.vid
  ) y;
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
  update public.matches set status = 'live', total = n, starts_at = now() + interval '5 seconds',
    rules = case when m.mode = 'ranked' or m.format = 'standard' then '{"version":2,"correct":100,"wrong":-25,"skip":-5,"bonus":[10,5,0]}'::jsonb end
  where id = m.id;
end $f$;

create or replace function public.answer_match(p_match uuid, p_position int, p_selected int) returns void language plpgsql security definer set search_path = '' as $f$
declare uid uuid := auth.uid(); m public.matches; q public.match_questions; opens timestamptz; secs int; closes timestamptz; v public.question_versions; waiting int;
begin
  select * into m from public.matches where id = p_match for update;
  if not found or m.status <> 'live' or not exists (select 1 from public.match_players where match_id = p_match and user_id = uid and not forfeited) then
    raise exception 'This match is not running'; end if;
  select * into q from public.match_questions where match_id = p_match and position = p_position;
  if not found then raise exception 'Time is over for this question'; end if;
  select s.opens, s.secs into opens, secs from public.match_slot(m, q) s;
  closes := opens + make_interval(secs => secs);
  -- The server clock at the moment the answer arrives decides. No answer counts after the deadline.
  if clock_timestamp() < opens or clock_timestamp() >= closes then raise exception 'Time is over for this question'; end if;
  if m.format = 'survival' and exists (select 1 from public.match_questions x where x.match_id = p_match and x.position < p_position
      and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = uid and a.position = x.position and a.correct)) then
    raise exception 'You are out of this match'; end if;
  select * into v from public.question_versions where id = q.version_id;
  -- -1 means "skip", only in matches that score it.
  if p_selected is null or p_selected < (case when m.rules is null then 0 else -1 end) or p_selected >= jsonb_array_length(v.options) then
    raise exception 'Invalid option'; end if;
  insert into public.match_answers(match_id, user_id, position, selected, correct, ms)
  values (p_match, uid, p_position, p_selected, p_selected = v.correct, greatest(0, extract(epoch from clock_timestamp() - opens) * 1000)::int)
  on conflict do nothing;
  update public.match_players set last_seen = now() where match_id = p_match and user_id = uid;
  -- When everyone still playing has answered, move on without waiting out the clock.
  select count(*) into waiting from public.match_players p where p.match_id = p_match and not p.forfeited
    and not (m.format = 'survival' and exists (select 1 from public.match_questions x where x.match_id = p_match and x.position < p_position
      and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.position = x.position and a.correct)))
    and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.position = p_position);
  if waiting = 0 and clock_timestamp() < closes then update public.matches set starts_at = starts_at - (closes - clock_timestamp()) where id = p_match; end if;
end $f$;

create or replace function public.match_state(p_match uuid) returns jsonb language plpgsql security definer set search_path = '' as $f$
declare uid uuid := auth.uid(); m public.matches; q public.match_questions; opens timestamptz; secs int; pos int := 0; closed int := 0; out_at int;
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

  if m.status = 'live' and now() >= public.match_ends(m) then
    perform public.finalize_match(p_match);
    select * into m from public.matches where id = p_match;
  end if;
  if m.status = 'live' and now() >= m.starts_at then
    select x.* into q from public.match_questions x where x.match_id = p_match and (public.match_slot(m, x)).opens <= now() order by x.position desc limit 1;
    select s.opens, s.secs into opens, secs from public.match_slot(m, q) s;
    pos := q.position;
    closed := case when now() >= opens + make_interval(secs => secs) then pos else pos - 1 end;
  elsif m.status = 'done' then
    closed := m.total; pos := m.total;
  end if;

  -- In survival the first miss ends a player's run.
  if m.format = 'survival' and m.status = 'live' then
    select min(x.position) into out_at from public.match_questions x where x.match_id = p_match and x.position <= closed
      and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = uid and a.position = x.position and a.correct);
    if not exists (select 1 from public.match_players p where p.match_id = p_match and not p.forfeited and not exists (
        select 1 from public.match_questions x where x.match_id = p_match and x.position <= closed
          and not exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.position = x.position and a.correct))) then
      perform public.finalize_match(p_match);
      select * into m from public.matches where id = p_match;
    end if;
  end if;

  return jsonb_build_object(
    'id', m.id, 'status', m.status, 'mode', m.mode, 'format', m.format, 'scope_name', m.scope_name, 'size', m.size,
    'seconds', coalesce(secs, m.seconds), 'closes_at', opens + make_interval(secs => secs),
    'gap', m.gap, 'total', m.total, 'server_now', now(), 'starts_at', m.starts_at, 'rules', m.rules,
    'position', pos, 'eliminated', out_at is not null,
    'question', case when m.status = 'live' and pos > 0 then (
      select jsonb_build_object('stem', v.stem, 'stimulus', v.stimulus, 'statements', v.statements, 'options', v.options,
        'selected', (select selected from public.match_answers a where a.match_id = p_match and a.user_id = uid and a.position = pos),
        -- The key is sent only once the time for this question is over, for every player alike.
        'correct', case when closed >= pos then v.correct end)
      from public.match_questions x join public.question_versions v on v.id = x.version_id where x.match_id = p_match and x.position = pos) end,
    'review', case when m.status = 'done' then (
      select jsonb_agg(jsonb_build_object('stem', v.stem, 'options', v.options, 'correct', v.correct, 'explanation', v.explanation,
        'selected', (select selected from public.match_answers a where a.match_id = p_match and a.user_id = uid and a.position = x.position),
        'points', (select jsonb_build_object('result', s.result, 'ms', s.ms, 'seconds', s.secs, 'base', s.base, 'bonus', s.bonus)
          from public.match_points(p_match) s where s.user_id = uid and s.position = x.position)) order by x.position)
      from public.match_questions x join public.question_versions v on v.id = x.version_id where x.match_id = p_match) end,
    'players', (select jsonb_agg(jsonb_build_object(
        'me', p.user_id = uid,
        'name', case when p.user_id = uid or pr.leaderboard then pr.display_name else 'Player' end,
        'avatar', case when p.user_id = uid or (pr.leaderboard and pr.show_avatar) then pr.avatar end, 'pid', p.user_id,
        'team', p.team, 'forfeited', p.forfeited, 'outcome', p.outcome, 'placement', p.placement, 'delta', p.delta,
        'score', case when m.status = 'done' then p.score
          when m.rules is not null then coalesce((select sum(s.base + s.bonus) from public.match_points(p_match) s where s.user_id = p.user_id and s.position <= closed), 0)
          else (select count(*) * 100 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.correct and a.position <= closed) end,
        'connected', p.last_seen > now() - interval '8 seconds',
        'answered', exists (select 1 from public.match_answers a where a.match_id = p_match and a.user_id = p.user_id and a.position = pos))
        order by p.placement nulls last, p.team, p.joined_at)
      from public.match_players p join public.profiles pr on pr.id = p.user_id where p.match_id = p_match));
end $f$;

-- Small changes to existing functions; each must find the text it replaces.
create function pg_temp.patch(fn regprocedure, old text, new text) returns void language plpgsql as $f$
declare d text := pg_get_functiondef(fn);
begin
  if position(old in d) = 0 then raise exception 'patch text not found in %: %', fn, old; end if;
  execute replace(d, old, new);
end $f$;

-- Final score, then the tie-breakers: more correct answers, then less total response time, then a draw.
select pg_temp.patch('public.finalize_match(uuid)', 'score = coalesce((select sum(case',
  'ms = (select sum(s.ms) from public.match_points(m.id) s where s.user_id = mp.user_id),
    score = case when m.rules is not null then coalesce((select sum(s.base + s.bonus) from public.match_points(m.id) s where s.user_id = mp.user_id), 0) else coalesce((select sum(case');
select pg_temp.patch('public.finalize_match(uuid)', 'where a.match_id = m.id and a.user_id = mp.user_id), 0),',
  'where a.match_id = m.id and a.user_id = mp.user_id), 0) end,');
select pg_temp.patch('public.finalize_match(uuid)', 'bool_and(forfeited) as gone from',
  'bool_and(forfeited) as gone,
      case when m.rules is not null then sum(correct) filter (where not forfeited) end as rights,
      case when m.rules is not null then sum(ms) filter (where not forfeited) end as took from');
select pg_temp.patch('public.finalize_match(uuid)', 'order by gone, points desc nulls last)',
  'order by gone, points desc nulls last, rights desc nulls last, took nulls last)');
-- A skip is not an answer.
select pg_temp.patch('public.finalize_match(uuid)', 'from public.match_answers a where a.match_id = m.id and a.user_id = mp.user_id) * 2 >=',
  'from public.match_answers a where a.match_id = m.id and a.user_id = mp.user_id and a.selected >= 0) * 2 >=');
select pg_temp.patch('public.join_match(text,text,text,uuid,uuid)', 'and m.starts_at + make_interval(secs => m.total * (m.seconds + m.gap)) > now()',
  'and public.match_ends(m) > now()');
select pg_temp.patch('public.tick_matches()', 'm.starts_at + make_interval(secs => m.total * (m.seconds + m.gap)) <= now()',
  'public.match_ends(m) <= now()');
select pg_temp.patch('public.my_analytics()', 'join public.matches m on m.id = ma.match_id and m.status = ''done''',
  'join public.matches m on m.id = ma.match_id and m.status = ''done'' and ma.selected >= 0');

-- Importing and editing keep the admin's solve time.
select pg_temp.patch('public.parse_question(jsonb)', 'return p || jsonb_build_object(''board''',
  'if coalesce(q->>''suggested_time_limit_seconds'','''') <> '''' and (q->>''suggested_time_limit_seconds'' !~ ''^\d{2,3}$'' or (q->>''suggested_time_limit_seconds'')::int not between 10 and 600) then
    raise exception ''"suggested_time_limit_seconds" must be a whole number from 10 to 600''; end if;
  return p || jsonb_build_object(''seconds'', nullif(q->>''suggested_time_limit_seconds'',''''), ''board''');
select pg_temp.patch(f, 'created_by, steps)', 'created_by, steps, suggested_time_limit_seconds)')
from unnest(array['public.admin_import_questions(jsonb,boolean,boolean)', 'public.admin_update_question(uuid,jsonb)']::regprocedure[]) f;
select pg_temp.patch(f, 'auth.uid(), p->''steps'')', 'auth.uid(), p->''steps'', (p->>''seconds'')::int)')
from unnest(array['public.admin_import_questions(jsonb,boolean,boolean)', 'public.admin_update_question(uuid,jsonb)']::regprocedure[]) f;
