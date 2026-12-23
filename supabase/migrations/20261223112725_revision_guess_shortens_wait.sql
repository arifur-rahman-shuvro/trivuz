-- A lucky guess must not push the next review far away: treat it like "unsure" for the wait.
do $do$
declare def text := pg_get_functiondef('public.my_revision()'::regprocedure);
begin
  if position($q$r.last_confidence = 'unsure'$q$ in def) = 0 then raise exception 'my_revision changed'; end if;
  execute replace(def, $q$r.last_confidence = 'unsure'$q$, $q$r.last_confidence in ('unsure','guess')$q$);
end $do$;
