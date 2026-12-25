-- Two newer tables kept the default table privileges. Row security already blocked reads and writes,
-- but TRUNCATE is not covered by row security.
revoke all on public.notification_rules, public.player_reports from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- App errors and very slow loads, reported by the app itself.
create table public.client_errors (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('error','slow')),
  message text not null check (char_length(message) <= 500),
  page text not null check (char_length(page) <= 100),
  agent text not null default '' check (char_length(agent) <= 200),
  at timestamptz not null default now()
);
create index client_errors_at on public.client_errors(at);
create index client_errors_user on public.client_errors(user_id, at);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from anon, authenticated;

create function public.log_error(p_kind text, p_message text, p_page text, p_agent text default '') returns void
language plpgsql security definer set search_path = '' as $f$
begin
  if auth.uid() is null then return; end if;
  -- A broken screen can repeat itself; keep only the first few each hour.
  if (select count(*) from public.client_errors where user_id = auth.uid() and at > now() - interval '1 hour') >= 20 then return; end if;
  delete from public.client_errors where at < now() - interval '30 days';
  insert into public.client_errors(user_id, kind, message, page, agent)
  values (auth.uid(), p_kind, left(coalesce(p_message, ''), 500), left(coalesce(p_page, ''), 100), left(coalesce(p_agent, ''), 200));
end $f$;

create function public.admin_errors() returns jsonb language plpgsql stable security definer set search_path = '' as $f$
begin
  if not public.is_admin() then raise exception 'Admin only'; end if;
  return (select coalesce(jsonb_agg(x order by x.last desc), '[]') from (
    select kind, message, page, count(*)::int as times, count(distinct user_id)::int as people, max(at) as last, max(agent) as agent
    from public.client_errors where at > now() - interval '30 days' group by kind, message, page order by max(at) desc limit 100) x);
end $f$;

-- Fair play: many right answers given faster than a question can be read.
create function public.admin_suspicious() returns jsonb language plpgsql stable security definer set search_path = '' as $f$
begin
  if not public.can('users') then raise exception 'Not allowed'; end if;
  return (select coalesce(jsonb_agg(x order by x.fast desc), '[]') from (
    select p.id, p.display_name as name, count(*)::int as answers,
      count(*) filter (where sq.seconds < 2 and sq.selected = v.correct)::int as fast
    from public.session_questions sq
    join public.sessions s on s.id = sq.session_id
    join public.question_versions v on v.id = sq.version_id
    join public.profiles p on p.id = s.user_id
    where sq.selected is not null and sq.answered_at > now() - interval '7 days' and not s.offline
    group by p.id, p.display_name
    having count(*) filter (where sq.seconds < 2 and sq.selected = v.correct) >= 20
    order by 4 desc limit 30) x);
end $f$;

do $g$
declare f text;
begin
  foreach f in array array['log_error(text,text,text,text)','admin_errors()','admin_suspicious()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $g$;
