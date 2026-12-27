-- Deleting curriculum with its questions. Rolled back by the final error; "PASSED" means OK.
do $t$
declare adm uuid := gen_random_uuid(); ed uuid := gen_random_uuid(); r jsonb; p jsonb; subj uuid; chap uuid; used uuid; ses uuid;
  q jsonb := '{"question":"DELETE TEST one","options":["a","b","c","d"],"answer":"A"}';
begin
  insert into auth.users(id, email) values (adm, 'del@x.test'), (ed, 'dele@x.test');
  update public.profiles set role = 'admin' where id = adm;
  update public.profiles set role = 'editor' where id = ed;
  perform set_config('request.jwt.claims', json_build_object('sub', adm)::text, true);
  p := jsonb_build_object('level','HSC','subject','Delete Physics','paper',1,'chapter','Heat','topic','Gas','subtopic','Boyle',
    'questions', jsonb_build_array(q, q || '{"question":"DELETE TEST two"}'));
  r := public.admin_import(p, true, false);
  select id into subj from public.subjects where name = 'Delete Physics';
  select id into chap from public.chapters where subject_id = subj;
  select id into used from public.questions q2 where q2.topic_id in (select id from public.topics where chapter_id = chap) limit 1;
  insert into public.sessions(user_id, mode) values (ed, 'tutor') returning id into ses;
  insert into public.session_questions(session_id, question_id, version_id, position)
    select ses, id, current_version_id, 1 from public.questions where id = used;

  r := public.admin_delete_curriculum('paper', subj, 1);
  if (r->>'questions')::int <> 2 or (r->>'kept')::int <> 1 or not exists (select 1 from public.chapters where id = chap) then raise exception 'dry run: %', r; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', ed)::text, true);
  begin
    perform public.admin_delete_curriculum('chapter', chap, null, false);
    raise exception 'editor deleted';
  exception when others then
    if sqlerrm not like 'Only an admin%' then raise; end if;
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', adm)::text, true);

  r := public.admin_delete_curriculum('paper', subj, 1, false);
  if exists (select 1 from public.chapters where id = chap) then raise exception 'chapter left'; end if;
  if (select count(*) from public.questions where id = used and removed and status = 'archived') <> 1 then raise exception 'used question not kept'; end if;
  if exists (select 1 from public.questions where not removed and topic_id not in (select id from public.topics)) then raise exception 'orphan'; end if;
  begin
    perform public.admin_review(array[used], 'publish', null);
    raise exception 'removed question published';
  exception when others then
    if sqlerrm not like '%deleted content%' then raise; end if;
  end;
  r := public.admin_import(p, true, false);
  if (r->>'inserted')::int <> 2 then raise exception 're-import: %', r; end if;
  r := public.admin_delete_curriculum('subject', subj, null, false);
  if (r->>'questions')::int <> 2 or (r->>'kept')::int <> 0 then raise exception 'subject delete: %', r; end if;

  r := public.admin_import(p, true, false);
  select id into used from public.questions where not removed order by created_at desc, id limit 1;
  r := public.admin_delete_questions(array[used]);
  if (r->>'removed')::int <> 1 or exists (select 1 from public.questions where id = used) then raise exception 'delete one: %', r; end if;
  r := public.admin_import(jsonb_set(p, '{questions,1,answer}', '"Z"'), true, true);
  if (r->'errors'->0->>'block')::int <> 1 or (r->'errors'->0->>'q')::int <> 2 then raise exception 'position: %', r; end if;
  select q2.id into used from public.questions q2 join public.session_questions y on y.question_id = q2.id limit 1;
  if used is not null then
    r := public.admin_delete_questions(array[used]);
    if not exists (select 1 from public.questions where id = used and removed) then raise exception 'used deleted: %', r; end if;
  end if;
  if has_function_privilege('anon', 'public.admin_delete_questions(uuid[])', 'execute') then raise exception 'anon can delete questions'; end if;
  if has_function_privilege('anon', 'public.admin_delete_curriculum(text,uuid,int,boolean)', 'execute') then raise exception 'anon can delete'; end if;
  raise exception 'PASSED';
end $t$;
