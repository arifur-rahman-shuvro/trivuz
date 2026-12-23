alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student','editor','reviewer','exam_manager','support','admin'));
alter table public.profiles add column suspended_at timestamptz, add column suspended_reason text check (char_length(suspended_reason) <= 200);
grant select (suspended_at, suspended_reason) on public.profiles to authenticated;

-- What each role may do. Keep in step with lib/roles.ts.
create function public.can(p_perm text) returns boolean language sql stable security definer set search_path = '' as
$$
  select coalesce((select case role
      when 'admin' then true
      when 'editor' then p_perm in ('content','staff')
      when 'reviewer' then p_perm in ('content','review','staff')
      when 'exam_manager' then p_perm in ('exams','staff')
      when 'support' then p_perm in ('users','staff')
      else false end
    from public.profiles where id = auth.uid() and suspended_at is null), false)
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and suspended_at is null) $$;

alter table public.questions
  add column reviewed_by uuid references public.profiles(id) on delete set null,
  add column reviewed_at timestamptz,
  add column review_note text check (char_length(review_note) <= 500);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  target text not null,
  target_id text,
  detail jsonb,
  at timestamptz not null default now()
);
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 80),
  body text not null default '' check (char_length(body) <= 500),
  level text check (level in ('SSC','HSC')),
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.feature_flags (key text primary key, enabled boolean not null default true);
insert into public.feature_flags(key) values ('exams'), ('daily_challenge');

alter table public.audit_log enable row level security;
alter table public.announcements enable row level security;
alter table public.feature_flags enable row level security;
revoke all on public.audit_log, public.announcements, public.feature_flags from anon, authenticated;
grant select on public.audit_log, public.announcements, public.feature_flags to authenticated;
grant insert, delete on public.announcements to authenticated;
grant update (enabled) on public.feature_flags to authenticated;
create policy read_audit on public.audit_log for select to authenticated using ((select public.is_admin()));
create policy read_announcements on public.announcements for select to authenticated using (ends_at is null or ends_at > now() or (select public.is_admin()));
create policy add_announcements on public.announcements for insert to authenticated with check ((select public.is_admin()));
create policy remove_announcements on public.announcements for delete to authenticated using ((select public.is_admin()));
create policy read_flags on public.feature_flags for select to authenticated using (true);
create policy set_flags on public.feature_flags for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Staff changes are recorded by the database itself; nothing in the app can edit this log.
create function public.write_audit() returns trigger language plpgsql security definer set search_path = '' as
$$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end; n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end; r jsonb; d jsonb;
begin
  r := coalesce(n, o);
  if auth.uid() is null then return null; end if;
  if tg_table_name = 'profiles' then
    if (o->>'role') is not distinct from (n->>'role') and (o->>'suspended_at') is not distinct from (n->>'suspended_at') then return null; end if;
    d := jsonb_build_object('name', r->>'display_name', 'role', n->>'role', 'was', o->>'role', 'suspended', n->>'suspended_at' is not null, 'reason', n->>'suspended_reason');
  elsif tg_table_name = 'questions' then
    if tg_op = 'UPDATE' and (o->>'status') = (n->>'status') and (o->>'current_version_id') = (n->>'current_version_id') and (o->>'review_note') is not distinct from (n->>'review_note') then return null; end if;
    d := jsonb_build_object('status', n->>'status', 'was', o->>'status', 'edited', (o->>'current_version_id') is distinct from (n->>'current_version_id'), 'note', n->>'review_note');
  else
    d := jsonb_build_object('name', coalesce(r->>'name', r->>'title', r->>'key'), 'status', n->>'status', 'enabled', n->>'enabled');
  end if;
  insert into public.audit_log(actor, action, target, target_id, detail) values (auth.uid(), lower(tg_op), tg_table_name, coalesce(r->>'id', r->>'key'), jsonb_strip_nulls(d));
  return null;
end $$;
create trigger audit after insert or update or delete on public.subjects for each row execute function public.write_audit();
create trigger audit after insert or update or delete on public.chapters for each row execute function public.write_audit();
create trigger audit after insert or update or delete on public.topics for each row execute function public.write_audit();
create trigger audit after insert or update or delete on public.questions for each row execute function public.write_audit();
create trigger audit after insert or update or delete on public.exams for each row execute function public.write_audit();
create trigger audit after insert or delete on public.announcements for each row execute function public.write_audit();
create trigger audit after update on public.feature_flags for each row execute function public.write_audit();
create trigger audit after update on public.profiles for each row execute function public.write_audit();

-- Suspended students cannot start or answer; switched-off features cannot be started.
create function public.guard_session() returns trigger language plpgsql security definer set search_path = '' as
$$
declare uid uuid;
begin
  if tg_table_name = 'sessions' then
    uid := new.user_id;
    if new.exam_id is not null and not (select enabled from public.feature_flags where key = 'exams') then raise exception 'Exams are switched off for now'; end if;
  else
    select user_id into uid from public.sessions where id = new.session_id;
  end if;
  if exists (select 1 from public.profiles where id = uid and suspended_at is not null) then raise exception 'Your account is suspended'; end if;
  return new;
end $$;
create trigger guard before insert on public.sessions for each row execute function public.guard_session();
create trigger guard before update of selected on public.session_questions for each row execute function public.guard_session();
create function public.guard_daily() returns trigger language plpgsql security definer set search_path = '' as
$$
begin
  if not (select enabled from public.feature_flags where key = 'daily_challenge') then raise exception 'The daily challenge is switched off for now'; end if;
  return new;
end $$;
create trigger guard_daily before insert or update of daily_date on public.sessions for each row when (new.daily_date is not null) execute function public.guard_daily();

do $do$
declare f text; def text; fixed text; gate constant text := $q$if not public.is_admin() then raise exception 'Admin only'; end if;$q$;
begin
  foreach f in array array['public.admin_import_questions(jsonb,boolean,boolean)','public.admin_update_question(uuid,jsonb)','public.admin_create_exam(jsonb)'] loop
    def := pg_get_functiondef(f::regprocedure);
    fixed := replace(def, gate, case
      when f like '%import%' then $q$if not public.can('content') then raise exception 'Admin only'; end if;
  if not public.can('review') then p_publish := false; end if;$q$
      when f like '%update%' then $q$if not public.can('content') then raise exception 'Admin only'; end if;
  if not public.can('review') and exists (select 1 from public.questions where id = p_question and status <> 'draft') then raise exception 'Editors can change drafts only'; end if;$q$
      else $q$if not public.can('exams') then raise exception 'Admin only'; end if;$q$ end);
    if fixed = def then raise exception '% changed', f; end if;
    execute fixed;
  end loop;
  def := pg_get_functiondef('public.delete_my_account(text)'::regprocedure);
  fixed := replace(def, 'if public.is_admin() then', $q$if exists (select 1 from public.profiles where id = auth.uid() and role <> 'student') then$q$);
  if fixed = def then raise exception 'delete_my_account changed'; end if;
  execute fixed;
end $do$;

alter policy admin_ins_subjects on public.subjects with check ((select public.can('content')));
alter policy admin_upd_subjects on public.subjects using ((select public.can('content'))) with check ((select public.can('content')));
alter policy admin_ins_chapters on public.chapters with check ((select public.can('content')));
alter policy admin_upd_chapters on public.chapters using ((select public.can('content'))) with check ((select public.can('content')));
alter policy admin_ins_topics on public.topics with check ((select public.can('content')));
alter policy admin_upd_topics on public.topics using ((select public.can('content'))) with check ((select public.can('content')));
alter policy admin_read_questions on public.questions using ((select public.can('content')));
alter policy admin_update_questions on public.questions using ((select public.can('review'))) with check ((select public.can('review')));
alter policy admin_read_versions on public.question_versions using ((select public.can('content')));
alter policy admin_read_reports on public.question_reports using ((select public.can('content')));
alter policy admin_update_reports on public.question_reports using ((select public.can('review'))) with check ((select public.can('review')));
alter policy read_exams on public.exams using (status = 'published' or (select public.can('exams')));
alter policy admin_update_exams on public.exams using ((select public.can('exams'))) with check ((select public.can('exams')));
alter policy admin_upload_question_images on storage.objects with check (bucket_id = 'question-images' and (select public.can('content')));

create function public.admin_review(p_ids uuid[], p_action text, p_note text default null) returns int
language plpgsql security definer set search_path = '' as
$$
declare n int;
begin
  if not public.can('review') then raise exception 'You cannot review questions'; end if;
  if p_action not in ('publish','reject','unpublish','archive') then raise exception 'Unknown action'; end if;
  if p_action = 'reject' and coalesce(trim(p_note), '') = '' then raise exception 'Say what needs fixing'; end if;
  update public.questions set
    status = case p_action when 'publish' then 'published' when 'archive' then 'archived' else 'draft' end,
    review_note = case when p_action = 'reject' then trim(p_note) when p_action = 'publish' then null else review_note end,
    reviewed_by = auth.uid(), reviewed_at = now()
  where id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;

create function public.admin_users(p_search text default '') returns table(id uuid, display_name text, email text, role text, level text,
  created_at timestamptz, last_active timestamptz, answered int, suspended_at timestamptz, suspended_reason text)
language plpgsql stable security definer set search_path = '' as
$$
begin
  if not public.can('users') then raise exception 'You cannot see users'; end if;
  return query
    select p.id, p.display_name, u.email::text, p.role, p.level, p.created_at,
      (select max(sq.answered_at) from public.session_questions sq join public.sessions s on s.id = sq.session_id where s.user_id = p.id),
      (select count(sq.selected)::int from public.session_questions sq join public.sessions s on s.id = sq.session_id where s.user_id = p.id),
      p.suspended_at, p.suspended_reason
    from public.profiles p join auth.users u on u.id = p.id
    where coalesce(trim(p_search), '') = '' or strpos(lower(p.display_name), lower(trim(p_search))) > 0 or strpos(lower(u.email), lower(trim(p_search))) > 0
    order by p.created_at desc limit 100;
end $$;

create function public.admin_set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as
$$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own role'; end if;
  update public.profiles set role = p_role where id = p_user;
end $$;

create function public.admin_set_suspended(p_user uuid, p_suspended boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as
$$
begin
  if not public.can('users') then raise exception 'You cannot suspend accounts'; end if;
  if p_user = auth.uid() then raise exception 'You cannot suspend yourself'; end if;
  if not public.is_admin() and (select role from public.profiles where id = p_user) <> 'student' then raise exception 'Only an admin can suspend staff'; end if;
  if p_suspended and coalesce(trim(p_reason), '') = '' then raise exception 'Give a reason'; end if;
  update public.profiles set suspended_at = case when p_suspended then now() end, suspended_reason = case when p_suspended then trim(p_reason) end where id = p_user;
end $$;

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as
$$
declare res jsonb; today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if not public.can('staff') then raise exception 'Staff only'; end if;
  with a as (
    select s.user_id, sq.question_id, sq.version_id, sq.selected, (coalesce(sq.answered_at, s.created_at) at time zone 'Asia/Dhaka')::date as day
    from public.session_questions sq join public.sessions s on s.id = sq.session_id where sq.selected is not null
  ), per_option as (
    select a.version_id, a.selected, count(*)::int as n from a group by 1, 2
  ), per_version as (
    select p.version_id, sum(p.n)::int as total, coalesce(max(p.n) filter (where p.selected = v.correct), 0)::int as right_n,
      coalesce(max(p.n) filter (where p.selected <> v.correct), 0)::int as top_wrong
    from per_option p join public.question_versions v on v.id = p.version_id group by 1
  )
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'new_users', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'active_today', (select count(distinct user_id) from a where day = today),
    'active_week', (select count(distinct user_id) from a where day > today - 7),
    'answers', (select jsonb_agg(jsonb_build_object('day', d::date, 'n', (select count(*) from a where a.day = d::date)) order by d) from generate_series(today - 13, today, interval '1 day') d),
    'published', (select count(*) from public.questions where status = 'published'),
    'drafts', (select count(*) from public.questions where status = 'draft'),
    'archived', (select count(*) from public.questions where status = 'archived'),
    'reports', (select count(*) from public.question_reports where status = 'open'),
    'exams', (select count(*) from public.exams where status = 'published'),
    'thin_topics', (select coalesce(jsonb_agg(x), '[]') from (
        select t.id, su.level || ' · ' || su.name || ' · ' || t.name as name, count(q.id)::int as n
        from public.topics t join public.chapters c on c.id = t.chapter_id join public.subjects su on su.id = c.subject_id
        left join public.questions q on q.topic_id = t.id and q.status = 'published'
        group by t.id, su.level, su.name, t.name having count(q.id) < 10 order by count(q.id), 2 limit 8) x),
    'weak_questions', (select coalesce(jsonb_agg(x), '[]') from (
        select q.id, q.topic_id, left(v.stem, 90) as stem, p.total, round(100.0 * p.right_n / p.total)::int as percent, p.top_wrong > p.right_n as check_key
        from per_version p join public.questions q on q.current_version_id = p.version_id join public.question_versions v on v.id = p.version_id
        where p.total >= 10 and p.right_n * 2 < p.total order by (p.top_wrong > p.right_n) desc, p.right_n::numeric / p.total limit 8) x),
    'duplicates', (select coalesce(jsonb_agg(x), '[]') from (
        select min(q.topic_id::text) as topic_id, left(min(v.stem), 90) as stem, count(*)::int as n
        from public.questions q join public.question_versions v on v.id = q.current_version_id
        where q.status <> 'archived' and public.can('content')
        group by lower(regexp_replace(v.stem, '\W+', '', 'g')), coalesce(v.stimulus, '') having count(*) > 1 limit 8) x)
  ) into res;
  return res;
end $$;

revoke execute on function public.write_audit(), public.guard_session(), public.guard_daily() from public, anon, authenticated;
revoke execute on function public.can(text), public.admin_review(uuid[],text,text), public.admin_users(text), public.admin_set_role(uuid,text), public.admin_set_suspended(uuid,boolean,text), public.admin_overview() from public, anon;
grant execute on function public.can(text), public.admin_review(uuid[],text,text), public.admin_users(text), public.admin_set_role(uuid,text), public.admin_set_suspended(uuid,boolean,text), public.admin_overview() to authenticated;
