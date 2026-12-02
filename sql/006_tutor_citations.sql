-- AI Tutor citations and conversation history.
-- Run after 005. Safe to re-run.

-- Page where each indexed chunk starts (PDFs only). Materials indexed before this
-- migration keep NULL until an instructor re-runs "Approve and index".
alter table material_chunks add column if not exists page_number integer;

-- Practice exercise shown with an assistant reply, so history can show it again.
alter table tutor_messages add column if not exists practice_exercise text;

-- Conversation list for a learner, newest first.
create index if not exists tutor_conversations_learner_idx
  on tutor_conversations (learner_id, created_at desc);
