create or replace function public.my_notifications() returns jsonb language plpgsql security definer set search_path = '' as
$$
declare
  uid uuid := auth.uid(); p public.profiles; local timestamp := now() at time zone 'Asia/Dhaka'; d date; late boolean; idle boolean; off jsonb;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into p from public.profiles where id = uid;
  d := local::date;
  off := coalesce(p.notify->'off', '[]'::jsonb);
  late := extract(hour from local) >= coalesce((p.notify->>'hour')::int, 18);
  idle := not exists (select 1 from public.session_questions sq join public.sessions s on s.id = sq.session_id
    where s.user_id = uid and sq.selected is not null and (sq.answered_at at time zone 'Asia/Dhaka')::date = d);

  insert into public.notifications(user_id, kind, key, title, body, href)
  select uid, n.kind, n.key, n.title, n.body, n.href from (
    select 'study' as kind, 'study:' || d as key, 'Time to study' as title, 'A few questions keep you on track.' as body, '/practice' as href
    where late and idle
    union all
    select 'streak', 'streak:' || d, 'Your streak ends tonight', 'Answer one question to keep it.', '/practice'
    where late and idle and (select count(distinct (sq.answered_at at time zone 'Asia/Dhaka')::date) from public.session_questions sq join public.sessions s on s.id = sq.session_id
      where s.user_id = uid and sq.selected is not null and (sq.answered_at at time zone 'Asia/Dhaka')::date in (d - 1, d - 2)) = 2
    union all
    select 'revision', 'revision:' || d, 'Revision is due', count(*) || ' questions are waiting.', '/revise'
    from public.my_revision() r where r.due <= r.today and r.state <> 'mastered' having count(*) > 0
    union all
    select 'mission', 'mission:' || d, 'Missions close tonight', count(*) || ' daily missions left.', '/quests'
    from public.user_quests u join public.quest_templates t on t.key = u.key
    where late and u.user_id = uid and t.period = 'daily' and u.starts = d and u.completed_at is null having count(*) > 0
    union all
    select 'badge', 'badge:' || a.key, 'New badge: ' || a.name, a.icon || ' ' || a.threshold || ' ' || a.unit, '/rewards'
    from public.user_achievements u join public.achievements a on a.key = u.key where u.user_id = uid and u.unlocked_at > now() - interval '3 days'
    union all
    select 'level', 'level:' || x.l, 'You reached level ' || x.l, '', '/rewards'
    from (select public.level_of(coalesce(sum(amount), 0)) as l from public.xp_events where user_id = uid) x where x.l >= 2
    union all
    select 'exam', 'exam:' || e.id, 'Exam soon: ' || e.title, 'Opens ' || to_char(e.opens_at at time zone 'Asia/Dhaka', 'DD Mon, HH12:MI AM'), '/exams'
    from public.exams e where e.status = 'published' and (p.level is null or e.level = p.level) and e.opens_at between now() and now() + interval '1 day'
    union all
    select 'test', 'test:' || e.id, 'New test: ' || e.title, e.question_count || ' questions, ' || e.duration_min || ' minutes', '/exams'
    from public.exams e where e.status = 'published' and (p.level is null or e.level = p.level) and e.created_at > now() - interval '7 days'
      and (e.closes_at is null or e.closes_at > now())
    union all
    select 'result', 'result:' || s.id, 'Result is ready: ' || (s.exam->>'title'), '', '/session?id=' || s.id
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
