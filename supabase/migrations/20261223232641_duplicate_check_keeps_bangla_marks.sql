-- "\W" treats Bangla vowel signs as punctuation; strip only spaces and punctuation.
do $do$
declare def text := pg_get_functiondef('public.admin_overview()'::regprocedure); fixed text;
begin
  fixed := replace(def, $q$'\W+'$q$, $q$'[[:space:][:punct:]।]+'$q$);
  if fixed = def then raise exception 'admin_overview changed'; end if;
  execute fixed;
end $do$;
