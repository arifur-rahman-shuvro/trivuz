-- Importing can create the chapters and topics it needs. All or nothing: a dry run or any bad question undoes it.

create function public.norm_name(x text) returns text language sql immutable set search_path = '' as $f$
  select lower(btrim(regexp_replace(normalize(coalesce(x,''), NFC), '\s+', ' ', 'g')))
$f$;
-- Ignores punctuation and "&", to catch the same name written two ways.
create function public.loose_name(x text) returns text language sql immutable set search_path = '' as $f$
  select regexp_replace(replace(public.norm_name(x), '&', 'and'), '[[:punct:] ]', '', 'g')
$f$;

-- The id of the node with this name under a parent, creating it when there is none. Errors when unsure.
create function public.curriculum_node(p_kind text, p_parent uuid, p_name text, p_level text, p_paper smallint, p_group text,
  out id uuid, out name text, out made boolean) language plpgsql security definer set search_path = '' as $f$
declare clean text := btrim(regexp_replace(normalize(coalesce(p_name,''), NFC), '\s+', ' ', 'g')); n int; near text;
begin
  made := false;
  if clean = '' then raise exception 'A % name is missing', p_kind; end if;
  if char_length(clean) > 120 then raise exception 'The % name is too long', p_kind; end if;
  if p_kind = 'subject' then
    if p_level not in ('SSC','HSC') then raise exception '"level" must be SSC or HSC'; end if;
    select count(*), min(s.id::text)::uuid, min(s.name) into n, id, name from public.subjects s where not s.archived and s.level = p_level and public.norm_name(s.name) = public.norm_name(clean);
    if n = 0 then select s.name into near from public.subjects s where not s.archived and s.level = p_level and public.loose_name(s.name) = public.loose_name(clean) limit 1; end if;
  elsif p_kind = 'chapter' then
    select count(*), min(c.id::text)::uuid, min(c.name) into n, id, name from public.chapters c where c.subject_id = p_parent and c.paper is not distinct from p_paper and public.norm_name(c.name) = public.norm_name(clean);
    if n = 0 then select c.name into near from public.chapters c where c.subject_id = p_parent and c.paper is not distinct from p_paper and public.loose_name(c.name) = public.loose_name(clean) limit 1; end if;
  elsif p_kind = 'topic' then
    select count(*), min(t.id::text)::uuid, min(t.name) into n, id, name from public.topics t where t.chapter_id = p_parent and public.norm_name(t.name) = public.norm_name(clean);
    if n = 0 then select t.name into near from public.topics t where t.chapter_id = p_parent and public.loose_name(t.name) = public.loose_name(clean) limit 1; end if;
  else
    select count(*), min(t.id::text)::uuid, min(t.name) into n, id, name from public.subtopics t where t.topic_id = p_parent and public.norm_name(t.name) = public.norm_name(clean);
    if n = 0 then select t.name into near from public.subtopics t where t.topic_id = p_parent and public.loose_name(t.name) = public.loose_name(clean) limit 1; end if;
  end if;
  if n > 1 then raise exception 'There is more than one % called "%". Rename one in Curriculum first.', p_kind, clean; end if;
  if n = 1 then return; end if;
  if near is not null then raise exception 'The % "%" looks like the existing "%". Use that spelling, or add it in Curriculum if it really is different.', p_kind, clean, near; end if;

  name := clean; made := true;
  if p_kind = 'subject' then
    insert into public.subjects(level, name, group_name, position) values (p_level, clean, nullif(btrim(coalesce(p_group,'')),''),
      (select coalesce(max(s.position),0) + 1 from public.subjects s where s.level = p_level)) returning subjects.id into id;
  elsif p_kind = 'chapter' then
    insert into public.chapters(subject_id, paper, name, position) values (p_parent, p_paper, clean,
      (select coalesce(max(c.position),0) + 1 from public.chapters c where c.subject_id = p_parent)) returning chapters.id into id;
  elsif p_kind = 'topic' then
    insert into public.topics(chapter_id, name, position) values (p_parent, clean,
      (select coalesce(max(t.position),0) + 1 from public.topics t where t.chapter_id = p_parent)) returning topics.id into id;
  else
    insert into public.subtopics(topic_id, name, position) values (p_parent, clean,
      (select coalesce(max(t.position),0) + 1 from public.subtopics t where t.topic_id = p_parent)) returning subtopics.id into id;
  end if;
end $f$;

create function public.admin_import(p_payload jsonb, p_publish boolean, p_dry_run boolean) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare blocks jsonb; b jsonb; q jsonb; qs jsonb; out_blocks jsonb := '[]'; errors jsonb := '[]'; created jsonb := '[]'; r jsonb; d text;
  s record; c record; t record; st record; bi int := 0; i int; v_topic text; v_sub text;
begin
  if not public.can('content') then raise exception 'Admin only'; end if;
  -- One import at a time, so two admins cannot create the same chapter twice.
  perform pg_advisory_xact_lock(hashtext('question-import'));
  blocks := case when jsonb_typeof(p_payload) = 'array' then p_payload else jsonb_build_array(p_payload) end;
  if jsonb_array_length(blocks) > 50 or (select sum(case when jsonb_typeof(x->'questions') = 'array' then jsonb_array_length(x->'questions') else 0 end) from jsonb_array_elements(blocks) x) > 500 then
    raise exception 'Import at most 500 questions at a time'; end if;
  begin
    for b in select value from jsonb_array_elements(blocks) loop
      bi := bi + 1;
      if jsonb_typeof(b->'questions') is distinct from 'array' then out_blocks := out_blocks || jsonb_build_array(b); continue; end if;
      begin
        select * into s from public.curriculum_node('subject', null, b->>'subject', upper(btrim(coalesce(b->>'level',''))), null, b->>'academic_group');
        if s.made then created := created || to_jsonb('Subject: ' || s.name); end if;
        select * into c from public.curriculum_node('chapter', s.id, b->>'chapter', null, nullif(b->>'paper','')::smallint, null);
        if c.made then created := created || to_jsonb('Chapter: ' || c.name); end if;
      exception when others then
        errors := errors || jsonb_build_object('item', 'block ' || bi, 'message', sqlerrm); continue;
      end;
      qs := '[]'; i := 0;
      for q in select value from jsonb_array_elements(b->'questions') loop
        i := i + 1;
        begin
          v_topic := coalesce(nullif(btrim(q->>'topic'),''), b->>'topic');
          select * into t from public.curriculum_node('topic', c.id, v_topic, null, null, null);
          if t.made then created := created || to_jsonb('Topic: ' || t.name); end if;
          v_sub := btrim(coalesce(nullif(btrim(q->>'subtopic'),''), b->>'subtopic', ''));
          if v_sub <> '' then
            select * into st from public.curriculum_node('subtopic', t.id, v_sub, null, null, null);
            if st.made then created := created || to_jsonb('Subtopic: ' || st.name); end if;
            v_sub := st.name;
          end if;
          qs := qs || jsonb_build_array(case when jsonb_typeof(q) = 'object' then q || jsonb_build_object('topic', t.name, 'subtopic', v_sub) else q end);
        exception when others then
          errors := errors || jsonb_build_object('item', 'question ' || i, 'message', sqlerrm);
        end;
      end loop;
      out_blocks := out_blocks || jsonb_build_array(b || jsonb_build_object('subject', s.name, 'chapter', c.name, 'questions', qs));
    end loop;

    if jsonb_array_length(errors) = 0 then
      r := public.admin_import_questions(out_blocks, p_publish, p_dry_run);
    else
      r := jsonb_build_object('valid', 0, 'errors', errors, 'duplicates', '[]'::jsonb, 'inserted', 0);
    end if;
    r := r || jsonb_build_object('created', created);
    if p_dry_run or jsonb_array_length(r->'errors') > 0 or (r->>'inserted')::int = 0 then
      raise exception using errcode = 'TZ001', message = 'undo', detail = r::text;
    end if;
  exception when sqlstate 'TZ001' then
    get stacked diagnostics d = pg_exception_detail;
    return d::jsonb;
  end;
  return r;
end $f$;

revoke execute on function public.norm_name(text), public.loose_name(text), public.curriculum_node(text, uuid, text, text, smallint, text) from public, anon, authenticated;
revoke execute on function public.admin_import(jsonb, boolean, boolean) from public, anon;
grant execute on function public.admin_import(jsonb, boolean, boolean) to authenticated;
