-- Sample content for a throwaway test database. Never run on production.
with s as (insert into public.subjects(level, name) values ('SSC', 'Test subject') returning id),
c as (insert into public.chapters(subject_id, name) select id, 'Test chapter' from s returning id),
t as (insert into public.topics(chapter_id, name) select id, 'Test topic' from c returning id)
insert into public.questions(topic_id, status, content_hash) select t.id, 'published', 'seed-' || n from t, generate_series(1, 6) n;
with v as (
  insert into public.question_versions(question_id, version, stem, options, correct)
  select id, 1, 'Seed question ' || content_hash, '["a","b","c","d"]', 0 from public.questions where content_hash like 'seed-%'
  returning id, question_id)
update public.questions q set current_version_id = v.id from v where v.question_id = q.id;
