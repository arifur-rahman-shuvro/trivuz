-- Delete chosen questions, and say which block and question each import problem belongs to.

-- Same rule as deleting curriculum: a question in a past test, exam or match is kept out of sight, so results stay.
create function public.admin_delete_questions(p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare keep uuid[]; r record; gone int; kept int := 0;
begin
  if not public.is_admin() then raise exception 'Only an admin can delete'; end if;
  if cardinality(p_ids) > 500 then raise exception 'Delete at most 500 questions at a time'; end if;
  select coalesce(array_agg(q.id), '{}') into keep from public.questions q
    where q.id = any(p_ids) and (exists (select 1 from public.session_questions y where y.question_id = q.id)
       or exists (select 1 from public.exam_questions y where y.question_id = q.id)
       or exists (select 1 from public.match_questions y where y.question_id = q.id));
  for r in select q.id, s.level from public.questions q join public.topics t on t.id = q.topic_id
      join public.chapters c on c.id = t.chapter_id join public.subjects s on s.id = c.subject_id
      where q.id = any(keep) and not q.removed loop
    update public.questions set status = 'archived', removed = true, topic_id = public.removed_topic(r.level), subtopic_id = null,
      content_hash = content_hash || ':removed:' || id where id = r.id;
    kept := kept + 1;
  end loop;
  delete from public.questions where id = any(p_ids) and not (id = any(keep));
  get diagnostics gone = row_count;
  return jsonb_build_object('removed', gone, 'kept', kept);
end $f$;
revoke execute on function public.admin_delete_questions(uuid[]) from public, anon;
grant execute on function public.admin_delete_questions(uuid[]) to authenticated;

do $do$
declare f regprocedure; def text; next text;
begin
  foreach f in array array['public.admin_import(jsonb,boolean,boolean)', 'public.admin_import_questions(jsonb,boolean,boolean)']::regprocedure[] loop
    def := pg_get_functiondef(f);
    next := replace(def, $$'item', 'question ' || i$$, $$'block', bi, 'q', i, 'item', 'question ' || i$$);
    if next = def then raise exception 'Nothing to change in %', f; end if;
    execute next;
  end loop;
end $do$;
