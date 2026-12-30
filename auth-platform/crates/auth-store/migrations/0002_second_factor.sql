create table iam.totp (
    user_id      uuid primary key references iam.users(id) on delete cascade,
    secret       bytea not null,               -- encrypted by the application
    confirmed_at timestamptz,                  -- null until the user proves their app works
    last_step    bigint not null default 0,    -- a code is accepted once
    created_at   timestamptz not null default now()
);

create table iam.recovery_codes (
    user_id uuid not null references iam.users(id) on delete cascade,
    digest  bytea not null,
    used_at timestamptz,
    primary key (user_id, digest)
);

alter table iam.one_time_tokens add column auth_version integer;
alter table iam.one_time_tokens drop constraint one_time_tokens_purpose_check;
alter table iam.one_time_tokens add constraint one_time_tokens_purpose_check
    check (purpose in ('verify_email','reset_password','mfa_login'));
