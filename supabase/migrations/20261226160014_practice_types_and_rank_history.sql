-- Practice can pick question types and keep the bank's order; students can see how their match rating moved.
do $do$
declare def text; pairs text[]; i int := 1;
begin
  select pg_get_functiondef(oid) into strict def from pg_proc where pronamespace = 'public'::regnamespace and proname = 'create_session';
  pairs := array[
    'p_subtopics uuid[] DEFAULT NULL::uuid[])', 'p_subtopics uuid[] DEFAULT NULL::uuid[], p_types text[] DEFAULT NULL::text[], p_order text DEFAULT ''random''::text)',
    'and (p_years is null or v.year = any(p_years))', 'and (p_years is null or v.year = any(p_years))
      and (p_types is null or case when jsonb_array_length(to_jsonb(v.statements)) > 0 then ''statements'' when coalesce(v.stimulus, '''') <> '''' then ''passage'' else ''single'' end = any(p_types))',
    'random() as r from pool group by g', 'case when p_order = ''oldest'' then extract(epoch from min(created_at))::float8 else random() end as r from pool group by g'];
  while i < array_length(pairs, 1) loop
    if position(pairs[i] in def) = 0 then raise exception 'create_session changed: %', pairs[i]; end if;
    def := replace(def, pairs[i], pairs[i + 1]); i := i + 2;
  end loop;
  drop function public.create_session(uuid[], text, text[], integer, text, text[], integer[], uuid[]);
  execute def;
end $do$;
revoke all on function public.create_session(uuid[], text, text[], integer, text, text[], integer[], uuid[], text[], text) from public, anon, authenticated;
grant execute on function public.create_session(uuid[], text, text[], integer, text, text[], integer[], uuid[], text[], text) to authenticated;

-- Ratings after each ranked match, and the best one. A season's first five matches are placement, so they set no best.
create function public.my_rank_history() returns jsonb language plpgsql stable security definer set search_path = '' as
$$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  return (
    with e as (
      select after, at, id, row_number() over (partition by date_trunc('quarter', at at time zone 'Asia/Dhaka') order by at, id) as n
      from public.rating_events where user_id = auth.uid()
    )
    select jsonb_build_object(
      'best', (select jsonb_build_object('rating', after, 'at', at) from e where n >= 5 order by after desc, at limit 1),
      'points', (select coalesce(jsonb_agg(jsonb_build_object('rating', after, 'at', at) order by at, id), '[]') from (select * from e order by at desc, id desc limit 30) x)));
end $$;
revoke all on function public.my_rank_history() from public, anon, authenticated;
grant execute on function public.my_rank_history() to authenticated;
