# Course assessments and completion

## Intent
Give learners a measurable course outcome by adding an instructor-authored quiz and recording course completion after a passing score and completion of every lesson.

## Goals
- Instructors and admins can define one objective quiz per course with a title, pass mark, and multiple-choice or multi-select questions.
- Enrolled learners can take the quiz and receive a backend-calculated score.
- Course completion is persisted only after all lessons are checked complete and the learner has a passing quiz attempt.
- Course detail and dashboard show lesson progress, quiz status, and course completion.

## Non-goals
- AI-graded written answers, certificates/PDFs, multiple quizzes per course, retries policy, timers, and question banks.
- Changing placement assessment behavior.

## Constraints and calls
- Build on the existing `assessments`, `assessment_questions`, `assessment_attempts`, `lesson_progress`, and `enrollments` schema.
- Objective grading remains deterministic and server-side. Correct answers never go to learner clients.
- The completion threshold is the configured quiz `pass_mark`; all course lessons must also be complete.
- A course may remain publishable without a quiz for compatibility with existing content, but learners cannot earn completed status until one is configured and passed.

## Approaches
- Extend the current assessment/course services and pages. Selected: preserves the established API and UI patterns and avoids a second assessment system.
- Add a separate learning-management subsystem: more isolation, but duplicates the existing assessment model and adds unnecessary structure.
- Use AI to grade all course assessments: flexible, but introduces non-deterministic completion decisions and unresolved review semantics.

## Implementation outline
Add SQL constraints for one quiz per course; add authorized staff endpoints and a small editor for objective questions; add an enrolled-learner quiz start flow; finalize objective attempts on the backend; synchronize enrollment completion from both lesson and quiz events; expose progress and completion in course detail and dashboard.

## Acceptance
- Staff authorization and course ownership are enforced for authoring.
- Learners cannot start a course quiz when not enrolled or obtain correct answers.
- Attempt ownership, single submission, and server-side grading remain enforced.
- Enrollment becomes completed only when every lesson is complete and best quiz score meets the pass mark; otherwise it remains active.
- Dashboard and course detail reflect persisted progress.
