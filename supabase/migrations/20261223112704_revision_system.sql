alter table public.session_questions add column confidence text check (confidence in ('sure','unsure','guess'));

create table public.question_notes (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  note text not null check (char_length(note) between 1 and 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
alter table public.question_notes enable row level security;
revoke all on public.question_notes from anon, authenticated;
grant select, insert, update, delete on public.question_notes to authenticated;
create policy own_notes on public.question_notes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Only before the answer is revealed, so it records what the student felt at the time.
create function public.set_confidence(p_session uuid, p_position int, p_confidence text) returns void
language sql security definer set search_path = '' as
$$
  update public.session_questions sq set confidence = p_confidence
  from public.sessions s
  where s.id = sq.session_id and s.id = p_session and s.user_id = auth.uid() and sq.position = p_position
    and s.finished_at is null and (s.mode = 'timed' or sq.selected is null)
$$;

/*
  The revision rule. A question enters the schedule once it is answered wrong or marked as a guess.
  streak = different days with a correct, not guessed answer since the last wrong one.
  Next review after the last answer: streak 0: 1 day, 1: 3, 2: 7, 3: 14, 4+: 30. "Unsure" halves the wait.
  0-1 Learning, 2-3 Reviewing, 4+ Mastered. Dates are Dhaka dates.
*/
create function public.my_revision() returns table(question_id uuid, topic_id uuid, difficulty text, state text, wrong int, streak int, due date, today date)
language sql stable security definer set search_path = '' as
$$
  with a as (
    select sq.question_id, sq.selected = v.correct as ok, sq.confidence, coalesce(sq.answered_at, s.created_at) as at
    from public.session_questions sq
    join public.sessions s on s.id = sq.session_id
    join public.question_versions v on v.id = sq.version_id
    where s.user_id = auth.uid() and sq.selected is not null
      and (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now())
  ), g as (
    select a.question_id,
      count(*) filter (where not a.ok)::int as wrong,
      bool_or(a.confidence = 'guess') as guessed,
      max(a.at) as last_at,
      (array_agg(a.confidence order by a.at desc))[1] as last_confidence,
      max(a.at) filter (where not a.ok) as last_wrong
    from a group by a.question_id
  ), r as (
    select g.*, (select count(distinct (a.at at time zone 'Asia/Dhaka')::date)::int from a
        where a.question_id = g.question_id and a.ok and a.confidence is distinct from 'guess'
          and (g.last_wrong is null or a.at > g.last_wrong)) as streak
    from g where g.wrong > 0 or g.guessed
  )
  select r.question_id, q.topic_id, v.difficulty,
    case when r.streak >= 4 then 'mastered' when r.streak >= 2 then 'reviewing' else 'learning' end,
    r.wrong, r.streak,
    (r.last_at at time zone 'Asia/Dhaka')::date + greatest(1,
      (case r.streak when 0 then 1 when 1 then 3 when 2 then 7 when 3 then 14 else 30 end)
      / (case when r.last_confidence = 'unsure' then 2 else 1 end)),
    (now() at time zone 'Asia/Dhaka')::date
  from r
  join public.questions q on q.id = r.question_id and q.status = 'published'
  join public.question_versions v on v.id = q.current_version_id
$$;

create function public.create_revision_session(p_kind text, p_topics uuid[] default null, p_count int default 20) returns uuid
language plpgsql security definer set search_path = '' as
$$
declare sid uuid; n int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_kind not in ('due','repeated','hard','all') or p_count < 1 or p_count > 100 then raise exception 'Invalid option'; end if;
  if (select count(*) from public.sessions where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 60 then raise exception 'Too many tests in one hour'; end if;
  insert into public.sessions(user_id, mode) values (auth.uid(), 'tutor') returning id into sid;
  insert into public.session_questions(session_id, position, question_id, version_id)
  select sid, row_number() over (order by x.due, x.wrong desc, x.id), x.id, x.vid
  from (
    select q.id, q.current_version_id as vid, r.due, r.wrong
    from public.my_revision() r join public.questions q on q.id = r.question_id
    where (p_topics is null or r.topic_id = any(p_topics))
      and (p_kind = 'all' or (p_kind = 'due' and r.due <= r.today) or (p_kind = 'repeated' and r.wrong >= 2) or (p_kind = 'hard' and r.difficulty = 'hard'))
    order by r.due, r.wrong desc, q.id limit p_count
  ) x;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Nothing to revise here yet'; end if;
  return sid;
end $$;

-- Every question the student has got wrong, with the answer they have already been shown.
create function public.my_notebook() returns table(question_id uuid, subject text, chapter text, topic text, stimulus text, stem text,
  statements jsonb, options jsonb, correct int, explanation text, wrong int, state text, note text)
language sql stable security definer set search_path = '' as
$$
  select r.question_id, su.name, c.name, t.name, v.stimulus, v.stem, v.statements, v.options, v.correct::int, v.explanation, r.wrong, r.state, n.note
  from public.my_revision() r
  join lateral (
    select sq.version_id from public.session_questions sq join public.sessions s on s.id = sq.session_id
    where s.user_id = auth.uid() and sq.question_id = r.question_id and sq.selected is not null
      and (s.mode = 'tutor' or s.finished_at is not null or s.deadline < now())
    order by sq.answered_at desc limit 1
  ) last on true
  join public.question_versions v on v.id = last.version_id
  join public.topics t on t.id = r.topic_id
  join public.chapters c on c.id = t.chapter_id
  join public.subjects su on su.id = c.subject_id
  left join public.question_notes n on n.question_id = r.question_id and n.user_id = auth.uid()
  where r.wrong > 0
  order by su.name, c.position, t.position, r.wrong desc
  limit 300
$$;

revoke execute on function public.set_confidence(uuid,int,text), public.my_revision(), public.create_revision_session(text,uuid[],int), public.my_notebook() from public, anon;
grant execute on function public.set_confidence(uuid,int,text), public.my_revision(), public.create_revision_session(text,uuid[],int), public.my_notebook() to authenticated;
