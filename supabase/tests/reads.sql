-- Read requests must not move tournaments or matches along. "PASSED" means OK.
do $t$
declare bad text;
begin
  select string_agg(proname, ', ') into bad from pg_proc where pronamespace = 'public'::regnamespace
    and proname in ('admin_tournaments','admin_tournament','tournaments_list','tournament_view','arena_home')
    and prosrc ~* '(tick_tournaments|finalize_match)';
  if bad is not null then raise exception 'reads change state: %', bad; end if;
  perform public.tick_tournaments();
  perform public.tick_matches();
  if (select count(*) from cron.job where jobname in ('tick-tournaments','tick-matches')) <> 2 then raise exception 'jobs missing'; end if;
  raise exception 'PASSED';
end $t$;
