-- Question packages (JSON + picture ZIP): a record of each import, and a safe way to take one back.
-- Additive only. Pictures are stored under a name made from their content, so packages never overwrite each other.

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  package_id text not null check (char_length(package_id) between 1 and 80),
  fingerprint text not null,
  imported_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  questions int not null,
  skipped int not null default 0,
  duplicates int not null default 0,
  pictures int not null default 0,
  status text not null default 'completed' check (status in ('completed','rolled_back')),
  removed int,
  archived int
);
alter table public.import_batches enable row level security;
revoke all on public.import_batches from anon, authenticated;
grant select on public.import_batches to authenticated;
create policy content_reads_batches on public.import_batches for select to authenticated using ((select public.can('content')));
create unique index import_batches_once on public.import_batches (fingerprint) where status = 'completed';

alter table public.questions add column import_batch_id uuid references public.import_batches(id) on delete set null;
create index questions_import_batch on public.questions (import_batch_id) where import_batch_id is not null;

-- The same checks and all-or-nothing import as admin_import, plus the batch record in the same transaction.
create function public.admin_import_package(p_payload jsonb, p_publish boolean, p_dry_run boolean, p_package text, p_fingerprint text,
  p_skipped int default 0, p_pictures int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare r jsonb; earlier public.import_batches; batch uuid;
begin
  if not public.can('content') then raise exception 'Admin only'; end if;
  if coalesce(btrim(p_package),'') = '' or char_length(p_package) > 80 then raise exception 'The package ID is missing or too long'; end if;
  if coalesce(p_fingerprint,'') !~ '^[0-9a-f]{64}$' then raise exception 'Bad package fingerprint'; end if;
  perform pg_advisory_xact_lock(hashtext('question-import'));
  select * into earlier from public.import_batches where fingerprint = p_fingerprint and status = 'completed';
  if found then
    raise exception 'This exact package was already imported on % (% questions). See Import history.', to_char(earlier.created_at at time zone 'Asia/Dhaka', 'DD Mon YYYY HH24:MI'), earlier.questions;
  end if;
  r := public.admin_import(p_payload, p_publish, p_dry_run);
  r := r || jsonb_build_object('reused_id', exists (select 1 from public.import_batches where package_id = btrim(p_package) and fingerprint <> p_fingerprint));
  if not p_dry_run and coalesce((r->>'inserted')::int, 0) > 0 then
    insert into public.import_batches(package_id, fingerprint, imported_by, questions, skipped, duplicates, pictures)
    values (btrim(p_package), p_fingerprint, (select auth.uid()), (r->>'inserted')::int, greatest(p_skipped,0), jsonb_array_length(r->'duplicates'), greatest(p_pictures,0))
    returning id into batch;
    -- created_at defaults to now(), which is this transaction's time.
    update public.questions set import_batch_id = batch where created_at = now() and created_by = (select auth.uid()) and import_batch_id is null;
    r := r || jsonb_build_object('batch', batch);
  end if;
  return r;
end $f$;

-- Takes a package back: questions nobody has touched are deleted, the rest are archived.
create function public.admin_rollback_batch(p_batch uuid) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare b public.import_batches; gone int; kept int;
begin
  if not public.can('review') then raise exception 'Only a reviewer can undo an import'; end if;
  select * into b from public.import_batches where id = p_batch for update;
  if not found then raise exception 'Import not found'; end if;
  if b.status = 'rolled_back' then raise exception 'This import was already undone'; end if;

  delete from public.questions q where q.import_batch_id = p_batch
    and not exists (select 1 from public.session_questions x where x.question_id = q.id)
    and not exists (select 1 from public.bookmarks x where x.question_id = q.id)
    and not exists (select 1 from public.question_reports x where x.question_id = q.id)
    and not exists (select 1 from public.question_notes x where x.question_id = q.id)
    and not exists (select 1 from public.exam_questions x where x.question_id = q.id)
    and not exists (select 1 from public.match_questions x where x.question_id = q.id)
    and not exists (select 1 from public.offline_issued x join public.question_versions v on v.id = x.version_id where v.question_id = q.id);
  get diagnostics gone = row_count;
  update public.questions set status = 'archived' where import_batch_id = p_batch;
  get diagnostics kept = row_count;
  update public.import_batches set status = 'rolled_back', removed = gone, archived = kept where id = p_batch;
  return jsonb_build_object('removed', gone, 'archived', kept);
end $f$;

revoke execute on function public.admin_import_package(jsonb, boolean, boolean, text, text, int, int), public.admin_rollback_batch(uuid) from public, anon;
grant execute on function public.admin_import_package(jsonb, boolean, boolean, text, text, int, int), public.admin_rollback_batch(uuid) to authenticated;
