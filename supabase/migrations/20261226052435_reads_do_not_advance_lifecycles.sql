-- Opening a page no longer advances tournaments or closes matches; scheduled jobs do that.
do $do$
declare f text; def text; new text;
begin
  foreach f in array array['admin_tournaments','admin_tournament','tournaments_list','tournament_view','arena_home'] loop
    select pg_get_functiondef(oid) into strict def from pg_proc where pronamespace = 'public'::regnamespace and proname = f;
    new := regexp_replace(def, 'perform public\.tick_tournaments\(\);|perform public\.finalize_match\(m\.id\) from[^;]*;', '');
    if new = def then raise exception '% changed', f; end if;
    execute new;
  end loop;
end $do$;

create function public.tick_matches() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.finalize_match(m.id) from public.matches m
  where m.status = 'live' and m.starts_at + make_interval(secs => m.total * (m.seconds + m.gap)) <= now();
end $$;
revoke all on function public.tick_matches() from public, anon, authenticated;
select cron.schedule('tick-matches', '* * * * *', 'select public.tick_matches()');
