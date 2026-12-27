-- Question packages: record, repeat protection, undo. Rolled back by the final error; "PASSED" means OK.
do $t$
declare adm uuid := gen_random_uuid(); stu uuid := gen_random_uuid(); r jsonb; p jsonb; fp text := repeat('a', 64); batch uuid; used uuid;
  q jsonb := '{"question":"PACKAGE TEST one ![d](https://x.test/a.webp)","options":["a","b","c","d"],"answer":"A"}';
begin
  insert into auth.users(id, email) values (adm, 'pkg@x.test'), (stu, 'pkgs@x.test');
  update public.profiles set role = 'admin' where id = adm;
  perform set_config('request.jwt.claims', json_build_object('sub', adm)::text, true);
  p := jsonb_build_object('level','HSC','subject','Package Physics','paper',1,'chapter','Light','topic','Lenses',
    'questions', jsonb_build_array(q, q || '{"question":"PACKAGE TEST two"}'));

  r := public.admin_import_package(p, true, true, 'PKG-1', fp);
  if (r->>'valid')::int <> 2 or exists (select 1 from public.import_batches) then raise exception 'dry run: %', r; end if;
  r := public.admin_import_package(p, true, false, 'PKG-1', fp, 1, 1);
  batch := (r->>'batch')::uuid;
  if (select count(*) from public.questions where import_batch_id = batch) <> 2 then raise exception 'batch link: %', r; end if;
  begin
    perform public.admin_import_package(p, true, false, 'PKG-1', fp);
    raise exception 'repeat accepted';
  exception when others then
    if sqlerrm not like 'This exact package%' then raise; end if;
  end;
  r := public.admin_import_package(jsonb_set(p, '{questions,0,question}', '"PACKAGE TEST three"'), true, true, 'PKG-1', repeat('b', 64));
  if not (r->>'reused_id')::boolean then raise exception 'reused id: %', r; end if;

  select id into used from public.questions where import_batch_id = batch limit 1;
  insert into public.bookmarks(user_id, question_id) values (stu, used);

  perform set_config('request.jwt.claims', json_build_object('sub', stu)::text, true);
  begin
    perform public.admin_rollback_batch(batch);
    raise exception 'student undid an import';
  exception when others then
    if sqlerrm not like 'Only a reviewer%' then raise; end if;
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', adm)::text, true);
  r := public.admin_rollback_batch(batch);
  if (r->>'removed')::int <> 1 or (r->>'archived')::int <> 1 then raise exception 'undo: %', r; end if;
  if (select status from public.questions where id = used) <> 'archived' then raise exception 'used question not archived'; end if;

  if has_table_privilege('anon', 'public.import_batches', 'select') or has_table_privilege('authenticated', 'public.import_batches', 'insert') then
    raise exception 'batch table is open'; end if;
  raise exception 'PASSED';
end $t$;
