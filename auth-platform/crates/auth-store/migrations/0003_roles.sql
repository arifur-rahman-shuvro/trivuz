alter table iam.users add column role text not null default 'student'
    check (role in ('student','moderator','editor','reviewer','exam_manager','tournament_manager','support','admin','super_admin'));

-- When this session last proved the second factor.
alter table iam.sessions add column mfa_at timestamptz;

-- Who did it, when that is not the account the event is about.
alter table iam.audit_events add column actor_id uuid;
