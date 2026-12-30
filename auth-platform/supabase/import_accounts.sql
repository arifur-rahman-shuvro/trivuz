-- Copies existing accounts, keeping their IDs and password hashes. The originals are not changed.
-- Run once, after bridge.sql. NOT yet run against any real project.
insert into iam.users (id, email, username, password_hash, status, email_verified_at, role, created_at)
select u.id, lower(u.email), 'user_' || substr(replace(u.id::text, '-', ''), 1, 20), u.encrypted_password,
       case when u.email_confirmed_at is null then 'pending' else 'active' end,
       u.email_confirmed_at, p.role, coalesce(u.created_at, now())
from auth.users u join public.profiles p on p.id = u.id
where u.encrypted_password like '$2%' and u.email is not null
on conflict do nothing;
