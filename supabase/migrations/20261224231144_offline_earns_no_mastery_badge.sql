do $do$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.my_progression()'::regprocedure);
  fixed := replace(def, 'latest as (select question_id, correct from public.my_last_results()),',
    'latest as (select distinct on (question_id) question_id, ok as correct from a where ok is not null order by question_id, answered_at desc),');
  if fixed = def then raise exception 'my_progression changed'; end if;
  execute fixed;
end $do$;
