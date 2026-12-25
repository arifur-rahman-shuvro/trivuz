-- Profile privacy, private photo, guardian consent.
alter table public.profiles
  add column photo_path text,
  add column show_avatar boolean not null default true,
  add column consent_by text check (consent_by in ('self','guardian')),
  add column guardian_name text check (char_length(guardian_name) <= 60),
  add column ranking_blocked boolean not null default false,
  add constraint own_photo_path check (photo_path = id::text || '/photo.jpg');
grant update (photo_path, show_avatar, consent_by, guardian_name) on public.profiles to authenticated;

create function public.stamp_consent() returns trigger language plpgsql set search_path = '' as $f$
begin
  if new.consent_by is distinct from old.consent_by or new.guardian_name is distinct from old.guardian_name then new.consent_at := now(); end if;
  return new;
end $f$;
revoke all on function public.stamp_consent() from public, anon, authenticated;
create trigger stamp_consent before update on public.profiles for each row execute function public.stamp_consent();

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('avatars', 'avatars', false, 204800, array['image/jpeg']);
create policy own_photo_read on storage.objects for select to authenticated using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/photo.jpg');
create policy own_photo_add on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/photo.jpg');
create policy own_photo_change on storage.objects for update to authenticated using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/photo.jpg') with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/photo.jpg');
create policy own_photo_remove on storage.objects for delete to authenticated using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/photo.jpg');

-- Tournament Manager role.
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student','editor','reviewer','exam_manager','tournament_manager','support','admin'));

create or replace function public.can(p_perm text) returns boolean language sql stable security definer set search_path = '' as $f$
  select coalesce((select case role
      when 'admin' then true
      when 'editor' then p_perm in ('content','staff')
      when 'reviewer' then p_perm in ('content','review','staff')
      when 'exam_manager' then p_perm in ('exams','staff')
      when 'tournament_manager' then p_perm in ('tournaments','staff')
      when 'support' then p_perm in ('users','staff')
      else false end
    from public.profiles where id = auth.uid() and suspended_at is null), false)
$f$;

-- Notification management.
create table public.notification_rules (kind text primary key check (char_length(kind) <= 30), enabled boolean not null default true);
alter table public.notification_rules enable row level security;

-- Player (abuse) reports.
create table public.player_reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references public.profiles(id) on delete cascade,
  target uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('name','picture','cheating','other')),
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'open' check (status in ('open','dismissed','actioned')),
  created_at timestamptz not null default now()
);
create unique index one_open_report on public.player_reports(reporter, target) where status = 'open';
create index player_reports_target on public.player_reports(target);
alter table public.player_reports enable row level security;

create function public.report_player(p_target uuid, p_reason text, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $f$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if p_target = uid then raise exception 'You cannot report yourself'; end if;
  if not exists (select 1 from public.profiles where id = p_target) then raise exception 'Player not found'; end if;
  perform pg_advisory_xact_lock(hashtext('report:' || uid::text));
  if (select count(*) from public.player_reports where reporter = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You have sent many reports today. Try again tomorrow.'; end if;
  insert into public.player_reports(reporter, target, reason, note) values (uid, p_target, p_reason, coalesce(trim(p_note), ''))
  on conflict (reporter, target) where status = 'open' do nothing;
end $f$;

create function public.admin_players() returns jsonb language plpgsql stable security definer set search_path = '' as $f$
begin
  if not public.can('users') then raise exception 'Not allowed'; end if;
  return jsonb_build_object(
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'target', r.target, 'name', t.display_name, 'avatar', t.avatar, 'reason', r.reason, 'note', r.note, 'by', f.display_name, 'at', r.created_at) order by r.created_at), '[]')
      from public.player_reports r join public.profiles t on t.id = r.target join public.profiles f on f.id = r.reporter where r.status = 'open'),
    'hidden', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', display_name) order by display_name), '[]') from public.profiles where ranking_blocked),
    'ranked', (select coalesce(jsonb_agg(x order by x.xp desc), '[]') from (
      select p.id, p.display_name as name, coalesce((select sum(amount) from public.xp_events e where e.user_id = p.id), 0) as xp
      from public.profiles p where p.leaderboard and p.role = 'student' and not p.ranking_blocked and p.suspended_at is null order by 3 desc limit 30) x));
end $f$;

create function public.admin_player(p_user uuid, p_action text) returns void language plpgsql security definer set search_path = '' as $f$
declare who text;
begin
  if not public.can('users') then raise exception 'Not allowed'; end if;
  select display_name into who from public.profiles where id = p_user and (role = 'student' or public.is_admin());
  if not found then raise exception 'Student not found'; end if;
  if p_action = 'hide' then update public.profiles set ranking_blocked = true where id = p_user;
  elsif p_action = 'show' then update public.profiles set ranking_blocked = false where id = p_user;
  elsif p_action = 'reset' then update public.profiles set display_name = 'Student', avatar = null where id = p_user;
  elsif p_action <> 'dismiss' then raise exception 'Unknown action';
  end if;
  if p_action <> 'show' then
    update public.player_reports set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end where target = p_user and status = 'open';
  end if;
  insert into public.audit_log(actor, action, target, target_id, detail)
  values (auth.uid(), p_action, 'players', p_user::text, jsonb_build_object('name', who));
end $f$;

create function public.admin_notifications() returns jsonb language plpgsql stable security definer set search_path = '' as $f$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  return jsonb_build_object(
    'subscribers', (select count(distinct user_id) from public.push_subscriptions),
    'off', (select coalesce(jsonb_agg(kind), '[]') from public.notification_rules where not enabled),
    'stats', (select coalesce(jsonb_object_agg(kind, jsonb_build_object('sent', sent, 'read', read)), '{}') from (
      select kind, count(*) as sent, count(read_at) as read from public.notifications where created_at > now() - interval '7 days' group by kind) x));
end $f$;

create function public.admin_set_notification(p_kind text, p_enabled boolean) returns void language plpgsql security definer set search_path = '' as $f$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  insert into public.notification_rules(kind, enabled) values (p_kind, p_enabled) on conflict (kind) do update set enabled = excluded.enabled;
  insert into public.audit_log(actor, action, target, target_id, detail)
  values (auth.uid(), 'update', 'notification_rules', p_kind, jsonb_build_object('name', p_kind, 'enabled', p_enabled));
end $f$;

-- Question source management.
create function public.admin_sources() returns jsonb language plpgsql stable security definer set search_path = '' as $f$
begin
  if not public.can('content') then raise exception 'Not allowed'; end if;
  return (select coalesce(jsonb_agg(x order by x.n desc, x.source), '[]') from (
    select coalesce(v.source, '') as source, count(*)::int as n, count(*) filter (where q.status = 'published')::int as published
    from public.questions q join public.question_versions v on v.id = q.current_version_id where q.status <> 'archived' group by 1) x);
end $f$;

create function public.admin_rename_source(p_old text, p_new text) returns int language plpgsql security definer set search_path = '' as $f$
declare n int;
begin
  if not public.can('review') then raise exception 'Only a reviewer can rename sources'; end if;
  if char_length(coalesce(trim(p_new), '')) not between 1 and 200 then raise exception 'Give a source name'; end if;
  update public.question_versions set source = trim(p_new) where coalesce(source, '') = p_old;
  get diagnostics n = row_count;
  insert into public.audit_log(actor, action, target, target_id, detail)
  values (auth.uid(), 'update', 'sources', p_old, jsonb_build_object('name', trim(p_new)));
  return n;
end $f$;

do $g$
declare f text;
begin
  foreach f in array array['report_player(uuid,text,text)','admin_players()','admin_player(uuid,text)','admin_notifications()','admin_set_notification(text,boolean)','admin_sources()','admin_rename_source(text,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $g$;

-- Patch existing functions; each replacement must change something.
do $p$
declare
  patch record; def text; next text;
begin
  for patch in select * from (values
    ('admin_tournaments', $$can('exams')$$, $$can('tournaments')$$),
    ('admin_close_dispute', $$can('exams')$$, $$can('tournaments')$$),
    ('admin_save_tournament', $$can('exams')$$, $$can('tournaments')$$),
    ('admin_tournament', $$can('exams')$$, $$can('tournaments')$$),
    ('tournament_view', $$can('exams')$$, $$can('tournaments')$$),
    ('tournament_view', $$'avatar', f.avatar,$$, $$'avatar', case when p.user_id = uid or f.show_avatar then f.avatar end, 'pid', p.user_id,$$),
    ('match_state', $$'avatar', case when p.user_id = uid or pr.leaderboard then pr.avatar end,$$, $$'avatar', case when p.user_id = uid or (pr.leaderboard and pr.show_avatar) then pr.avatar end, 'pid', p.user_id,$$),
    ('leaderboard', $$select p.id, p.display_name, p.avatar,$$, $$select p.id, p.display_name, case when p.id = uid or p.show_avatar then p.avatar end as avatar,$$),
    ('leaderboard', $$(p.leaderboard and p.role = 'student') as listed$$, $$(p.leaderboard and p.role = 'student' and not p.ranking_blocked) as listed$$),
    ('leaderboard', $$'me', id = uid)$$, $$'me', id = uid, 'pid', id)$$),
    ('my_notifications', $$where not off ? n.kind$$, $$where not off ? n.kind and not exists (select 1 from public.notification_rules nr where nr.kind = n.kind and not nr.enabled)$$)
  ) as t(fn, old, new) loop
    select pg_get_functiondef(oid) into def from pg_proc where pronamespace = 'public'::regnamespace and proname = patch.fn;
    next := replace(def, patch.old, patch.new);
    if next = def then raise exception 'Nothing to replace in % (%)', patch.fn, patch.old; end if;
    execute next;
  end loop;
end $p$;
