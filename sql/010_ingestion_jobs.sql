-- Applied by `python -m app.migrate` after 009. Safe to run more than once.
--
-- 1. Material approval now runs in the background. Each material records where
--    its indexing job is, so staff can see progress and retry failures.
-- 2. AI runs are recorded as 'running' before the model is called, so the
--    hourly per-user limit also counts requests that are still in progress.

alter type run_status add value if not exists 'running';

alter table learning_materials
  add column if not exists ingest_status text not null default 'pending',
  add column if not exists ingest_error text,
  add column if not exists ingest_started_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint
                 where conname = 'learning_materials_ingest_status_check') then
    alter table learning_materials
      add constraint learning_materials_ingest_status_check
      check (ingest_status in ('pending', 'processing', 'ready', 'failed'));
  end if;
end $$;

-- Materials approved before this migration were indexed synchronously.
update learning_materials
   set ingest_status = 'ready'
 where is_approved and ingest_status = 'pending';
