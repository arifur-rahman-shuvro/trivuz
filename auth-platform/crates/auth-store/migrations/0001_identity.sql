create schema if not exists iam;

create table iam.users (
    id                uuid primary key,
    email             text not null,
    username          text not null,
    password_hash     text not null,
    status            text not null default 'pending' check (status in ('pending','active','suspended','locked','deleted')),
    auth_version      integer not null default 1,
    email_verified_at timestamptz,
    created_at        timestamptz not null default now(),
    updated_at        timestamptz not null default now()
);
create unique index users_email_key on iam.users (lower(email));
create unique index users_username_key on iam.users (lower(username));

create table iam.sessions (
    id             uuid primary key,
    user_id        uuid not null references iam.users(id) on delete cascade,
    created_at     timestamptz not null default now(),
    last_seen_at   timestamptz not null default now(),
    expires_at     timestamptz not null,
    revoked_at     timestamptz,
    revoked_reason text,
    user_agent     text,
    ip             text
);
-- The one-account-one-session rule, enforced by the database itself.
create unique index sessions_one_live_per_user on iam.sessions (user_id) where revoked_at is null;

-- A refresh token family is its session. Used digests stay so that replays are recognised.
create table iam.refresh_tokens (
    digest     bytea primary key,
    session_id uuid not null references iam.sessions(id) on delete cascade,
    created_at timestamptz not null default now(),
    used_at    timestamptz
);
create index refresh_tokens_session on iam.refresh_tokens (session_id);

create table iam.one_time_tokens (
    digest     bytea primary key,
    user_id    uuid not null references iam.users(id) on delete cascade,
    purpose    text not null check (purpose in ('verify_email','reset_password')),
    expires_at timestamptz not null,
    used_at    timestamptz
);
create index one_time_tokens_user on iam.one_time_tokens (user_id, purpose);

create table iam.rate_hits (
    key text not null,
    at  timestamptz not null default now()
);
create index rate_hits_key on iam.rate_hits (key, at);

create table iam.audit_events (
    id         bigint generated always as identity primary key,
    at         timestamptz not null default now(),
    user_id    uuid,
    event      text not null,
    session_id uuid,
    ip         text,
    detail     text
);
create index audit_events_user on iam.audit_events (user_id, at desc);
