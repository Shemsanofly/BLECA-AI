# BLECA AI MVP

BLECA AI is a learning platform with personalized roadmaps, course content, and
an AI tutor. See [DEPLOY.md](DEPLOY.md) to get running and
[docs/AI_AGENT_GUIDE.md](docs/AI_AGENT_GUIDE.md) for the AI agent architecture.

## Learner features

- Complete a learner profile and placement assessment.
- Generate a personalized learning roadmap and enroll in published courses.
- Read course lessons and track lesson completion.
- Take instructor-authored course quizzes. Course completion is recorded after
  all lessons are complete and the learner meets the quiz pass mark.
- Ask the AI tutor questions grounded in approved course materials. Answers list
  the cited material, page and excerpt, and past conversations can be reopened
  or deleted. Answers can be stopped part-way, suggest follow-up questions, and
  can be rated helpful or not, with an optional note on what was wrong.
- See how each tutor answer was checked: the excerpts the search found, how relevant
  each one was against the relevance line, which the answer cited, and a plain verdict
  (answered from materials, not covered by materials, or not supported by them).
- Lessons and tutor replies support Markdown formatting.
- Reset a forgotten password by email.
- See their mentor and upcoming mentoring sessions.
- See all their assessment scores and reviewers' feedback under "My results", and
  get notified (in the app, and by email if configured) about reviews, mentoring
  and certificates.
- Earn a certificate when a course is complete, print it, and share a link anyone
  can use to verify it.
- Install the app on a phone; recently visited pages open without a connection.
- Use a light or dark theme, or follow the device's setting.
- Read the privacy notice, download all their data, and delete their account.

## Staff features

- Instructors and admins can author draft courses, modules, lessons (with a
  Markdown preview), course quizzes, and upload course PDFs. Modules and lessons
  can be reordered and deleted while a course is a draft. Edits save automatically
  once typing pauses. Anything that can't be saved yet, such as an empty title or an
  unfinished quiz question, is flagged with the reason, and a failed save can be
  retried. "Preview as learner" opens the saved course in the learner layout, with
  the quiz marked on the spot, without recording progress.
- Course staff can review tutor answers learners rated unhelpful, and answers the
  course materials didn't support, to see where materials need work. Learners
  aren't named; instructors see their own courses' answers.
- Course staff can open a course's analytics. They show enrolments and completions
  for each of the last eight weeks, the share of learners who finish each lesson
  (with the biggest drop highlighted), the quiz pass rate based on each learner's
  best score, and which questions are missed most. Only totals and percentages are
  shown; no learner is named.
- Admins can publish, archive and restore courses, and find people by email or
  name to add or remove their roles. Publishing needs a lesson with content and a
  saved course quiz, because learners complete a course by passing its quiz; the
  editor shows a checklist of what is still missing.
- Admins and instructors grade written assessment answers the AI could not mark.
- Admins assign mentors to learners and can revoke certificates. Mentors keep a
  profile, see their mentees' progress, and log sessions.

## Offline demo

For presentations without internet or cloud accounts:

```bash
cd frontend
npm ci
npm run demo
```

This builds the app in demo mode and runs it at http://localhost:3000 against a local
stand-in for sign-in and the API (`frontend/e2e/mock-server.mjs`). A banner on every
page says that the data and AI replies are sample ones; nothing is sent to Supabase,
Gemini or a database. The login page has one-click sample accounts, and "Reset demo"
restores the sample data. Use `npm run demo -- --rebuild` after changing the code.

## Competition materials

`docs/competition/` holds the assessment, architecture, AI, security, performance and
business documents, the pitch and demo scripts, judges' Q&A, screenshots and the raw
load-test output.

## Local setup

For local setup, install PostgreSQL, create a private `bleca_ai` database and
`bleca_ai_app` login, then set `DATABASE_URL` in `backend/.env`. Run
`scripts/local-db.ps1 -IncludeDemoSeed` to create the schema and demo content
(it runs the backend's migration runner, `python -m app.migrate`, which hosted
deployments also run on start-up).
Supabase remains the sign-in provider and private PDF store; application data
uses PostgreSQL directly. See [backend/README.md](backend/README.md) and
[DEPLOY.md](DEPLOY.md) for setup and service commands.
