-- Deleting a subject, paper, chapter, topic or subtopic also deletes its questions.
-- A question that already appears in a student's test, an exam or a match cannot be erased without erasing those
-- results, so it is archived, marked removed and moved to a hidden holding topic.

alter table public.questions add column removed boolean not null default false;

create function public.guard_removed() returns trigger language plpgsql set search_path = '' as $f$
begin
  if old.removed and new.status <> 'archived' then raise exception 'This question belongs to deleted content and cannot be used again'; end if;
  return new;
end $f$;
create trigger guard_removed before update on public.questions for each row execute function public.guard_removed();

create function public.removed_topic(p_level text) returns uuid language plpgsql security definer set search_path = '' as $f$
declare s uuid; c uuid; t uuid;
begin
  select id into s from public.subjects where curriculum = 'trash' and level = p_level limit 1;
  if s is null then insert into public.subjects(level, name, curriculum, archived) values (p_level, 'Removed questions', 'trash', true) returning id into s; end if;
  select id into c from public.chapters where subject_id = s limit 1;
  if c is null then insert into public.chapters(subject_id, name) values (s, 'Removed') returning id into c; end if;
  select id into t from public.topics where chapter_id = c limit 1;
  if t is null then insert into public.topics(chapter_id, name) values (c, 'Removed') returning id into t; end if;
  return t;
end $f$;

create function public.admin_delete_curriculum(p_kind text, p_id uuid, p_paper int default null, p_dry_run boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare ids uuid[]; keep uuid[]; lvl text; holding uuid; total int;
begin
  if not public.is_admin() then raise exception 'Only an admin can delete'; end if;
  if p_kind not in ('subject','paper','chapter','topic','subtopic') or (p_kind = 'paper' and p_paper is null) then raise exception 'Unknown item'; end if;
  perform pg_advisory_xact_lock(hashtext('question-import'));

  select s.level into lvl from public.subjects s
    left join public.chapters c on c.subject_id = s.id
    left join public.topics t on t.chapter_id = c.id
    left join public.subtopics u on u.topic_id = t.id
    where s.curriculum <> 'trash' and case p_kind when 'subject' then s.id = p_id when 'paper' then s.id = p_id and c.paper = p_paper
      when 'chapter' then c.id = p_id when 'topic' then t.id = p_id else u.id = p_id end
    limit 1;
  if lvl is null then raise exception 'This no longer exists'; end if;

  select coalesce(array_agg(q.id), '{}') into ids from public.questions q
    join public.topics t on t.id = q.topic_id join public.chapters c on c.id = t.chapter_id
    where case p_kind when 'subject' then c.subject_id = p_id when 'paper' then c.subject_id = p_id and c.paper = p_paper
      when 'chapter' then c.id = p_id when 'topic' then t.id = p_id else q.subtopic_id = p_id end;
  select coalesce(array_agg(x.id), '{}') into keep from unnest(ids) x(id)
    where exists (select 1 from public.session_questions y where y.question_id = x.id)
       or exists (select 1 from public.exam_questions y where y.question_id = x.id)
       or exists (select 1 from public.match_questions y where y.question_id = x.id);
  total := cardinality(ids);
  if p_dry_run then return jsonb_build_object('questions', total, 'kept', cardinality(keep)); end if;

  if cardinality(keep) > 0 then
    holding := public.removed_topic(lvl);
    -- The changed hash lets the same question be imported again later.
    update public.questions set status = 'archived', removed = true, topic_id = holding, subtopic_id = null,
      content_hash = content_hash || ':removed:' || id where id = any(keep);
  end if;
  delete from public.questions where id = any(ids) and not (id = any(keep));

  if p_kind = 'subject' then delete from public.subjects where id = p_id;
  elsif p_kind = 'paper' then delete from public.chapters where subject_id = p_id and paper = p_paper;
  elsif p_kind = 'chapter' then delete from public.chapters where id = p_id;
  elsif p_kind = 'topic' then delete from public.topics where id = p_id;
  else delete from public.subtopics where id = p_id;
  end if;
  return jsonb_build_object('questions', total, 'kept', cardinality(keep));
end $f$;

revoke execute on function public.removed_topic(text), public.guard_removed() from public, anon, authenticated;
revoke execute on function public.admin_delete_curriculum(text, uuid, int, boolean) from public, anon;
grant execute on function public.admin_delete_curriculum(text, uuid, int, boolean) to authenticated;
