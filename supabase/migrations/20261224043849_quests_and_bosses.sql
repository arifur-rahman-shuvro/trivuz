create table public.quest_templates (
  key text primary key,
  period text not null check (period in ('daily','weekly','monthly','season')),
  kind text not null check (kind in ('answered','correct','accuracy','speed','review','subject','chapter','topic','boss','badges','days')),
  name text not null check (char_length(trim(name)) between 1 and 80),
  tier text not null check (tier in ('easy','medium','hard')),
  target int not null check (target between 1 and 100000),
  param int not null default 0,
  xp int not null check (xp between 0 and 100000),
  active boolean not null default true,
  position int not null default 0
);
insert into public.quest_templates(key, period, kind, name, tier, target, param, xp, position) values
  ('d_answer','daily','answered','Warm up: answer questions','easy',10,0,20,1),
  ('d_correct','daily','correct','Get answers right','medium',10,0,30,2),
  ('d_speed','daily','speed','Quick and right (under 30 seconds)','medium',5,30,30,3),
  ('d_accuracy','daily','accuracy','Stay at 80% accuracy','hard',15,80,50,4),
  ('d_review','daily','review','Revise questions you have seen','easy',5,0,20,5),
  ('d_topic','daily','topic','Strengthen a weak topic','medium',5,0,30,6),
  ('w_answer','weekly','answered','Answer questions this week','easy',100,0,100,1),
  ('w_days','weekly','days','Study on different days','medium',5,0,150,2),
  ('w_chapter','weekly','chapter','Work through a weak chapter','medium',25,0,150,3),
  ('w_accuracy','weekly','accuracy','Accuracy week (75%)','hard',80,75,200,4),
  ('w_boss','weekly','boss','Defeat bosses','hard',2,0,200,5),
  ('w_review','weekly','review','Revision week','medium',30,0,120,6),
  ('m_correct','monthly','correct','Right answers this month','medium',300,0,500,1),
  ('m_subject','monthly','subject','Push a weak subject','medium',120,0,400,2),
  ('m_badges','monthly','badges','Unlock new badges','hard',5,0,400,3),
  ('m_boss','monthly','boss','Boss hunter','hard',6,0,500,4),
  ('s_answer','season','answered','Season marathon','hard',1500,0,1500,1),
  ('s_days','season','days','Season regular','hard',60,0,1500,2);

create table public.user_quests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null references public.quest_templates(key) on delete cascade,
  starts date not null,
  ends date not null,
  target int not null,
  scope_id uuid,
  scope_name text,
  progress int not null default 0,
  completed_at timestamptz,
  xp int not null default 0,
  primary key (user_id, key, starts)
);

create table public.boss_templates (
  key text primary key,
  name text not null check (char_length(trim(name)) between 1 and 60),
  icon text not null,
  about text not null,
  scope text not null check (scope in ('chapter','subject','mine')),
  questions int not null check (questions between 5 and 100),
  pass int not null check (pass between 1 and 100),
  lives int check (lives between 1 and 10),
  seconds int check (seconds between 5 and 600),
  xp int not null check (xp between 0 and 100000),
  active boolean not null default true,
  position int not null default 0
);
insert into public.boss_templates(key, name, icon, about, scope, questions, pass, lives, seconds, xp, position) values
  ('chapter','Chapter boss','🐉','One chapter, three stages from easy to hard.','chapter',12,70,null,null,100,1),
  ('subject','Subject boss','🦖','A whole subject.','subject',20,70,null,null,200,2),
  ('weekly','Weekly boss','📆','A new set every week from your subjects.','mine',15,70,null,null,150,3),
  ('grand','Grand challenge','👑','Thirty questions from everything you study.','mine',30,80,null,null,400,4),
  ('survival','Survival','❤️','Keep going until your lives run out.','mine',50,40,3,null,200,5),
  ('time','Time attack','⏱️','Race the clock.','mine',20,70,null,15,150,6),
  ('accuracy','Accuracy trial','🎯','Almost no room for mistakes.','mine',10,90,null,null,150,7),
  ('mixed','Mixed battle','🌀','Random topics mixed together.','mine',15,70,null,null,120,8);

alter table public.sessions add column boss jsonb;
create table public.boss_results (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null,
  tier text not null,
  scope_name text,
  won boolean not null,
  correct int not null,
  answered int not null,
  need int not null,
  medal text check (medal in ('gold','silver','bronze')),
  xp int not null default 0,
  finished_at timestamptz not null
);
create index on public.boss_results (user_id, finished_at);

alter table public.xp_events drop constraint xp_events_kind_check;
alter table public.xp_events add constraint xp_events_kind_check check (kind in ('first','review','exam','test','target','streak','badge','quest','boss'));

alter table public.quest_templates enable row level security;
alter table public.user_quests enable row level security;
alter table public.boss_templates enable row level security;
alter table public.boss_results enable row level security;
revoke all on public.quest_templates, public.user_quests, public.boss_templates, public.boss_results from anon, authenticated;
grant select on public.quest_templates, public.boss_templates to authenticated;
grant update (name, target, param, xp, active) on public.quest_templates to authenticated;
grant update (name, questions, pass, lives, seconds, xp, active) on public.boss_templates to authenticated;
create policy read_quests on public.quest_templates for select to authenticated using (true);
create policy set_quests on public.quest_templates for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy read_bosses on public.boss_templates for select to authenticated using (true);
create policy set_bosses on public.boss_templates for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create trigger audit after update on public.quest_templates for each row execute function public.write_audit();
create trigger audit after update on public.boss_templates for each row execute function public.write_audit();

-- The subjects the signed-in student studies.
create function public.my_subject_ids() returns setof uuid language sql stable security definer set search_path = '' as
$$
  select s.id from public.subjects s join public.profiles p on p.id = auth.uid()
  where (p.level is null or s.level = p.level)
    and case when cardinality(coalesce(p.subject_ids, '{}')) > 0 then s.id = any(p.subject_ids)
             else p.group_name is null or s.group_name is null or s.group_name = p.group_name end
$$;

create function public.settle_boss(p_session uuid) returns void language plpgsql security definer set search_path = '' as
$$
declare s public.sessions; c int; n int; need int; pct numeric; wk text; reward int := 0; won boolean;
begin
  select * into s from public.sessions where id = p_session and boss is not null
    and (finished_at is not null or coalesce(deadline < now(), false));
  if not found or exists (select 1 from public.boss_results where session_id = p_session) then return; end if;
  -- Answers count only while lives remain.
  with a as (
    select sq.selected = v.correct as ok,
      coalesce(sum((sq.selected <> v.correct)::int) over (order by sq.answered_at, sq.position rows between unbounded preceding and 1 preceding), 0) as lost
    from public.session_questions sq join public.question_versions v on v.id = sq.version_id
    where sq.session_id = p_session and sq.selected is not null
  )
  select count(*) filter (where ok), count(*) into c, n from a
  where (s.boss->>'lives') is null or lost < (s.boss->>'lives')::int;
  need := (s.boss->>'need')::int;
  won := c >= need;
  pct := case when n > 0 then c::numeric / n else 0 end;
  if won then
    wk := date_trunc('week', now() at time zone 'Asia/Dhaka')::date::text;
    insert into public.xp_events(user_id, kind, ref, amount, day)
    select s.user_id, 'boss', (s.boss->>'key') || ':' || coalesce(s.boss->>'scope', 'all') || ':' || wk, (s.boss->>'xp')::int, (now() at time zone 'Asia/Dhaka')::date
    where (s.boss->>'xp')::int > 0
    on conflict (user_id, kind, ref) do nothing;
    if found then reward := (s.boss->>'xp')::int; end if;
  end if;
  insert into public.boss_results(session_id, user_id, key, tier, scope_name, won, correct, answered, need, medal, xp, finished_at)
  values (p_session, s.user_id, s.boss->>'key', s.boss->>'tier', s.boss->>'scope_name', won, c, n, need,
    case when not won then null when pct >= 0.9 then 'gold' when pct >= 0.75 then 'silver' else 'bronze' end,
    reward, coalesce(s.finished_at, s.deadline))
  on conflict do nothing;
end $$;

create function public.start_boss(p_key text, p_scope uuid, p_tier text) returns uuid language plpgsql security definer set search_path = '' as
$$
declare uid uuid := auth.uid(); b public.boss_templates; sid uuid; n int; scope_label text; pass int; extra int; wk text;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into b from public.boss_templates where key = p_key and active;
  if not found then raise exception 'This battle is not available'; end if;
  if p_tier not in ('normal','hard','legend') then raise exception 'Invalid difficulty'; end if;
  if (select count(*) from public.sessions where user_id = uid and created_at > now() - interval '1 hour') >= 60 then raise exception 'Too many tests in one hour'; end if;
  if b.scope = 'chapter' then select name into scope_label from public.chapters where id = p_scope;
  elsif b.scope = 'subject' then select level || ' ' || name into scope_label from public.subjects where id = p_scope;
  end if;
  if b.scope <> 'mine' and scope_label is null then raise exception 'Choose what to battle'; end if;
  wk := date_trunc('week', now() at time zone 'Asia/Dhaka')::date::text;

  insert into public.sessions(user_id, mode) values (uid, 'tutor') returning id into sid;
  with pool as (
    select q.id, q.current_version_id as vid, q.group_id,
      case v.difficulty when 'easy' then 1 when 'medium' then 2 else 3 end as d
    from public.questions q
    join public.question_versions v on v.id = q.current_version_id
    join public.topics t on t.id = q.topic_id
    join public.chapters c on c.id = t.chapter_id
    where q.status = 'published' and case b.scope
      when 'chapter' then c.id = p_scope
      when 'subject' then c.subject_id = p_scope
      else c.subject_id in (select public.my_subject_ids()) end
  ), picked as (
    select * from pool
    order by case when b.key = 'weekly' then md5(wk || id::text) else md5(random()::text) end
    limit b.questions
  )
  insert into public.session_questions(session_id, position, question_id, version_id)
  select sid, row_number() over (order by d, group_id nulls last, md5(sid::text || id::text)), id, vid from picked;
  get diagnostics n = row_count;
  if n < 5 then raise exception 'Not enough questions for this battle yet'; end if;

  extra := case p_tier when 'normal' then 0 when 'hard' then 10 else 20 end;
  -- Survival counts how many you get right, so its target grows with the tier while lives shrink.
  pass := least(b.pass + extra, 100);
  update public.sessions set
    deadline = case when b.seconds is not null then now() + make_interval(secs => ceil(n * b.seconds * case p_tier when 'normal' then 1.0 when 'hard' then 0.8 else 0.6 end)) end,
    boss = jsonb_build_object('key', b.key, 'name', b.name, 'icon', b.icon, 'tier', p_tier, 'scope', p_scope, 'scope_name', scope_label,
      'need', ceil(n * pass / 100.0)::int,
      'lives', case when b.lives is not null then greatest(b.lives - case p_tier when 'normal' then 0 when 'hard' then 1 else 2 end, 1) end,
      'xp', b.xp * case p_tier when 'normal' then 2 when 'hard' then 3 else 4 end / 2)
  where id = sid;
  return sid;
end $$;

create function public.boss_state(p_session uuid) returns jsonb language plpgsql security definer set search_path = '' as
$$
declare rules jsonb;
begin
  select boss into rules from public.sessions where id = p_session and user_id = auth.uid();
  if rules is null then return null; end if;
  perform public.settle_boss(p_session);
  return jsonb_build_object('rules', rules, 'result', (select to_jsonb(r) - 'user_id' from public.boss_results r where session_id = p_session));
end $$;

create function public.my_bosses() returns jsonb language plpgsql security definer set search_path = '' as
$$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform public.settle_boss(s.id) from public.sessions s
  where s.user_id = uid and s.boss is not null and not exists (select 1 from public.boss_results r where r.session_id = s.id);
  return jsonb_build_object(
    'results', (select coalesce(jsonb_agg(to_jsonb(r) - 'user_id' order by r.finished_at desc), '[]') from (select * from public.boss_results where user_id = uid order by finished_at desc limit 30) r),
    'medals', (select coalesce(jsonb_object_agg(key, best), '{}') from (
      select key, case min(case medal when 'gold' then 1 when 'silver' then 2 else 3 end) when 1 then 'gold' when 2 then 'silver' else 'bronze' end as best
      from public.boss_results where user_id = uid and won group by key) m));
end $$;

create function public.my_quests() returns jsonb language plpgsql security definer set search_path = '' as
$$
declare
  uid uuid := auth.uid(); today date := (now() at time zone 'Asia/Dhaka')::date; p record; t public.quest_templates; q record;
  sc uuid; label text; size int; val int; done text[] := '{}'; before_level int;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('quest:' || uid::text));
  before_level := public.level_of((select coalesce(sum(amount), 0) from public.xp_events where user_id = uid));
  perform public.settle_boss(s.id) from public.sessions s
  where s.user_id = uid and s.boss is not null and not exists (select 1 from public.boss_results r where r.session_id = s.id);

  -- Hand out this period's missions, the same ones for the whole period.
  for p in
    select * from (values
      ('daily', today, today + 1, 3),
      ('weekly', date_trunc('week', today)::date, date_trunc('week', today)::date + 7, 4),
      ('monthly', date_trunc('month', today)::date, (date_trunc('month', today) + interval '1 month')::date, 3),
      ('season', date_trunc('quarter', today)::date, (date_trunc('quarter', today) + interval '3 months')::date, 2)
    ) x(period, starts, ends, n)
  loop
    continue when exists (select 1 from public.user_quests u join public.quest_templates qt on qt.key = u.key where u.user_id = uid and u.starts = p.starts and qt.period = p.period);
    size := 0;
    for t in select * from public.quest_templates where period = p.period and active order by md5(uid::text || p.starts::text || key) loop
      exit when size >= p.n;
      sc := null; label := null; val := t.target;
      if t.kind in ('subject','chapter','topic') then
        -- The weakest area with enough questions.
        select case t.kind when 'subject' then su.id when 'chapter' then c.id else tp.id end,
               case t.kind when 'subject' then su.name when 'chapter' then c.name else tp.name end,
               count(*)::int
          into sc, label, val
        from public.questions qu
        join public.topics tp on tp.id = qu.topic_id join public.chapters c on c.id = tp.chapter_id join public.subjects su on su.id = c.subject_id
        left join public.my_last_results() lr on lr.question_id = qu.id
        where qu.status = 'published' and su.id in (select public.my_subject_ids())
        group by 1, 2 having count(*) >= 5
        order by count(*) filter (where lr.correct)::numeric / count(*), md5(p.starts::text || (case t.kind when 'subject' then su.id when 'chapter' then c.id else tp.id end)::text)
        limit 1;
        continue when sc is null;
        val := least(t.target, val);
      end if;
      insert into public.user_quests(user_id, key, starts, ends, target, scope_id, scope_name)
      values (uid, t.key, p.starts, p.ends, val, sc, label) on conflict do nothing;
      size := size + 1;
    end loop;
  end loop;

  for q in
    select u.*, qt.kind, qt.param, qt.xp as reward from public.user_quests u join public.quest_templates qt on qt.key = u.key
    where u.user_id = uid and u.completed_at is null and u.ends > today
  loop
    if q.kind = 'boss' then
      select count(*) into val from public.boss_results where user_id = uid and won and (finished_at at time zone 'Asia/Dhaka')::date >= q.starts;
    elsif q.kind = 'badges' then
      select count(*) into val from public.user_achievements where user_id = uid and (unlocked_at at time zone 'Asia/Dhaka')::date >= q.starts;
    else
      with a as (
        select sq.question_id, sq.seconds, (sq.answered_at at time zone 'Asia/Dhaka')::date as day,
          case when (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
            then sq.selected = v.correct end as ok,
          tp.id as topic_id, c.id as chapter_id, c.subject_id
        from public.session_questions sq
        join public.sessions s on s.id = sq.session_id
        join public.question_versions v on v.id = sq.version_id
        join public.questions qu on qu.id = sq.question_id
        join public.topics tp on tp.id = qu.topic_id join public.chapters c on c.id = tp.chapter_id
        where s.user_id = uid and sq.selected is not null and sq.seconds >= 2
          and (sq.answered_at at time zone 'Asia/Dhaka')::date >= q.starts
      )
      select case q.kind
        when 'answered' then count(distinct question_id)
        when 'correct' then count(distinct question_id) filter (where ok)
        when 'speed' then count(distinct question_id) filter (where ok and seconds <= q.param)
        when 'days' then count(distinct day)
        when 'review' then count(distinct question_id) filter (where exists (
          select 1 from public.session_questions o join public.sessions y on y.id = o.session_id
          where y.user_id = uid and o.question_id = a.question_id and o.selected is not null and (o.answered_at at time zone 'Asia/Dhaka')::date < q.starts))
        when 'topic' then count(distinct question_id) filter (where ok and topic_id = q.scope_id)
        when 'chapter' then count(distinct question_id) filter (where ok and chapter_id = q.scope_id)
        when 'subject' then count(distinct question_id) filter (where ok and subject_id = q.scope_id)
        when 'accuracy' then case
          when count(*) filter (where ok is not null) > 0 and 100.0 * count(*) filter (where ok) / count(*) filter (where ok is not null) >= q.param then count(distinct question_id)
          else least(count(distinct question_id), q.target - 1) end
        end into val from a;
    end if;
    val := least(coalesce(val, 0), q.target);
    update public.user_quests set progress = val,
      completed_at = case when val >= q.target then now() end,
      xp = case when val >= q.target then q.reward else 0 end
    where user_id = uid and key = q.key and starts = q.starts;
    if val >= q.target then
      done := done || q.key;
      insert into public.xp_events(user_id, kind, ref, amount, day)
      select uid, 'quest', q.key || ':' || q.starts::text, q.reward, today where q.reward > 0
      on conflict (user_id, kind, ref) do nothing;
    end if;
  end loop;

  return jsonb_build_object(
    'level_before', before_level,
    'new', (select coalesce(jsonb_agg(name), '[]') from public.quest_templates where key = any(done)),
    'active', (select coalesce(jsonb_agg(jsonb_build_object('key', u.key, 'period', qt.period, 'kind', qt.kind, 'name', qt.name, 'tier', qt.tier, 'param', qt.param,
        'target', u.target, 'progress', u.progress, 'done', u.completed_at is not null, 'xp', qt.xp, 'ends', u.ends, 'scope_id', u.scope_id, 'scope_name', u.scope_name)
        order by array_position(array['daily','weekly','monthly','season'], qt.period), qt.position), '[]')
      from public.user_quests u join public.quest_templates qt on qt.key = u.key where u.user_id = uid and u.starts <= today and u.ends > today),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('name', h.name, 'scope_name', h.scope_name, 'at', h.completed_at, 'xp', h.xp) order by h.completed_at desc), '[]')
      from (select qt.name, u.scope_name, u.completed_at, u.xp from public.user_quests u join public.quest_templates qt on qt.key = u.key
            where u.user_id = uid and u.completed_at is not null order by u.completed_at desc limit 30) h));
end $$;

revoke execute on function public.my_subject_ids(), public.settle_boss(uuid), public.start_boss(text, uuid, text), public.boss_state(uuid), public.my_bosses(), public.my_quests() from public, anon, authenticated;
grant execute on function public.start_boss(text, uuid, text), public.boss_state(uuid), public.my_bosses(), public.my_quests() to authenticated;
