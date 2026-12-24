alter table public.profiles add column leaderboard boolean not null default false,
  add column notify jsonb not null default '{}'::jsonb check (pg_column_size(notify) < 1000);
grant update (leaderboard, notify) on public.profiles to authenticated;

create function public.my_analytics() returns jsonb language sql stable security definer set search_path = '' as
$$
  with a as (
    select (coalesce(sq.answered_at, s.created_at) at time zone 'Asia/Dhaka')::date as day, q.topic_id, v.difficulty, sq.seconds, sq.question_id,
      case when (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
        then sq.selected = v.correct end as ok,
      s.exam_id, s.boss
    from public.session_questions sq
    join public.sessions s on s.id = sq.session_id
    join public.question_versions v on v.id = sq.version_id
    join public.questions q on q.id = sq.question_id
    where s.user_id = auth.uid() and sq.selected is not null
  ), seen as (select question_id, min(day) as first from a group by question_id),
  r as (
    select a.day, a.topic_id, a.difficulty,
      case when a.exam_id is not null then 'exam' when a.boss is not null then 'battle' when a.day > seen.first then 'revision' else 'practice' end as source,
      count(*)::int as n, count(*) filter (where a.ok)::int as correct, count(a.ok)::int as checked, coalesce(sum(a.seconds), 0)::int as seconds
    from a join seen using (question_id) where a.day > (now() at time zone 'Asia/Dhaka')::date - 366
    group by 1, 2, 3, 4
  )
  select jsonb_build_object(
    'today', (now() at time zone 'Asia/Dhaka')::date,
    'rows', (select coalesce(jsonb_agg(to_jsonb(r) order by r.day), '[]') from r),
    'attempts', (select coalesce(jsonb_agg(to_jsonb(t) order by t.at desc), '[]') from (
      select s.id, s.created_at as at, case when s.exam_id is not null then s.exam->>'title' when s.boss is not null then s.boss->>'name' when s.daily_date is not null then 'Daily challenge' else 'Practice test' end as name,
        count(*)::int as total, count(*) filter (where sq.selected = v.correct)::int as correct, coalesce(sum(sq.seconds), 0)::int as seconds
      from public.sessions s join public.session_questions sq on sq.session_id = s.id join public.question_versions v on v.id = sq.version_id
      where s.user_id = auth.uid() and (s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
      group by s.id having count(sq.selected) > 0 order by s.created_at desc limit 12) t))
$$;

create function public.leaderboard(p_metric text, p_period text, p_level text default null, p_subject uuid default null, p_chapter uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as
$$
declare uid uuid := auth.uid(); start date; today date := (now() at time zone 'Asia/Dhaka')::date; minimum int; result jsonb;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if p_metric not in ('xp','accuracy','badges') or p_period not in ('day','week','month','season','all') then raise exception 'Invalid option'; end if;
  start := case p_period when 'day' then today when 'week' then date_trunc('week', today)::date when 'month' then date_trunc('month', today)::date
    when 'season' then date_trunc('quarter', today)::date else date '2000-01-01' end;
  minimum := case when p_period = 'day' then 20 else 50 end;

  with who as (
    select p.id, p.display_name, p.avatar, p.frame, p.accessory, p.level, (p.leaderboard and p.role = 'student') as listed
    from public.profiles p
    where p.suspended_at is null and (p.id = uid or (p.leaderboard and p.role = 'student')) and (p_level is null or p.level = p_level or p.id = uid)
  ), scores as (
    select e.user_id as id, sum(e.amount)::numeric as value, 0 as tie, max(e.at) as reached
    from public.xp_events e
    where p_metric = 'xp' and e.day >= start and e.user_id in (select id from who)
      and (p_subject is null or e.subject_id = p_subject)
      and (p_chapter is null or case when e.kind in ('first','review') then split_part(e.ref, ':', 1)::uuid in (
            select q.id from public.questions q join public.topics t on t.id = q.topic_id where t.chapter_id = p_chapter) else false end)
    group by e.user_id
    union all
    select u.user_id, count(*)::numeric, 0, max(u.unlocked_at)
    from public.user_achievements u
    where p_metric = 'badges' and (u.unlocked_at at time zone 'Asia/Dhaka')::date >= start and u.user_id in (select id from who)
    group by u.user_id
    union all
    select s.user_id, round(100.0 * count(*) filter (where sq.selected = v.correct) / count(*), 1), count(*)::int, max(sq.answered_at)
    from public.sessions s
    join public.session_questions sq on sq.session_id = s.id
    join public.question_versions v on v.id = sq.version_id
    join public.questions q on q.id = sq.question_id
    join public.topics t on t.id = q.topic_id
    join public.chapters c on c.id = t.chapter_id
    where p_metric = 'accuracy' and s.user_id in (select id from who) and sq.selected is not null and sq.seconds >= 2
      and (sq.answered_at at time zone 'Asia/Dhaka')::date >= start
      and (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
      and (p_subject is null or c.subject_id = p_subject) and (p_chapter is null or c.id = p_chapter)
    group by s.user_id
    having count(*) >= minimum
  ), ranked as (
    select w.*, s.value, s.tie, s.reached, row_number() over (order by s.value desc, s.tie desc, s.reached, w.id)::int as rank
    from scores s join who w on w.id = s.id where w.listed
  )
  select jsonb_build_object(
    'minimum', case when p_metric = 'accuracy' then minimum end,
    'ranked', (select count(*) from ranked),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('rank', rank, 'name', display_name, 'avatar', avatar, 'frame', frame, 'accessory', accessory,
        'level', level, 'value', value, 'answers', nullif(tie, 0), 'me', id = uid) order by rank), '[]') from ranked where rank <= 50),
    'mine', (select jsonb_build_object('value', s.value, 'listed', w.listed,
        'rank', 1 + (select count(*) from ranked r where r.id <> uid and (r.value, r.tie) > (s.value, s.tie)))
      from scores s join who w on w.id = s.id where s.id = uid)
  ) into result;
  return result;
end $$;

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  key text not null,
  title text not null,
  body text not null default '',
  href text not null default '/',
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, key)
);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

-- Reminders are written when the student opens the app, once per key.
create function public.my_notifications() returns jsonb language plpgsql security definer set search_path = '' as
$$
declare
  uid uuid := auth.uid(); p public.profiles; local timestamp := now() at time zone 'Asia/Dhaka'; today date; late boolean; idle boolean; off jsonb;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into p from public.profiles where id = uid;
  today := local::date;
  off := coalesce(p.notify->'off', '[]'::jsonb);
  late := extract(hour from local) >= coalesce((p.notify->>'hour')::int, 18);
  idle := not exists (select 1 from public.session_questions sq join public.sessions s on s.id = sq.session_id
    where s.user_id = uid and sq.selected is not null and (sq.answered_at at time zone 'Asia/Dhaka')::date = today);

  insert into public.notifications(user_id, kind, key, title, body, href)
  select uid, n.kind, n.key, n.title, n.body, n.href from (
    select 'study' as kind, 'study:' || today as key, 'Time to study' as title, 'A few questions keep you on track.' as body, '/practice' as href
    where late and idle
    union all
    select 'streak', 'streak:' || today, 'Your streak ends tonight', 'Answer one question to keep it.', '/practice'
    where late and idle and (select count(distinct (sq.answered_at at time zone 'Asia/Dhaka')::date) from public.session_questions sq join public.sessions s on s.id = sq.session_id
      where s.user_id = uid and sq.selected is not null and (sq.answered_at at time zone 'Asia/Dhaka')::date in (today - 1, today - 2)) = 2
    union all
    select 'revision', 'revision:' || today, 'Revision is due', count(*) || ' questions are waiting.', '/revise'
    from public.my_revision() r where r.due <= r.today and r.state <> 'mastered' having count(*) > 0
    union all
    select 'mission', 'mission:' || today, 'Missions close tonight', count(*) || ' daily missions left.', '/quests'
    from public.user_quests u join public.quest_templates t on t.key = u.key
    where late and u.user_id = uid and t.period = 'daily' and u.starts = today and u.completed_at is null having count(*) > 0
    union all
    select 'badge', 'badge:' || a.key, 'New badge: ' || a.name, a.icon || ' ' || a.threshold || ' ' || a.unit, '/rewards'
    from public.user_achievements u join public.achievements a on a.key = u.key where u.user_id = uid and u.unlocked_at > now() - interval '3 days'
    union all
    select 'level', 'level:' || l, 'You reached level ' || l, '', '/rewards'
    from (select public.level_of(coalesce(sum(amount), 0)) as l from public.xp_events where user_id = uid) x where l >= 2
    union all
    select 'exam', 'exam:' || e.id, 'Exam soon: ' || e.title, 'Opens ' || to_char(e.opens_at at time zone 'Asia/Dhaka', 'DD Mon, HH12:MI AM'), '/exams'
    from public.exams e where e.status = 'published' and (p.level is null or e.level = p.level) and e.opens_at between now() and now() + interval '1 day'
    union all
    select 'test', 'test:' || e.id, 'New test: ' || e.title, e.question_count || ' questions, ' || e.duration_min || ' minutes', '/exams'
    from public.exams e where e.status = 'published' and (p.level is null or e.level = p.level) and e.created_at > now() - interval '7 days'
      and (e.closes_at is null or e.closes_at > now())
    union all
    select distinct 'result', 'result:' || s.id, 'Result is ready: ' || (s.exam->>'title'), '', '/session?id=' || s.id
    from public.sessions s where s.user_id = uid and s.exam_id is not null and (s.finished_at is not null or s.deadline < now())
      and (s.exam->>'release_at')::timestamptz between now() - interval '7 days' and now()
    union all
    select 'announce', 'ann:' || an.id, an.title, an.body, '/'
    from public.announcements an where (an.level is null or p.level is null or an.level = p.level) and (an.ends_at is null or an.ends_at > now())
      and an.created_at > now() - interval '30 days'
  ) n
  where not off ? n.kind
  on conflict (user_id, key) do nothing;

  return jsonb_build_object(
    'unread', (select count(*) from public.notifications where user_id = uid and read_at is null),
    'items', (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc, x.id desc), '[]') from (
      select id, kind, title, body, href, created_at, read_at is not null as read from public.notifications where user_id = uid order by created_at desc, id desc limit 40) x));
end $$;

create function public.read_notifications() returns void language sql security definer set search_path = '' as
$$ update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null $$;

revoke execute on function public.my_analytics(), public.leaderboard(text, text, text, uuid, uuid), public.my_notifications(), public.read_notifications() from public, anon, authenticated;
grant execute on function public.my_analytics(), public.leaderboard(text, text, text, uuid, uuid), public.my_notifications(), public.read_notifications() to authenticated;
