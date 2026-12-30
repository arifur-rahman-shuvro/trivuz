-- Lets the Rust service and the existing application tables live in one Supabase database.
-- Run after `auth-api migrate`. NOT yet run against any real project.

-- Application tables still point at auth.users(id), so each new account gets an anchor row there.
create function iam.mirror_account() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  insert into auth.users (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end $$;
create trigger mirror_account after insert on iam.users for each row execute function iam.mirror_account();

-- The migration bookkeeping table lands in `public`, which Supabase's own API exposes.
revoke all on public._sqlx_migrations from anon, authenticated;
alter table public._sqlx_migrations enable row level security;
