do $do$
declare def text; fixed text; old text; new text;
begin
  for old, new in select * from (values
    (E'where y.user_id = uid and x.selected is not null\n  ), runs', E'where y.user_id = uid and not y.offline and x.selected is not null\n  ), runs'),
    ('where y.user_id = uid and x.selected is not null and (x.answered_at', 'where y.user_id = uid and not y.offline and x.selected is not null and (x.answered_at')
  ) z loop
    def := pg_get_functiondef('public.my_progression()'::regprocedure);
    fixed := replace(def, old, new);
    if fixed = def then raise exception 'my_progression changed: %', old; end if;
    execute fixed;
  end loop;
end $do$;
