create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  category text not null check (category in ('public','national','ssc','hsc','subject','chapter')),
  cadence text not null default 'once' check (cadence in ('once','daily','weekly','monthly','seasonal')),
  format text not null check (format in ('single','knockout','league','swiss')),
  level text check (level in ('SSC','HSC')),
  topics uuid[] not null,
  questions int not null check (questions between 5 and 100),
  duration_min int not null check (duration_min between 1 and 180),
  negative numeric(5,2) not null default 0 check (negative between 0 and 1),
  rounds int not null default 1 check (rounds between 1 and 9),
  round_minutes int not null check (round_minutes between 5 and 43200),
  max_players int not null default 256 check (max_players between 2 and 512),
  reg_opens_at timestamptz not null default now(),
  reg_closes_at timestamptz not null,
  starts_at timestamptz not null,
  notes text not null default '' check (char_length(notes) <= 2000),
  reward_xp int not null default 200 check (reward_xp between 0 and 1000),
  repeat boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published','running','completed','verified','archived','cancelled')),
  cancel_reason text,
  created_at timestamptz not null default now(),
  check (reg_opens_at <= reg_closes_at and reg_closes_at <= starts_at),
  check (duration_min <= round_minutes),
  check (format <> 'single' or rounds = 1),
  check (format <> 'knockout' or max_players <= 512)
);
create table public.tournament_players (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  registered_at timestamptz not null default clock_timestamp(),
  disqualified text,
  eliminated_round int,
  points int not null default 0,
  marks numeric(8,2) not null default 0,
  seconds int not null default 0,
  played int not null default 0,
  placement int,
  primary key (tournament_id, user_id)
);
create index on public.tournament_players (user_id);
alter table public.exams add column tournament_id uuid references public.tournaments(id) on delete cascade, add column round int;
create table public.tournament_pairings (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round int not null,
  board int not null,
  a uuid not null references public.profiles(id) on delete cascade,
  b uuid references public.profiles(id) on delete set null,
  a_marks numeric(8,2),
  b_marks numeric(8,2),
  winner uuid references public.profiles(id) on delete set null,
  settled boolean not null default false,
  primary key (tournament_id, round, board)
);
create table public.tournament_disputes (
  id bigint generated always as identity primary key,
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  note text not null check (char_length(trim(note)) between 5 and 500),
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  reply text,
  at timestamptz not null default now()
);
alter table public.tournaments enable row level security;
alter table public.tournament_players enable row level security;
alter table public.tournament_pairings enable row level security;
alter table public.tournament_disputes enable row level security;
revoke all on public.tournaments, public.tournament_players, public.tournament_pairings, public.tournament_disputes from anon, authenticated;

-- Tournament papers are exams that only registered players can reach, so they stay out of the public lists.
alter policy read_exams on public.exams using ((status = 'published' and tournament_id is null) or (select public.is_admin()));

alter table public.xp_events drop constraint xp_events_kind_check;
alter table public.xp_events add constraint xp_events_kind_check check (kind in ('first','review','exam','test','target','streak','badge','quest','boss','match','tournament'));
insert into public.feature_flags(key, enabled) values ('tournaments', true) on conflict (key) do nothing;

create function public.tournament_pair(t_id uuid, p_round int) returns void language plpgsql security definer set search_path = '' as
$$
declare t public.tournaments; ids uuid[]; n int; i int; j int; board int := 0; arr uuid[]; used boolean[];
begin
  select * into t from public.tournaments where id = t_id;
  if t.format = 'single' then return; end if;
  if t.format = 'knockout' then
    select array_agg(user_id order by registered_at, user_id) into ids from public.tournament_players
    where tournament_id = t_id and disqualified is null and eliminated_round is null;
    n := coalesce(array_length(ids, 1), 0);
    if n % 2 = 1 then
      board := board + 1;
      insert into public.tournament_pairings(tournament_id, round, board, a) values (t_id, p_round, board, ids[1]);
      ids := ids[2:n]; n := n - 1;
    end if;
    for i in 1..n / 2 loop
      board := board + 1;
      insert into public.tournament_pairings(tournament_id, round, board, a, b) values (t_id, p_round, board, ids[i], ids[n + 1 - i]);
    end loop;
  elsif t.format = 'league' then
    -- Circle method: the first seat stays, the others turn by one each round. An empty seat is a bye.
    select array_agg(user_id order by registered_at, user_id) into ids from public.tournament_players where tournament_id = t_id;
    n := coalesce(array_length(ids, 1), 0);
    if n % 2 = 1 then ids := ids || array[null::uuid]; n := n + 1; end if;
    arr := array[ids[1]];
    for i in 0..n - 2 loop arr := arr || ids[2 + ((i + p_round - 1) % (n - 1))]; end loop;
    for i in 1..n / 2 loop
      if arr[i] is null and arr[n + 1 - i] is null then continue; end if;
      board := board + 1;
      insert into public.tournament_pairings(tournament_id, round, board, a, b)
      values (t_id, p_round, board, coalesce(arr[i], arr[n + 1 - i]), case when arr[i] is null then null else arr[n + 1 - i] end);
    end loop;
  else
    select array_agg(user_id order by points desc, marks desc, registered_at, user_id) into ids from public.tournament_players
    where tournament_id = t_id and disqualified is null;
    n := coalesce(array_length(ids, 1), 0);
    used := array_fill(false, array[greatest(n, 1)]);
    if n % 2 = 1 then
      -- The bye goes to the lowest player who has not had one.
      j := n;
      for i in reverse n..1 loop
        if not exists (select 1 from public.tournament_pairings where tournament_id = t_id and a = ids[i] and b is null) then j := i; exit; end if;
      end loop;
      used[j] := true; board := board + 1;
      insert into public.tournament_pairings(tournament_id, round, board, a) values (t_id, p_round, board, ids[j]);
    end if;
    for i in 1..n loop
      if used[i] then continue; end if;
      used[i] := true; j := null;
      for k in i + 1..n loop
        if used[k] then continue; end if;
        if j is null then j := k; end if;
        if not exists (select 1 from public.tournament_pairings x where x.tournament_id = t_id and ((x.a = ids[i] and x.b = ids[k]) or (x.a = ids[k] and x.b = ids[i]))) then j := k; exit; end if;
      end loop;
      if j is null then continue; end if;
      used[j] := true; board := board + 1;
      insert into public.tournament_pairings(tournament_id, round, board, a, b) values (t_id, p_round, board, ids[i], ids[j]);
    end loop;
  end if;
end $$;

-- What one player did on one round paper. Time is measured by the server's own timestamps.
create function public.tournament_score(p_exam uuid, p_user uuid, out marks numeric, out seconds int) returns record
language sql stable security definer set search_path = '' as
$$
  select greatest(0, round(count(*) filter (where sq.selected = v.correct) * e.total_marks / count(*)
      - count(*) filter (where sq.selected <> v.correct) * e.negative, 2)),
    coalesce(extract(epoch from max(sq.answered_at) - s.created_at), 0)::int
  from public.sessions s
  join public.exams e on e.id = s.exam_id
  join public.session_questions sq on sq.session_id = s.id
  join public.question_versions v on v.id = sq.version_id
  where s.exam_id = p_exam and s.user_id = p_user
  group by s.id, e.id
  having count(sq.selected) > 0
$$;

create function public.tournament_place(t_id uuid) returns void language sql security definer set search_path = '' as
$$
  update public.tournament_players set placement = null where tournament_id = t_id;
  with r as (
    select p.user_id, row_number() over (order by
      case when t.format = 'knockout' then coalesce(p.eliminated_round, 100) else 0 end desc,
      case when t.format in ('league','swiss') then p.points else 0 end desc,
      p.marks desc, p.seconds, p.registered_at, p.user_id)::int as place
    from public.tournament_players p join public.tournaments t on t.id = p.tournament_id
    where p.tournament_id = t_id and p.disqualified is null and p.played > 0
  )
  update public.tournament_players p set placement = r.place from r where p.tournament_id = t_id and p.user_id = r.user_id
$$;

create function public.tournament_settle(t_id uuid, p_round int) returns void language plpgsql security definer set search_path = '' as
$$
declare t public.tournaments; eid uuid; pr record; x record; y record; w uuid; ax boolean; bx boolean;
begin
  select * into t from public.tournaments where id = t_id;
  select id into eid from public.exams where tournament_id = t_id and round = p_round;

  update public.tournament_players p set marks = p.marks + s.marks, seconds = p.seconds + s.seconds, played = p.played + 1
  from (select p2.user_id, z.marks, z.seconds from public.tournament_players p2
        cross join lateral public.tournament_score(eid, p2.user_id) z
        where p2.tournament_id = t_id and p2.disqualified is null and p2.eliminated_round is null and z.marks is not null) s
  where p.tournament_id = t_id and p.user_id = s.user_id;

  for pr in select q.*, pa.disqualified as a_out, pb.disqualified as b_out from public.tournament_pairings q
    join public.tournament_players pa on pa.tournament_id = q.tournament_id and pa.user_id = q.a
    left join public.tournament_players pb on pb.tournament_id = q.tournament_id and pb.user_id = q.b
    where q.tournament_id = t_id and q.round = p_round and not q.settled
  loop
    select * into x from public.tournament_score(eid, pr.a);
    select * into y from public.tournament_score(eid, pr.b);
    ax := x.marks is not null and pr.a_out is null;
    bx := pr.b is not null and y.marks is not null and pr.b_out is null;
    w := case
      when pr.b is null then case when pr.a_out is null then pr.a end
      when ax and not bx then pr.a
      when bx and not ax then pr.b
      when not ax and not bx then case when t.format = 'knockout' then case when pr.a_out is null then pr.a when pr.b_out is null then pr.b end end
      when x.marks > y.marks then pr.a
      when y.marks > x.marks then pr.b
      when t.format <> 'knockout' then null
      when x.seconds <= y.seconds then pr.a
      else pr.b end;
    update public.tournament_pairings set a_marks = case when ax then x.marks end, b_marks = case when bx then y.marks end, winner = w, settled = true
    where tournament_id = t_id and round = p_round and board = pr.board;
    if t.format = 'knockout' then
      update public.tournament_players set eliminated_round = p_round
      where tournament_id = t_id and user_id in (pr.a, pr.b) and user_id is distinct from w and eliminated_round is null;
    else
      if w is not null then
        update public.tournament_players set points = points + 3 where tournament_id = t_id and user_id = w;
      elsif ax and bx then
        update public.tournament_players set points = points + 1 where tournament_id = t_id and user_id in (pr.a, pr.b);
      end if;
    end if;
  end loop;
  perform public.tournament_place(t_id);
end $$;

create function public.tournament_publish(t_id uuid) returns void language plpgsql security definer set search_path = '' as
$$
declare t public.tournaments; eid uuid; r int; n int; scope text;
begin
  select * into t from public.tournaments where id = t_id and status = 'draft' for update;
  if not found then raise exception 'Only a draft can be published'; end if;
  if t.starts_at <= now() then raise exception 'The start time has passed'; end if;
  for r in 1..t.rounds loop
    insert into public.exams(title, kind, level, duration_min, question_count, total_marks, negative, attempt_limit, opens_at, closes_at, release_at, tournament_id, round)
    values (left(t.title, 100) || case when t.rounds > 1 then ' · Round ' || r else '' end, 'custom', coalesce(t.level, 'SSC'), t.duration_min, t.questions, t.questions, t.negative, 1,
      t.starts_at + make_interval(mins => (r - 1) * t.round_minutes), t.starts_at + make_interval(mins => r * t.round_minutes),
      t.starts_at + make_interval(mins => r * t.round_minutes), t_id, r)
    returning id into eid;
    -- Each round prefers questions that earlier rounds did not use.
    insert into public.exam_questions(exam_id, position, question_id, version_id)
    select eid, row_number() over (order by z.used, z.r), z.id, z.vid from (
      select q.id, q.current_version_id as vid, random() as r,
        (select count(*) from public.exam_questions x join public.exams e on e.id = x.exam_id where e.tournament_id = t_id and x.question_id = q.id) as used
      from public.questions q where q.status = 'published' and q.topic_id = any(t.topics)
      order by used, r limit t.questions) z;
    get diagnostics n = row_count;
    if n < t.questions then raise exception 'Only % published questions match; each round asks for %', n, t.questions; end if;
  end loop;
  update public.tournaments set status = 'published' where id = t_id;
end $$;

-- Moves every tournament along: start, settle finished rounds, pair the next one.
create function public.tick_tournaments() returns void language plpgsql security definer set search_path = '' as
$$
declare t public.tournaments; r int; n int; last int; nid uuid; step interval;
begin
  if not pg_try_advisory_xact_lock(hashtext('tournaments')) then return; end if;
  for t in select * from public.tournaments where status = 'published' and starts_at <= now() loop
    select count(*) into n from public.tournament_players where tournament_id = t.id and disqualified is null;
    if n < 2 then
      update public.tournaments set status = 'cancelled', cancel_reason = 'Fewer than 2 players registered' where id = t.id;
    else
      update public.tournaments set status = 'running' where id = t.id;
      perform public.tournament_pair(t.id, 1);
    end if;
    if t.repeat and t.cadence <> 'once' then
      step := case t.cadence when 'daily' then interval '1 day' when 'weekly' then interval '7 days' when 'monthly' then interval '1 month' else interval '3 months' end;
      while t.starts_at + step <= now() loop t.starts_at := t.starts_at + step; t.reg_closes_at := t.reg_closes_at + step; end loop;
      begin
        insert into public.tournaments(title, category, cadence, format, level, topics, questions, duration_min, negative, rounds, round_minutes, max_players, reg_opens_at, reg_closes_at, starts_at, notes, reward_xp, repeat)
        values (t.title, t.category, t.cadence, t.format, t.level, t.topics, t.questions, t.duration_min, t.negative, t.rounds, t.round_minutes, t.max_players,
          now(), t.reg_closes_at + step, t.starts_at + step, t.notes, t.reward_xp, true) returning id into nid;
        perform public.tournament_publish(nid);
      exception when others then
        raise warning 'repeat of tournament % failed: %', t.id, sqlerrm;
      end;
    end if;
  end loop;

  for t in select * from public.tournaments where status = 'running' loop
    loop
      -- The earliest round that still has to be scored.
      select min(e.round) into r from public.exams e where e.tournament_id = t.id and e.closes_at <= now() and e.status = 'published';
      exit when r is null;
      perform public.tournament_settle(t.id, r);
      update public.exams set status = 'archived' where tournament_id = t.id and round = r;
      select count(*) into n from public.tournament_players where tournament_id = t.id and disqualified is null and eliminated_round is null;
      last := case when t.format = 'league' then least(t.rounds, (select count(*) + count(*) % 2 - 1 from public.tournament_players where tournament_id = t.id)::int) else t.rounds end;
      if r >= last or n < 2 then
        update public.tournaments set status = 'completed' where id = t.id;
        update public.exams set status = 'archived' where tournament_id = t.id;
        exit;
      end if;
      perform public.tournament_pair(t.id, r + 1);
    end loop;
  end loop;
end $$;

create function public.tournament_row(t public.tournaments) returns jsonb language sql stable security definer set search_path = '' as
$$
  select to_jsonb(t) - 'topics' || jsonb_build_object(
    'players', (select count(*) from public.tournament_players where tournament_id = t.id),
    'registered', exists (select 1 from public.tournament_players where tournament_id = t.id and user_id = auth.uid()),
    'placement', (select placement from public.tournament_players where tournament_id = t.id and user_id = auth.uid()))
$$;

create function public.tournaments_list() returns jsonb language plpgsql security definer set search_path = '' as
$$
declare me public.profiles;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  perform public.tick_tournaments();
  select * into me from public.profiles where id = auth.uid();
  return jsonb_build_object('server_now', now(), 'items', (select coalesce(jsonb_agg(public.tournament_row(t) order by t.starts_at desc), '[]') from (
    select * from public.tournaments x where x.status <> 'draft'
      and (x.level is null or me.level is null or x.level = me.level or me.role <> 'student'
        or exists (select 1 from public.tournament_players p where p.tournament_id = x.id and p.user_id = me.id))
    order by x.starts_at desc limit 80) t));
end $$;

create function public.tournament_view(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as
$$
declare t public.tournaments; uid uuid := auth.uid(); staff boolean;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform public.tick_tournaments();
  staff := public.can('exams');
  select * into t from public.tournaments where id = p_id and (status <> 'draft' or staff);
  if not found then raise exception 'Tournament not found'; end if;
  return public.tournament_row(t) || jsonb_build_object(
    'server_now', now(),
    'standings', (select coalesce(jsonb_agg(jsonb_build_object('me', p.user_id = uid, 'user_id', case when staff then p.user_id end,
        'name', f.display_name, 'avatar', f.avatar, 'points', p.points, 'marks', p.marks, 'seconds', p.seconds, 'played', p.played,
        'eliminated_round', p.eliminated_round, 'placement', p.placement, 'disqualified', p.disqualified is not null)
        order by p.disqualified is not null, p.placement nulls last, p.registered_at), '[]')
      from public.tournament_players p join public.profiles f on f.id = p.user_id where p.tournament_id = p_id),
    'schedule', (select coalesce(jsonb_agg(jsonb_build_object('round', e.round, 'opens_at', e.opens_at, 'closes_at', e.closes_at,
        'exam_id', e.id, 'done', e.status = 'archived',
        'can_play', t.status = 'running' and e.status = 'published' and now() >= e.opens_at and now() < e.closes_at
          and exists (select 1 from public.tournament_players p where p.tournament_id = p_id and p.user_id = uid and p.disqualified is null and p.eliminated_round is null),
        'session', (select s.id from public.sessions s where s.exam_id = e.id and s.user_id = uid limit 1)) order by e.round), '[]')
      from public.exams e where e.tournament_id = p_id),
    'pairings', (select coalesce(jsonb_agg(jsonb_build_object('round', q.round, 'board', q.board, 'a', fa.display_name, 'b', fb.display_name,
        'mine', uid in (q.a, q.b), 'a_marks', q.a_marks, 'b_marks', q.b_marks, 'bye', q.b is null,
        'winner', case when q.winner = q.a then 'a' when q.winner = q.b then 'b' end, 'settled', q.settled) order by q.round, q.board), '[]')
      from public.tournament_pairings q join public.profiles fa on fa.id = q.a left join public.profiles fb on fb.id = q.b where q.tournament_id = p_id),
    'disputes', (select coalesce(jsonb_agg(jsonb_build_object('note', d.note, 'status', d.status, 'reply', d.reply, 'at', d.at) order by d.at desc), '[]')
      from public.tournament_disputes d where d.tournament_id = p_id and d.user_id = uid));
end $$;

create function public.register_tournament(p_id uuid, p_join boolean default true) returns void language plpgsql security definer set search_path = '' as
$$
declare t public.tournaments; me public.profiles;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.suspended_at is not null then raise exception 'This account is suspended'; end if;
  select * into t from public.tournaments where id = p_id for update;
  if not found or t.status <> 'published' or now() < t.reg_opens_at or now() >= t.reg_closes_at then raise exception 'Registration is not open'; end if;
  if not p_join then
    delete from public.tournament_players where tournament_id = p_id and user_id = me.id;
    return;
  end if;
  if not (select enabled from public.feature_flags where key = 'tournaments') then raise exception 'Tournament registration is switched off for now'; end if;
  if me.role <> 'student' then raise exception 'Staff accounts cannot compete'; end if;
  if t.level is not null and me.level is distinct from t.level then raise exception 'This tournament is for % students', t.level; end if;
  if (select count(*) from public.tournament_players where tournament_id = p_id) >= t.max_players then raise exception 'This tournament is full'; end if;
  insert into public.tournament_players(tournament_id, user_id) values (p_id, me.id) on conflict do nothing;
end $$;

create function public.report_tournament(p_id uuid, p_note text) returns void language plpgsql security definer set search_path = '' as
$$
begin
  if not exists (select 1 from public.tournament_players where tournament_id = p_id and user_id = auth.uid()) then raise exception 'Only players can report a problem'; end if;
  if (select count(*) from public.tournament_disputes where tournament_id = p_id and user_id = auth.uid()) >= 3 then raise exception 'You have already sent 3 reports for this tournament'; end if;
  insert into public.tournament_disputes(tournament_id, user_id, note) values (p_id, auth.uid(), trim(p_note));
end $$;

create function public.admin_save_tournament(p jsonb, p_publish boolean default false) returns uuid language plpgsql security definer set search_path = '' as
$$
declare nid uuid; v_topics uuid[];
begin
  if not public.can('exams') then raise exception 'Not allowed'; end if;
  select array_agg(x::uuid) into v_topics from jsonb_array_elements_text(coalesce(p->'topics', '[]')) x;
  if v_topics is null then raise exception 'Choose at least one topic'; end if;
  insert into public.tournaments(title, category, cadence, format, level, topics, questions, duration_min, negative, rounds, round_minutes, max_players, reg_closes_at, starts_at, notes, reward_xp, repeat)
  values (trim(p->>'title'), p->>'category', p->>'cadence', p->>'format', nullif(p->>'level', ''), v_topics, (p->>'questions')::int, (p->>'duration_min')::int,
    coalesce((p->>'negative')::numeric, 0), (p->>'rounds')::int, (p->>'round_minutes')::int, coalesce((p->>'max_players')::int, 256),
    (p->>'reg_closes_at')::timestamptz, (p->>'starts_at')::timestamptz, coalesce(p->>'notes', ''), coalesce((p->>'reward_xp')::int, 200), coalesce((p->>'repeat')::boolean, false))
  returning id into nid;
  if p_publish then perform public.tournament_publish(nid); end if;
  return nid;
end $$;

create function public.admin_tournament(p_id uuid, p_action text, p_user uuid default null, p_text text default null) returns void language plpgsql security definer set search_path = '' as
$$
declare t public.tournaments;
begin
  if not public.can('exams') then raise exception 'Not allowed'; end if;
  perform public.tick_tournaments();
  select * into t from public.tournaments where id = p_id for update;
  if not found then raise exception 'Tournament not found'; end if;
  if p_action = 'publish' then perform public.tournament_publish(p_id);
  elsif p_action = 'cancel' and t.status in ('draft','published','running') then
    update public.tournaments set status = 'cancelled', cancel_reason = coalesce(nullif(trim(p_text), ''), 'Cancelled by the organisers'), repeat = false where id = p_id;
    update public.exams set status = 'archived' where tournament_id = p_id;
  elsif p_action = 'stop_repeat' then update public.tournaments set repeat = false where id = p_id;
  elsif p_action = 'disqualify' and t.status in ('published','running','completed') then
    if coalesce(trim(p_text), '') = '' then raise exception 'Give a reason'; end if;
    update public.tournament_players set disqualified = trim(p_text) where tournament_id = p_id and user_id = p_user;
    perform public.tournament_place(p_id);
  elsif p_action = 'verify' and t.status = 'completed' then
    update public.tournaments set status = 'verified' where id = p_id;
    insert into public.xp_events(user_id, kind, ref, amount, day)
    select p.user_id, 'tournament', p_id::text,
      greatest(10, case p.placement when 1 then t.reward_xp when 2 then t.reward_xp / 2 when 3 then t.reward_xp / 4 else 0 end), (now() at time zone 'Asia/Dhaka')::date
    from public.tournament_players p where p.tournament_id = p_id and p.disqualified is null and p.played > 0
    on conflict do nothing;
  elsif p_action = 'archive' and t.status in ('verified','cancelled') then update public.tournaments set status = 'archived' where id = p_id;
  else raise exception 'That is not possible in this state';
  end if;
  insert into public.audit_log(actor, action, target, target_id, detail)
  values (auth.uid(), p_action, 'tournaments', p_id::text, jsonb_build_object('name', t.title));
end $$;

create function public.admin_tournaments() returns jsonb language plpgsql security definer set search_path = '' as
$$
begin
  if not public.can('exams') then raise exception 'Not allowed'; end if;
  perform public.tick_tournaments();
  return jsonb_build_object(
    'items', (select coalesce(jsonb_agg(public.tournament_row(t) order by t.created_at desc), '[]') from (select * from public.tournaments order by created_at desc limit 100) t),
    'disputes', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'tournament_id', d.tournament_id, 'title', t.title, 'name', f.display_name, 'note', d.note, 'at', d.at) order by d.at), '[]')
      from public.tournament_disputes d join public.tournaments t on t.id = d.tournament_id join public.profiles f on f.id = d.user_id where d.status = 'open'));
end $$;

create function public.admin_close_dispute(p_id bigint, p_status text, p_reply text) returns void language plpgsql security definer set search_path = '' as
$$
begin
  if not public.can('exams') then raise exception 'Not allowed'; end if;
  if p_status not in ('resolved','dismissed') then raise exception 'Invalid status'; end if;
  update public.tournament_disputes set status = p_status, reply = nullif(trim(p_reply), '') where id = p_id;
end $$;

do $do$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.start_exam(uuid)'::regprocedure);
  fixed := replace(def, $q$if e.opens_at > now() then$q$, $q$if e.tournament_id is not null and not exists (
      select 1 from public.tournament_players p join public.tournaments t on t.id = p.tournament_id
      where p.tournament_id = e.tournament_id and p.user_id = auth.uid() and p.disqualified is null and p.eliminated_round is null and t.status = 'running')
    then raise exception 'This paper is only for players still in the tournament'; end if;
  if e.opens_at > now() then$q$);
  if fixed = def then raise exception 'start_exam changed'; end if;
  execute fixed;

  def := pg_get_functiondef('public.my_notifications()'::regprocedure);
  fixed := replace(def, $q$from public.exams e where e.status = 'published' and$q$, $q$from public.exams e where e.status = 'published' and e.tournament_id is null and$q$);
  fixed := replace(fixed, $q$select 'announce', 'ann:' || an.id$q$, $q$select 'tournament', 'tournament:' || t.id, 'Registration open: ' || t.title, 'Starts ' || to_char(t.starts_at at time zone 'Asia/Dhaka', 'DD Mon, HH12:MI AM'), '/tournaments/view?id=' || t.id
    from public.tournaments t where t.status = 'published' and now() between t.reg_opens_at and t.reg_closes_at and p.role = 'student' and (t.level is null or t.level = p.level)
    union all
    select 'schedule', 'round:' || e.id, case when e.opens_at <= now() then 'Play now: ' else 'Coming up: ' end || e.title,
      'Closes ' || to_char(e.closes_at at time zone 'Asia/Dhaka', 'DD Mon, HH12:MI AM'), '/tournaments/view?id=' || t.id
    from public.exams e join public.tournaments t on t.id = e.tournament_id join public.tournament_players tp on tp.tournament_id = t.id and tp.user_id = uid
    where e.status = 'published' and t.status in ('published','running') and tp.disqualified is null and tp.eliminated_round is null
      and e.opens_at <= now() + interval '1 day' and e.closes_at > now()
    union all
    select 'tournament', 'verified:' || t.id, 'Final result: ' || t.title, coalesce('You finished in place ' || tp.placement, ''), '/tournaments/view?id=' || t.id
    from public.tournaments t join public.tournament_players tp on tp.tournament_id = t.id and tp.user_id = uid where t.status = 'verified' and t.starts_at > now() - interval '60 days'
    union all
    select 'announce', 'ann:' || an.id$q$);
  if position('tournament:' in fixed) = 0 or position('e.tournament_id is null' in fixed) = 0 then raise exception 'my_notifications changed'; end if;
  execute fixed;
end $do$;

revoke execute on function public.tournament_pair(uuid,int), public.tournament_score(uuid,uuid), public.tournament_place(uuid), public.tournament_settle(uuid,int), public.tournament_publish(uuid),
  public.tick_tournaments(), public.tournament_row(public.tournaments), public.tournaments_list(), public.tournament_view(uuid), public.register_tournament(uuid,boolean), public.report_tournament(uuid,text),
  public.admin_save_tournament(jsonb,boolean), public.admin_tournament(uuid,text,uuid,text), public.admin_tournaments(), public.admin_close_dispute(bigint,text,text) from public, anon, authenticated;
grant execute on function public.tournaments_list(), public.tournament_view(uuid), public.register_tournament(uuid,boolean), public.report_tournament(uuid,text),
  public.admin_save_tournament(jsonb,boolean), public.admin_tournament(uuid,text,uuid,text), public.admin_tournaments(), public.admin_close_dispute(bigint,text,text) to authenticated;

select cron.schedule('tick-tournaments', '* * * * *', 'select public.tick_tournaments()');
