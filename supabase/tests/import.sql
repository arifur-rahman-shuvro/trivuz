-- Import that creates curriculum. Rolled back by the final error; "PASSED" means OK.
do $t$
declare adm uuid := gen_random_uuid(); stu uuid := gen_random_uuid(); r jsonb; p jsonb;
  q jsonb := '{"question":"IMPORT TEST one","options":["a","b","c","d"],"answer":"A"}';
begin
  insert into auth.users(id, email) values (adm, 'imp@x.test'), (stu, 'imps@x.test');
  update public.profiles set role = 'admin' where id = adm;
  perform set_config('request.jwt.claims', json_build_object('sub', adm)::text, true);
  p := jsonb_build_object('level','HSC','subject','Import Physics','paper',1,'chapter','Work & Energy','topic','Work',
    'questions', jsonb_build_array(q, q || '{"question":"IMPORT TEST two","topic":"  work "}'));

  r := public.admin_import(p, true, true);
  if (r->>'valid')::int <> 2 or jsonb_array_length(r->'created') <> 3 then raise exception 'dry run: %', r; end if;
  if exists (select 1 from public.subjects where name = 'Import Physics') then raise exception 'dry run left nodes'; end if;

  r := public.admin_import(jsonb_set(p, '{questions,1,answer}', '"Z"'), true, false);
  if (r->>'inserted')::int <> 0 or exists (select 1 from public.subjects where name = 'Import Physics') then raise exception 'failed import left nodes: %', r; end if;

  r := public.admin_import(p, true, false);
  if (r->>'inserted')::int <> 2 then raise exception 'import: %', r; end if;
  if (select count(*) from public.topics t join public.chapters c on c.id = t.chapter_id join public.subjects s on s.id = c.subject_id where s.name = 'Import Physics') <> 1 then
    raise exception 'topic made twice'; end if;

  r := public.admin_import(p, true, false);
  if (r->>'inserted')::int <> 0 or jsonb_array_length(r->'duplicates') <> 2 then raise exception 'repeat: %', r; end if;

  r := public.admin_import(jsonb_set(p, '{chapter}', '"Work and Energy"'), true, true);
  if r->'errors'->0->>'message' not like '%looks like the existing%' then raise exception 'near name: %', r; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', stu)::text, true);
  begin r := public.admin_import(p, true, false); raise exception 'student imported';
  exception when others then if sqlerrm <> 'Admin only' then raise; end if; end;
  raise exception 'PASSED';
end $t$;
