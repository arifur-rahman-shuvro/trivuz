create table public.xp_rules (key text primary key, name text not null, value int not null check (value between 0 and 100000), position int not null default 0);
insert into public.xp_rules(key, name, value, position) values
  ('easy','Correct easy question',10,1),('medium','Correct medium question',15,2),('hard','Correct hard question',20,3),
  ('review','Correct again after 3 days or more',3,4),('exam_answer','Each exam question answered',5,5),
  ('test','Finishing a test of 10 or more',20,6),('target','Reaching the daily target',50,7),
  ('daily_cap','Most XP from answers in one day',1000,8),('min_seconds','Answers faster than this earn nothing (seconds)',2,9),
  ('level_step','Level size (XP for level n is step x n x (n-1))',50,10);

create table public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('first','review','exam','test','target','streak','badge')),
  ref text not null,
  subject_id uuid references public.subjects(id) on delete set null,
  amount int not null check (amount > 0),
  day date not null,
  at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index on public.xp_events (user_id, day);
create index on public.xp_events (subject_id);

create table public.achievements (
  key text primary key, metric text not null, tier int not null check (tier between 1 and 5),
  name text not null check (char_length(trim(name)) between 1 and 60), icon text not null, unit text not null,
  threshold int not null check (threshold > 0), xp int not null check (xp between 0 and 100000),
  active boolean not null default true, position int not null
);
with f(metric, title, icon, unit, t, pos) as (values
  ('answered','Solver','✏️','questions answered', array[10,100,500,2000,5000], 1),
  ('correct','Sharp mind','🎯','correct answers', array[10,75,400,1500,4000], 2),
  ('hard_correct','Hard hitter','🧗','hard questions right', array[5,25,100,300,1000], 3),
  ('sure_correct','Sure shot','💯','"sure" answers that were right', array[5,30,100,400,1000], 4),
  ('comebacks','Comeback','🔁','missed questions later solved', array[1,10,50,150,400], 5),
  ('reviews','Reviser','🧠','spaced reviews', array[5,25,100,300,1000], 6),
  ('tests','Test taker','📝','tests finished', array[1,10,50,150,500], 7),
  ('perfect','Flawless','💎','perfect tests of 10 or more', array[1,3,10,30,100], 8),
  ('daily','Challenger','⚡','daily challenges', array[1,7,30,100,365], 9),
  ('exams','Exam warrior','🏛️','exams finished', array[1,3,10,25,50], 10),
  ('best_streak','On fire','🔥','days in a row', array[3,7,30,100,365], 11),
  ('study_days','Regular','📅','study days', array[2,15,60,180,365], 12),
  ('good_weeks','Strong weeks','🗓️','weeks with 4 or more study days', array[1,4,12,26,52], 13),
  ('study_hours','Deep work','⏳','hours on questions', array[1,10,50,150,400], 14),
  ('targets','Goal getter','🏹','daily targets reached', array[1,7,30,100,300], 15),
  ('topics_mastered','Topic master','📗','topics mastered', array[1,5,20,60,150], 16),
  ('chapters_mastered','Chapter master','📚','chapters mastered', array[1,3,8,20,40], 17),
  ('subjects','Explorer','🧭','subjects with a right answer', array[1,2,4,6,10], 18),
  ('level','Climber','⛰️','level reached', array[2,5,10,25,50], 19),
  ('xp','Collector','✨','XP earned', array[100,1000,5000,25000,100000], 20),
  ('early','Early bird','🌅','right answers before 8 am', array[1,20,100,300,1000], 21),
  ('night','Night owl','🦉','right answers after 10 pm', array[1,20,100,300,1000], 22),
  ('bookmarks','Curator','🔖','bookmarks', array[1,10,30,100,300], 23),
  ('notes','Note maker','🗒️','mistake notes', array[1,5,20,60,150], 24))
insert into public.achievements(key, metric, tier, name, icon, unit, threshold, xp, position)
select metric || '_' || tier, metric, tier, title || ' ' || (array['I','II','III','IV','V'])[tier], icon, unit, t[tier],
  (array[20,50,100,200,500])[tier], pos * 10 + tier
from f cross join generate_series(1,5) tier;

create table public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null references public.achievements(key) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.cosmetics (
  key text primary key, kind text not null check (kind in ('title','frame','accessory')), label text not null, value text not null,
  min_level int not null default 1, min_badges int not null default 0, position int not null default 0
);
insert into public.cosmetics(key, kind, label, value, min_level, min_badges, position) values
  ('t_beginner','title','Beginner','Beginner',1,0,1),('t_learner','title','Learner','Learner',3,0,2),('t_scholar','title','Scholar','Scholar',8,0,3),
  ('t_expert','title','Expert','Expert',15,0,4),('t_master','title','Master','Master',25,0,5),('t_legend','title','Legend','Legend',40,0,6),
  ('t_hunter','title','Badge hunter','Badge hunter',1,25,7),('t_champion','title','Champion','Champion',1,60,8),
  ('f_bronze','frame','Bronze','#b87333',2,0,1),('f_silver','frame','Silver','#9aa7b4',5,0,2),('f_gold','frame','Gold','#e0a800',10,0,3),
  ('f_emerald','frame','Emerald','#10a37f',20,0,4),('f_ruby','frame','Ruby','#d6336c',30,0,5),('f_violet','frame','Violet','#7c3aed',50,0,6),
  ('a_star','accessory','Star','⭐',1,3,1),('a_book','accessory','Book','📘',1,8,2),('a_cap','accessory','Graduation cap','🎓',1,15,3),
  ('a_medal','accessory','Medal','🏅',1,30,4),('a_crown','accessory','Crown','👑',1,50,5),('a_trophy','accessory','Trophy','🏆',1,80,6);

alter table public.profiles add column title text references public.cosmetics(key) on delete set null,
  add column frame text references public.cosmetics(key) on delete set null,
  add column accessory text references public.cosmetics(key) on delete set null;
grant update (title, frame, accessory) on public.profiles to authenticated;
alter table public.session_questions add column xp_done boolean not null default false;

alter table public.xp_rules enable row level security;
alter table public.xp_events enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.cosmetics enable row level security;
revoke all on public.xp_rules, public.xp_events, public.achievements, public.user_achievements, public.cosmetics from anon, authenticated;
grant select on public.xp_rules, public.achievements, public.cosmetics to authenticated;
grant update (value) on public.xp_rules to authenticated;
grant update (name, threshold, xp, active) on public.achievements to authenticated;
create policy read_rules on public.xp_rules for select to authenticated using (true);
create policy set_rules on public.xp_rules for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy read_achievements on public.achievements for select to authenticated using (true);
create policy set_achievements on public.achievements for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy read_cosmetics on public.cosmetics for select to authenticated using (true);
create trigger audit after update on public.xp_rules for each row execute function public.write_audit();
create trigger audit after update on public.achievements for each row execute function public.write_audit();

create function public.level_of(p_xp bigint) returns int language sql stable security definer set search_path = '' as
$$ select floor((1 + sqrt(1 + 4.0 * p_xp / greatest((select value from public.xp_rules where key = 'level_step'), 1))) / 2)::int $$;

create function public.guard_cosmetics() returns trigger language plpgsql security definer set search_path = '' as
$$
declare c public.cosmetics; k text; wanted text; lvl int; badges int;
begin
  foreach k in array array['title','frame','accessory'] loop
    wanted := to_jsonb(new)->>k;
    if wanted is null or wanted is not distinct from (to_jsonb(old)->>k) then continue; end if;
    select * into c from public.cosmetics where key = wanted and kind = k;
    lvl := public.level_of((select coalesce(sum(amount), 0) from public.xp_events where user_id = new.id));
    select count(*) into badges from public.user_achievements where user_id = new.id;
    if c.key is null or lvl < c.min_level or badges < c.min_badges then raise exception 'You have not unlocked this yet'; end if;
  end loop;
  return new;
end $$;
create trigger guard_cosmetics before update of title, frame, accessory on public.profiles for each row execute function public.guard_cosmetics();

-- XP is worked out from stored answers, only once their result is known, into an append-only ledger.
-- The unique key on the ledger makes running this any number of times safe.
create function public.my_progression() returns jsonb
language plpgsql security definer set search_path = '' as
$$
declare
  uid uuid := auth.uid(); r record; st record; rule jsonb; m jsonb; amt int; mult int; run_len int; spent int; before_level int;
  new_keys text[] := '{}'; got text[]; total bigint; target int; seen boolean;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('xp:' || uid::text));
  select jsonb_object_agg(key, value) into rule from public.xp_rules;
  select greatest(daily_target, 20) into target from public.profiles where id = uid;
  select coalesce(sum(amount), 0) into total from public.xp_events where user_id = uid;
  before_level := public.level_of(total);

  for r in
    select sq.session_id, sq.position, sq.question_id, sq.selected, sq.seconds, coalesce(sq.answered_at, s.created_at) as at,
      (coalesce(sq.answered_at, s.created_at) at time zone 'Asia/Dhaka')::date as day,
      s.exam_id, v.correct, v.difficulty, c.subject_id
    from public.session_questions sq
    join public.sessions s on s.id = sq.session_id
    join public.question_versions v on v.id = sq.version_id
    join public.questions q on q.id = sq.question_id
    join public.topics t on t.id = q.topic_id
    join public.chapters c on c.id = t.chapter_id
    where s.user_id = uid and not sq.xp_done and sq.selected is not null
      and (s.finished_at is not null or coalesce(s.deadline < now(), false) or (s.exam_id is null and s.mode = 'tutor'))
    order by 6
  loop
    amt := 0;
    seen := exists (select 1 from public.xp_events where user_id = uid and kind = 'first' and ref = r.question_id::text);
    if r.seconds >= (rule->>'min_seconds')::int then
      if r.exam_id is not null then
        -- A flat amount, so that XP never gives away an exam answer before it is released.
        amt := (rule->>'exam_answer')::int;
      elsif r.selected = r.correct then
        if not seen then
          amt := coalesce((rule->>r.difficulty)::int, 0);
          if exists (select 1 from public.session_questions x join public.sessions y on y.id = x.session_id join public.question_versions w on w.id = x.version_id
              where y.user_id = uid and y.exam_id is null and x.question_id = r.question_id and x.selected <> w.correct
                and x.answered_at < r.at and x.answered_at > r.at - interval '1 day') then amt := amt / 2; end if;
        elsif not exists (select 1 from public.xp_events where user_id = uid and kind in ('first','review') and split_part(ref, ':', 1) = r.question_id::text and day > r.day - 3) then
          amt := (rule->>'review')::int;
        end if;
      end if;
    end if;
    if amt > 0 then
      with d as (
        select distinct (x.answered_at at time zone 'Asia/Dhaka')::date as day
        from public.session_questions x join public.sessions y on y.id = x.session_id
        where y.user_id = uid and x.selected is not null and (x.answered_at at time zone 'Asia/Dhaka')::date <= r.day
      ), n as (select day, day + (row_number() over (order by day desc))::int as grp from d)
      select count(*) into run_len from n where grp = r.day + 1;
      mult := case when run_len >= 30 then 150 when run_len >= 7 then 120 else 100 end;
      select coalesce(sum(amount), 0) into spent from public.xp_events where user_id = uid and day = r.day and kind in ('first','review','exam');
      amt := least(amt * mult / 100, greatest((rule->>'daily_cap')::int - spent, 0));
    end if;
    if amt > 0 then
      insert into public.xp_events(user_id, kind, ref, subject_id, amount, day, at) values (uid,
        case when r.exam_id is not null then 'exam' when seen then 'review' else 'first' end,
        case when r.exam_id is not null then r.exam_id::text || ':' || r.question_id::text
             when seen then r.question_id::text || ':' || r.day::text else r.question_id::text end,
        r.subject_id, amt, r.day, r.at)
      on conflict (user_id, kind, ref) do nothing;
    end if;
    update public.session_questions set xp_done = true where session_id = r.session_id and position = r.position;
  end loop;

  if (rule->>'test')::int > 0 then
    insert into public.xp_events(user_id, kind, ref, amount, day, at)
    select uid, 'test', id::text, (rule->>'test')::int, day, at from (
      select s.id, s.finished_at as at, (s.finished_at at time zone 'Asia/Dhaka')::date as day,
        row_number() over (partition by (s.finished_at at time zone 'Asia/Dhaka')::date order by s.finished_at) as n
      from public.sessions s where s.user_id = uid and s.finished_at is not null and s.exam_id is null
        and (select count(*) from public.session_questions x where x.session_id = s.id and x.selected is not null and x.seconds >= (rule->>'min_seconds')::int) >= 10
    ) f where n <= 3
    on conflict (user_id, kind, ref) do nothing;
  end if;

  if (rule->>'target')::int > 0 then
    insert into public.xp_events(user_id, kind, ref, amount, day)
    select uid, 'target', d.day::text, (rule->>'target')::int, d.day from (
      select (x.answered_at at time zone 'Asia/Dhaka')::date as day from public.session_questions x join public.sessions y on y.id = x.session_id
      where y.user_id = uid and x.selected is not null and x.seconds >= (rule->>'min_seconds')::int
      group by 1 having count(distinct x.question_id) >= target
    ) d on conflict (user_id, kind, ref) do nothing;
  end if;

  with d as (
    select distinct (x.answered_at at time zone 'Asia/Dhaka')::date as day from public.session_questions x
    join public.sessions y on y.id = x.session_id where y.user_id = uid and x.selected is not null
  ), runs as (
    select min(day) as start, count(*)::int as len, max(day) as stop from (select day, day - (row_number() over (order by day))::int as grp from d) g group by grp
  ), weeks as (
    select date_trunc('week', day)::date as week from d group by 1 having count(*) >= 4
  ), week_runs as (
    select count(*)::int as len, max(week) as stop from (select week, week - 7 * (row_number() over (order by week))::int as grp from weeks) g group by grp
  )
  select
    coalesce((select len from runs where stop >= (now() at time zone 'Asia/Dhaka')::date - 1 order by stop desc limit 1), 0) as streak,
    coalesce((select max(len) from runs), 0) as best,
    coalesce((select len from week_runs where stop >= date_trunc('week', now() at time zone 'Asia/Dhaka')::date - 7 order by stop desc limit 1), 0) as week_run,
    (select count(*)::int from weeks) as good_weeks,
    (select count(*)::int from d) as days,
    (select jsonb_agg(jsonb_build_object('start', start, 'len', len)) from runs) as runs
  into st;

  insert into public.xp_events(user_id, kind, ref, amount, day)
  select uid, 'streak', (x->>'start') || ':' || mile, least(mile * 10, 1000), (x->>'start')::date + mile - 1
  from jsonb_array_elements(coalesce(st.runs, '[]')) x cross join unnest(array[7,14,30,60,100,200,365]) mile
  where (x->>'len')::int >= mile
  on conflict (user_id, kind, ref) do nothing;

  -- Twice, because badge XP can itself reach a level or XP badge.
  for i in 1..2 loop
    select coalesce(sum(amount), 0) into total from public.xp_events where user_id = uid;
    with a as (
      select s.id as session_id, s.exam_id, s.daily_date, x.question_id, x.selected, x.seconds, x.confidence, x.answered_at,
        extract(hour from x.answered_at at time zone 'Asia/Dhaka')::int as hour,
        case when (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
          then x.selected = v.correct end as ok,
        v.difficulty, c.subject_id, s.finished_at is not null or coalesce(s.deadline < now(), false) as done
      from public.session_questions x
      join public.sessions s on s.id = x.session_id
      join public.question_versions v on v.id = x.version_id
      join public.questions q on q.id = x.question_id
      join public.topics t on t.id = q.topic_id
      join public.chapters c on c.id = t.chapter_id
      where s.user_id = uid
    ), latest as (select question_id, correct from public.my_last_results()),
    topic as (
      select t.id, t.chapter_id, count(q.id) >= 5 and count(*) filter (where l.correct) >= 0.9 * count(q.id) as mastered
      from public.topics t join public.questions q on q.topic_id = t.id and q.status = 'published'
      left join latest l on l.question_id = q.id group by t.id
    )
    select jsonb_build_object(
      'answered', (select count(distinct question_id) from a where selected is not null),
      'correct', (select count(distinct question_id) from a where ok),
      'hard_correct', (select count(distinct question_id) from a where ok and difficulty = 'hard'),
      'sure_correct', (select count(distinct question_id) from a where ok and confidence = 'sure'),
      'comebacks', (select count(distinct w.question_id) from a w join a y on y.question_id = w.question_id and y.ok and y.answered_at > w.answered_at where w.ok = false),
      'reviews', (select count(*) from public.xp_events where user_id = uid and kind = 'review'),
      'tests', (select count(*) from (select session_id from a where done group by session_id having count(selected) >= 5) f),
      'perfect', (select count(*) from (select session_id from a where done group by session_id having count(*) >= 10 and bool_and(coalesce(ok, false))) f),
      'daily', (select count(distinct session_id) from a where done and daily_date is not null and selected is not null),
      'exams', (select count(distinct exam_id) from a where done and selected is not null),
      'subjects', (select count(distinct subject_id) from a where ok),
      'best_streak', st.best, 'study_days', st.days, 'good_weeks', st.good_weeks,
      'study_hours', (select coalesce(sum(seconds), 0) / 3600 from a where selected is not null),
      'targets', (select count(*) from public.xp_events where user_id = uid and kind = 'target'),
      'topics_mastered', (select count(*) from topic where mastered),
      'chapters_mastered', (select count(*) from (select chapter_id from topic group by chapter_id having bool_and(mastered)) f),
      'level', public.level_of(total), 'xp', total,
      'early', (select count(distinct question_id) from a where ok and hour between 4 and 7),
      'night', (select count(distinct question_id) from a where ok and (hour >= 22 or hour < 4)),
      'bookmarks', (select count(*) from public.bookmarks where user_id = uid),
      'notes', (select count(*) from public.question_notes where user_id = uid)
    ) into m;

    with won as (
      insert into public.user_achievements(user_id, key)
      select uid, key from public.achievements where active and (m->>metric)::numeric >= threshold
      on conflict do nothing returning key
    ) select coalesce(array_agg(key), '{}') into got from won;
    new_keys := new_keys || got;
    insert into public.xp_events(user_id, kind, ref, amount, day)
    select uid, 'badge', key, xp, (now() at time zone 'Asia/Dhaka')::date from public.achievements where key = any(got) and xp > 0
    on conflict (user_id, kind, ref) do nothing;
    exit when cardinality(got) = 0;
  end loop;

  select coalesce(sum(amount), 0) into total from public.xp_events where user_id = uid;
  return jsonb_build_object(
    'xp', total, 'level', public.level_of(total), 'step', (rule->>'level_step')::int,
    'leveled_up', public.level_of(total) > before_level,
    'today_xp', (select coalesce(sum(amount), 0) from public.xp_events where user_id = uid and day = (now() at time zone 'Asia/Dhaka')::date),
    'streak', st.streak, 'best_streak', st.best, 'week_streak', st.week_run,
    'multiplier', case when st.streak >= 30 then 150 when st.streak >= 7 then 120 else 100 end,
    'metrics', m,
    'subjects', (select coalesce(jsonb_agg(jsonb_build_object('name', su.level || ' ' || su.name, 'xp', g.xp) order by g.xp desc), '[]')
      from (select subject_id, sum(amount) as xp from public.xp_events where user_id = uid and subject_id is not null group by subject_id) g
      join public.subjects su on su.id = g.subject_id),
    'badges', (select coalesce(jsonb_agg(jsonb_build_object('key', key, 'at', unlocked_at)), '[]') from public.user_achievements where user_id = uid),
    'new', to_jsonb(new_keys),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'amount', amount, 'at', at) order by at desc, id desc), '[]')
      from (select * from public.xp_events where user_id = uid order by at desc, id desc limit 30) h));
end $$;

revoke execute on function public.level_of(bigint), public.guard_cosmetics(), public.my_progression() from public, anon, authenticated;
grant execute on function public.my_progression() to authenticated;
