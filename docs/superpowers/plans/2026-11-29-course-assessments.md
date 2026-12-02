# Course assessments and completion implementation plan

## Files and responsibilities
- `sql/005_course_assessments.sql`: enforce one course quiz and provide a transactional save RPC restricted to the backend service role.
- `backend/app/schemas/course_management.py`: validate objective quiz payloads.
- `backend/app/api/routes/course_admin.py`: authorized quiz authoring endpoint.
- `backend/app/services/course_management.py`: editor checks and quiz persistence.
- `backend/app/api/routes/assessments.py`, `backend/app/services/assessment_service.py`: start course quizzes, enforce ownership and course enrollment, grade, and synchronize completion.
- `backend/app/services/course_service.py`, `backend/app/api/routes/learner.py`: expose quiz and progress state; synchronize lesson completion.
- `frontend/app/(app)/admin/courses/page.tsx`: quiz authoring UI.
- `frontend/components/assessment-form.tsx`, `frontend/app/(app)/assessment/page.tsx`, `frontend/app/(app)/courses/[courseId]/assessment/page.tsx`: share the attempt UI between placement and course quizzes.
- `frontend/app/(app)/courses/[courseId]/page.tsx`: show course progress and quiz entry/result state.
- `frontend/app/(app)/dashboard/page.tsx`, `frontend/lib/types.ts`, `frontend/lib/i18n.tsx`: display enrolled course progress and translated labels.

## Steps
1. Add the migration index and Pydantic request models for a quiz containing MCQ/multi questions, options, correct answers, points, and pass mark.
2. Add staff-only create/update quiz behavior, guarded by existing course-editor ownership checks and draft-only course editing. Save assessment and question rows with server-only answers.
3. Add learner quiz-start behavior scoped to published course and active enrollment; reuse current answer submission and objective grading while skipping AI review for course quizzes.
4. Add a single completion synchronization function. Require every lesson complete and the highest submitted quiz score to meet `pass_mark`; invoke it after lesson completion and quiz finalization.
5. Return course quiz metadata and progress, and show course assessment status/progress on course detail and dashboard.
6. Integrate English and Kiswahili labels and check the final diff for consistency with existing patterns.

## Verification note
The change request did not ask for tests or verification, so do not add or run tests/build commands. Review edited code and migration statically before reporting.
