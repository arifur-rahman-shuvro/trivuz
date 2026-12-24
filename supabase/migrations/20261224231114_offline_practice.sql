alter table public.sessions add column offline boolean not null default false;
-- Which question versions each student has downloaded: only those can be sent back as offline answers.
create table public.offline_issued (
  user_id uuid not null references public.profiles(id) on delete cascade,
  version_id uuid not null references public.question_versions(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, version_id)
);
create table public.offline_synced (
  user_id uuid not null references public.profiles(id) on delete cascade,
  id uuid not null,
  at timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.offline_downloads (
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index on public.offline_downloads (user_id, at);
alter table public.offline_issued enable row level security;
alter table public.offline_synced enable row level security;
alter table public.offline_downloads enable row level security;
revoke all on public.offline_issued, public.offline_synced, public.offline_downloads from anon, authenticated;

create function public.offline_pack(p_limit int default 100) returns jsonb language plpgsql security definer set search_path = '' as
$$
declare uid uuid := auth.uid(); out jsonb; n int := least(greatest(coalesce(p_limit, 100), 1), 200);
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if exists (select 1 from public.profiles where id = uid and suspended_at is not null) then raise exception 'This account is suspended'; end if;
  if exists (select 1 from public.sessions where user_id = uid and mode = 'timed' and finished_at is null and deadline > now()) then
    raise exception 'Finish your running test before downloading'; end if;
  perform pg_advisory_xact_lock(hashtext('offline:' || uid::text));
  if (select count(*) from public.offline_downloads where user_id = uid and at > now() - interval '1 day') >= 5 then
    raise exception 'You can download 5 times a day. Try again tomorrow.'; end if;

  with due as (select r.question_id from public.my_revision() r where r.due <= r.today and r.state <> 'mastered'),
  picked as (
    select q.id, v.id as vid, v.stimulus, v.stem, v.statements, v.options, v.correct, v.explanation, v.option_explanations, v.difficulty,
      t.name as topic, c.name as chapter, s.name as subject,
      exists (select 1 from public.bookmarks b where b.user_id = uid and b.question_id = q.id) as bookmarked,
      exists (select 1 from due d where d.question_id = q.id) as due
    from public.questions q
    join public.question_versions v on v.id = q.current_version_id
    join public.topics t on t.id = q.topic_id join public.chapters c on c.id = t.chapter_id join public.subjects s on s.id = c.subject_id
    where q.status = 'published'
      and (s.id in (select public.my_subject_ids()) or exists (select 1 from public.bookmarks b where b.user_id = uid and b.question_id = q.id) or q.id in (select question_id from due))
      -- Never hand out a tournament paper's answers before its round is over.
      and not exists (select 1 from public.exam_questions x join public.exams e on e.id = x.exam_id join public.tournament_players p on p.tournament_id = e.tournament_id
        where x.question_id = q.id and p.user_id = uid and e.release_at > now() and e.opens_at <= now())
    order by 15 desc, 14 desc, random()
    limit n
  ), noted as (
    insert into public.offline_issued(user_id, version_id) select uid, vid from picked
    on conflict (user_id, version_id) do update set at = now()
  )
  select coalesce(jsonb_agg(jsonb_build_object('question_id', id, 'version_id', vid, 'stimulus', stimulus, 'stem', stem, 'statements', statements, 'options', options,
    'correct', correct, 'explanation', explanation, 'option_explanations', option_explanations, 'difficulty', difficulty, 'topic', topic, 'chapter', chapter, 'subject', subject,
    'bookmarked', bookmarked, 'due', due)), '[]') into out from picked;

  if jsonb_array_length(out) = 0 then raise exception 'No questions to download yet'; end if;
  insert into public.offline_downloads(user_id) values (uid);
  return jsonb_build_object('at', now(), 'questions', out);
end $$;

-- Safe to send twice: each answer carries its own id. Answers are added to history and never overwrite anything.
create function public.sync_offline(p_items jsonb) returns jsonb language plpgsql security definer set search_path = '' as
$$
declare uid uuid := auth.uid(); x record; sid uuid; pos int := 0; skipped int := 0; first_at timestamptz; last_at timestamptz; seen uuid[] := '{}';
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 200 then raise exception 'Invalid data'; end if;
  perform pg_advisory_xact_lock(hashtext('offline:' || uid::text));
  for x in
    select (e->>'id')::uuid as id, (e->>'version_id')::uuid as vid, (e->>'selected')::int as selected,
      least(greatest(coalesce((e->>'seconds')::int, 0), 0), 600) as seconds, (e->>'at')::timestamptz as at
    from jsonb_array_elements(p_items) e order by (e->>'at')::timestamptz
  loop
    if x.id is null or x.at is null or exists (select 1 from public.offline_synced where user_id = uid and id = x.id) then continue; end if;
    declare v record;
    begin
      select w.question_id, jsonb_array_length(to_jsonb(w.options)) as n, i.at as issued into v
      from public.offline_issued i join public.question_versions w on w.id = i.version_id
      where i.user_id = uid and i.version_id = x.vid and i.at > now() - interval '30 days';
      if not found or x.selected is null or x.selected < 0 or x.selected >= v.n or v.question_id = any(seen) then skipped := skipped + 1; continue; end if;
      -- The phone's clock is not trusted beyond the window between download and now.
      x.at := least(x.at, now());
      if x.at < now() - interval '30 days' then x.at := now() - interval '30 days'; end if;
      if sid is null then
        insert into public.sessions(user_id, mode, created_at, finished_at, offline) values (uid, 'tutor', x.at, x.at, true) returning id into sid;
        first_at := x.at;
      end if;
      pos := pos + 1; last_at := x.at; seen := seen || v.question_id;
      insert into public.session_questions(session_id, position, question_id, version_id, selected, answered_at, seconds)
      values (sid, pos, v.question_id, x.vid, x.selected, x.at, x.seconds);
      insert into public.offline_synced(user_id, id) values (uid, x.id);
    end;
  end loop;
  if sid is not null then update public.sessions set finished_at = last_at where id = sid; end if;
  return jsonb_build_object('saved', pos, 'skipped', skipped);
end $$;

revoke execute on function public.offline_pack(int), public.sync_offline(jsonb) from public, anon, authenticated;
grant execute on function public.offline_pack(int), public.sync_offline(jsonb) to authenticated;

-- Downloaded questions show their answers on the phone, so offline work earns no XP and does not rank.
do $do$
declare f text; def text; fixed text; old text; new text;
begin
  for f, old, new in select * from (values
    ('public.my_progression()', 'where s.user_id = uid and not sq.xp_done', 'where s.user_id = uid and not s.offline and not sq.xp_done'),
    ('public.my_progression()', 's.finished_at is not null and s.exam_id is null', 's.finished_at is not null and not s.offline and s.exam_id is null'),
    ('public.my_progression()', 'where y.user_id = uid and x.selected is not null and x.seconds >=', 'where y.user_id = uid and not y.offline and x.selected is not null and x.seconds >='),
    ('public.my_progression()', E'where s.user_id = uid\n    ), latest', E'where s.user_id = uid and not s.offline\n    ), latest'),
    ('public.my_quests()', 'where s.user_id = uid and sq.selected is not null and sq.seconds >= 2', 'where s.user_id = uid and not s.offline and sq.selected is not null and sq.seconds >= 2'),
    ('public.leaderboard(text,text,text,uuid,uuid)', 'and sq.selected is not null and sq.seconds >= 2', 'and not s.offline and sq.selected is not null and sq.seconds >= 2')
  ) z loop
    def := pg_get_functiondef(f::regprocedure);
    fixed := replace(def, old, new);
    if fixed = def then raise exception '% changed: %', f, old; end if;
    execute fixed;
  end loop;
end $do$;
