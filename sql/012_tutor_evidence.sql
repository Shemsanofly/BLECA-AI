-- Evidence trail: how each tutor answer was checked against the learner's course materials
-- (the excerpts retrieval found, their relevance, the threshold, which were cited, and the
-- verdict). Shown to the learner under the answer. Run after 011. Safe to re-run.
-- Answers saved before this migration have no evidence (null).
alter table tutor_messages add column if not exists evidence jsonb;
