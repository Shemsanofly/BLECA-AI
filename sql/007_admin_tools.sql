-- Admin user lookup by email. Run after 006. Safe to re-run.

-- Copied from the Supabase Auth token each time a user signs in, so admins can find
-- people by email. Users who have not signed in since this migration have no email
-- stored yet and can still be found by name.
alter table profiles add column if not exists email text;
create index if not exists profiles_email_lower_idx on profiles (lower(email));
