-- Tutor quality of life: suggested follow-up questions, and learners' feedback on answers.
-- Run after 010. Safe to re-run.

-- Short questions the learner might ask next, shown under an answer.
alter table tutor_messages add column if not exists follow_ups text[] not null default '{}';

-- Whether the learner found an answer helpful (null: not rated), with an optional comment.
alter table tutor_messages add column if not exists feedback_helpful boolean;
alter table tutor_messages add column if not exists feedback_comment text;
alter table tutor_messages add column if not exists feedback_at timestamptz;

-- Staff review answers newest first.
create index if not exists tutor_messages_assistant_created_idx
  on tutor_messages (created_at desc) where role = 'assistant';
