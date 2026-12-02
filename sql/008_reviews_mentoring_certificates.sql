-- Written-answer review, mentoring and certificates. Run after 007. Safe to re-run.

-- Per-question grades so staff can review written answers. Each value is
-- {"points": n, "max": n, "source": "auto"|"ai"|"staff", "comment": text|null}.
alter table assessment_attempts add column if not exists grades jsonb not null default '{}';
-- True when a written answer still needs a person to grade it.
alter table assessment_attempts add column if not exists needs_review boolean not null default false;
alter table assessment_attempts add column if not exists reviewed_by uuid references profiles(id);
alter table assessment_attempts add column if not exists reviewed_at timestamptz;
create index if not exists assessment_attempts_needs_review_idx
  on assessment_attempts (submitted_at) where needs_review;

-- Who logged a mentoring session.
alter table mentor_sessions add column if not exists created_by uuid references profiles(id);
create index if not exists mentor_assignments_mentor_idx
  on mentor_assignments (mentor_id) where status in ('approved', 'active');

-- Certificates for courses completed before certificates existed.
insert into certificates (learner_id, course_id, code, status, issued_at)
select e.learner_id, e.course_id,
       'BLECA-' || upper(substr(md5(random()::text || e.id::text), 1, 16)),
       'issued', coalesce(e.completed_at, now())
from enrollments e
where e.status = 'completed'
on conflict (learner_id, course_id) do nothing;
