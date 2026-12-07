-- Sign-in checks whether an account was deleted (its access token can outlive it), so the
-- profile is not re-created. This index keeps that lookup fast. Run after 012. Safe to re-run.
create index if not exists audit_log_deleted_accounts_idx
  on audit_log (entity_id) where action = 'delete_account';
