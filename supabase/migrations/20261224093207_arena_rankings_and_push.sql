create or replace function public.my_analytics() returns jsonb language sql stable security definer set search_path = '' as
$$
  with a as (
    select (coalesce(sq.answered_at, s.created_at) at time zone 'Asia/Dhaka')::date as day, q.topic_id, v.difficulty, sq.seconds, sq.question_id,
      case when (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now()) and coalesce((s.exam->>'release_at')::timestamptz <= now(), true)
        then sq.selected = v.correct end as ok,
      case when s.exam_id is not null then 'exam' when s.boss is not null then 'battle' end as fixed
    from public.session_questions sq
    join public.sessions s on s.id = sq.session_id
    join public.question_versions v on v.id = sq.version_id
    join public.questions q on q.id = sq.question_id
    where s.user_id = auth.uid() and sq.selected is not null
    union all
    select (ma.at at time zone 'Asia/Dhaka')::date, q.topic_id, v.difficulty, round(ma.ms / 1000.0)::int, mq.question_id, ma.correct, 'arena'
    from public.match_answers ma
    join public.matches m on m.id = ma.match_id and m.status = 'done'
    join public.match_questions mq on mq.match_id = ma.match_id and mq.position = ma.position
    join public.question_versions v on v.id = mq.version_id
    join public.questions q on q.id = mq.question_id
    where ma.user_id = auth.uid()
  ), seen as (select question_id, min(day) as first from a group by question_id),
  r as (
    select a.day, a.topic_id, a.difficulty,
      coalesce(a.fixed, case when a.day > seen.first then 'revision' else 'practice' end) as source,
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

create or replace function public.leaderboard(p_metric text, p_period text, p_level text default null, p_subject uuid default null, p_chapter uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as
$$
declare uid uuid := auth.uid(); start date; today date := (now() at time zone 'Asia/Dhaka')::date; minimum int; result jsonb;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if p_metric not in ('xp','accuracy','badges','rating') or p_period not in ('day','week','month','season','all') then raise exception 'Invalid option'; end if;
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
    select r.user_id, r.rating::numeric, 0, now() from public.ratings r
    where p_metric = 'rating' and r.season = public.season_start() and r.games >= 5 and r.user_id in (select id from who)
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

create table public.push_config (
  id boolean primary key default true check (id),
  public_key text,
  private_key text,
  cron_secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into public.push_config default values;
create table public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) < 1000),
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null check (char_length(p256dh) < 200),
  auth text not null check (char_length(auth) < 100),
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);
alter table public.push_config enable row level security;
alter table public.push_subscriptions enable row level security;
revoke all on public.push_config, public.push_subscriptions from anon, authenticated;
alter table public.notifications add column pushed_at timestamptz;

create function public.push_public_key() returns text language sql stable security definer set search_path = '' as
$$ select public_key from public.push_config where auth.uid() is not null $$;

create function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = '' as
$$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/' then
    raise exception 'This browser''s notification service is not supported'; end if;
  insert into public.push_subscriptions(endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.push_subscriptions where user_id = auth.uid() and endpoint not in (
    select endpoint from public.push_subscriptions where user_id = auth.uid() order by created_at desc limit 5);
end $$;

create function public.drop_push(p_endpoint text) returns void language sql security definer set search_path = '' as
$$ delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid() $$;

create function public.push_batch() returns table(endpoint text, p256dh text, auth text, title text, body text, href text)
language plpgsql security definer set search_path = '' as
$$
#variable_conflict use_column
declare u uuid; h int := extract(hour from now() at time zone 'Asia/Dhaka');
begin
  for u in select distinct s.user_id from public.push_subscriptions s join public.profiles p on p.id = s.user_id where p.suspended_at is null loop
    perform set_config('request.jwt.claims', json_build_object('sub', u)::text, true);
    perform public.my_notifications();
  end loop;
  return query
  with due as (
    select n.id, row_number() over (partition by n.user_id order by n.id desc) as k
    from public.notifications n join public.profiles p on p.id = n.user_id
    where n.pushed_at is null and n.read_at is null and n.created_at > now() - interval '12 hours' and p.suspended_at is null
      and exists (select 1 from public.push_subscriptions s where s.user_id = n.user_id)
      and not coalesce(case when (p.notify->>'quiet_from')::int < (p.notify->>'quiet_to')::int
              then h >= (p.notify->>'quiet_from')::int and h < (p.notify->>'quiet_to')::int
            when (p.notify->>'quiet_from')::int > (p.notify->>'quiet_to')::int
              then h >= (p.notify->>'quiet_from')::int or h < (p.notify->>'quiet_to')::int end, false)
  ), sent as (
    update public.notifications n set pushed_at = now() from due where n.id = due.id returning n.user_id, n.title, n.body, n.href, due.k
  )
  select s.endpoint, s.p256dh, s.auth, sent.title, sent.body, sent.href from sent join public.push_subscriptions s on s.user_id = sent.user_id where sent.k <= 3;
end $$;

revoke execute on function public.push_public_key(), public.save_push(text, text, text), public.drop_push(text), public.push_batch() from public, anon, authenticated;
grant execute on function public.push_public_key(), public.save_push(text, text, text), public.drop_push(text) to authenticated;
grant execute on function public.push_batch() to service_role;

create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('send-push', '*/30 * * * *', $job$
  select net.http_post(
    url := 'https://naddsxkgzbfbmqmtpdfy.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select cron_secret from public.push_config)),
    body := '{}'::jsonb)
$job$);
