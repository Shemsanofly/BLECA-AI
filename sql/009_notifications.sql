-- In-app notifications, with optional email. Run after 008. Safe to re-run.

-- Each row stores a kind and its parameters; the app words the message in the
-- reader's current language, so the same notification reads correctly in English
-- and Kiswahili.
create table if not exists notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  kind       text not null,
  params     jsonb not null default '{}',
  link       text,
  read_at    timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

-- Whether a person also wants these by email (only sent when SMTP is configured).
alter table profiles add column if not exists email_notifications boolean not null default true;
