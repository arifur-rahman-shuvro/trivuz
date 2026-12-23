create table public.question_reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('wrong_answer','typo','unclear','other')),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  created_at timestamptz not null default now()
);
create unique index on public.question_reports (question_id, user_id) where status = 'open';
create index on public.question_reports (status, created_at);
alter table public.question_reports enable row level security;
revoke all on public.question_reports from anon, authenticated;
grant select on public.question_reports to authenticated;
grant update (status) on public.question_reports to authenticated;
create policy admin_read_reports on public.question_reports for select to authenticated using ((select public.is_admin()));
create policy admin_update_reports on public.question_reports for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Students may only report a question they were actually given.
create function public.report_question(p_question uuid, p_reason text, p_note text) returns void
language plpgsql security definer set search_path = '' as
$$
begin
  if not exists (select 1 from public.session_questions sq join public.sessions s on s.id = sq.session_id
                 where s.user_id = auth.uid() and sq.question_id = p_question) then
    raise exception 'Question not found';
  end if;
  if (select count(*) from public.question_reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many reports today';
  end if;
  insert into public.question_reports(question_id, user_id, reason, note)
  values (p_question, auth.uid(), p_reason, nullif(left(trim(p_note), 500), ''))
  on conflict (question_id, user_id) where status = 'open' do update set reason = excluded.reason, note = excluded.note;
end $$;

alter table public.sessions add column daily_date date;
create unique index on public.sessions (user_id, daily_date) where daily_date is not null;

-- Same 10 questions for everyone who starts on the same Dhaka day (as long as the bank does not change).
create function public.start_daily_challenge() returns uuid
language plpgsql security definer set search_path = '' as
$$
declare d date := (now() at time zone 'Asia/Dhaka')::date; sid uuid; n int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into public.sessions(user_id, mode, daily_date) values (auth.uid(), 'tutor', d)
  on conflict (user_id, daily_date) where daily_date is not null do nothing returning id into sid;
  if sid is null then
    select id into sid from public.sessions where user_id = auth.uid() and daily_date = d;
    return sid;
  end if;
  insert into public.session_questions(session_id, position, question_id, version_id)
  select sid, row_number() over (order by md5(q.id::text || d::text)), q.id, q.current_version_id
  from public.questions q
  where q.status = 'published' and q.group_id is null
  order by md5(q.id::text || d::text) limit 10;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'No questions yet'; end if;
  return sid;
end $$;

create function public.my_difficulty_stats() returns table(difficulty text, answered int, correct int, avg_seconds int)
language sql stable security definer set search_path = '' as
$$
  select v.difficulty, count(*)::int, count(*) filter (where sq.selected = v.correct)::int,
    coalesce(round(avg(sq.seconds) filter (where sq.seconds > 0)), 0)::int
  from public.session_questions sq
  join public.sessions s on s.id = sq.session_id
  join public.question_versions v on v.id = sq.version_id
  where s.user_id = auth.uid() and sq.selected is not null
    and (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now())
  group by v.difficulty
$$;

revoke execute on function public.report_question(uuid, text, text), public.start_daily_challenge(), public.my_difficulty_stats() from public, anon;
grant execute on function public.report_question(uuid, text, text), public.start_daily_challenge(), public.my_difficulty_stats() to authenticated;
