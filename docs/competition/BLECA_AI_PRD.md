# BLECA AI: product requirements

| | |
| --- | --- |
| Product | BLECA AI, a bilingual (English and Kiswahili) web platform for learning tech skills |
| Organisation | BLECA SMARTLABS |
| Document date | 2026-12-07 |
| Product owner | [TEAM: supply name and role] |
| Code | `github.com/Shemsanofly/BLECA-AI`, branch `claude/sweet-mccarthy-zaqhiz` |
| Status | Working MVP with automated tests and CI. No real users, pilots, partners or learning-outcome data yet. |

This document describes what BLECA AI must do, what it already does, and what is still planned.
Every requirement is marked **Shipped** (in the code on the branch above, with the file or test that
shows it) or **Planned** (not built). Nothing here is a result from real learners: success metrics
in section 9 are things to measure in a pilot, not things already measured.

## 1. Summary

BLECA AI gives a beginner a personal learning path through practical tech courses, short lessons
and quizzes, a mentor, and an AI tutor that answers only from the course materials that staff have
approved. Each tutor answer shows where it came from and how it was checked (the "evidence trail").
Questions the materials could not answer go to course staff, so the course can be fixed. The
interface works in English and Kiswahili on every page, is built for phones first, and keeps
recently opened pages available offline.

## 2. Problem

The landing page names four problems the product is built around (`frontend/lib/landing-content.ts`):

1. **General-purpose chatbots sound sure even when they are wrong.** A beginner cannot tell a
   correct answer from an invented one, and a confident mistake costs hours and trust.
2. **One course order for everyone.** Beginners get lost in the middle; people who already know
   the basics repeat them.
3. **Teachers do not see the questions their material cannot answer.** When a learner gets stuck
   at home, the gap in the course stays hidden from the people who could fix it.
4. **Most material assumes English and a steady connection.** Learners who think in Kiswahili, or
   study on a phone with patchy data, are left behind.

The size of these problems for BLECA AI's intended learners has not been measured.
[TEAM: supply any interviews, surveys or observations from learners and trainers, with dates and
how they were collected.]

## 3. Users and roles

These are role descriptions, not real people. The product has four signed-in roles (admin,
instructor, mentor, learner), checked on every API route, plus public visitors.

| Role | Who they are | What they need from BLECA AI |
| --- | --- | --- |
| Beginner learner | Someone starting tech skills (for example programming or web basics), often on a phone, often more comfortable in Kiswahili for explanations | A clear starting point, short lessons, an answer they can trust when stuck, proof of what they finished |
| Returning learner | Knows some basics already, wants to skip what they know | A placement that recognises existing skills, a roadmap that does not repeat them |
| Mentor | A practitioner or senior learner who supports a few learners | See mentees' progress, log sessions, be told when matched |
| Instructor | Writes and maintains a course | Author lessons and quizzes, upload PDFs the tutor may use, see where learners struggle, grade written answers the AI could not mark |
| Admin | Runs the platform for one organisation | Publish and archive courses, manage roles, assign mentors, revoke certificates |
| Certificate checker | An employer, school or anyone shown a certificate | Confirm it is genuine without an account |
| Institutional buyer (future) | A training centre, university, TVET college, NGO or employer | Run cohorts with their own courses and see aggregate progress. Needs multi-tenancy, which is Planned (section 7.6) |

## 4. Goals and non-goals

### Goals

- G1. A learner gets a personal, ordered path of real courses from a short profile and a placement
  assessment of about 10 questions.
- G2. A learner can check every tutor answer: what material it used, which page, and whether it was
  grounded in the course or is general guidance.
- G3. Course staff learn which questions their materials do not cover, so they can add material.
- G4. Every page works in English and Kiswahili and on a phone; recently visited pages open offline.
- G5. Learners can prove completion with a certificate anyone can verify.
- G6. AI is used only where it helps, and AI output never writes to the database without validation
  by ordinary code ("agents propose, services commit").
- G7. The product can be demonstrated without internet access or cloud services.

### Non-goals (for this release)

- Not a general-purpose chatbot: the tutor does not answer as if from the course when the course
  materials do not support it.
- No AI-generated course content published without a person approving it.
- No automated hiring, job placement or credit decisions.
- No native mobile apps; the web app is installable as a PWA.
- No multi-organisation hosting in one deployment yet (single tenant per deployment).
- No payments or billing in the product.

## 5. User journeys

### 5.1 Learner: from sign-up to certificate (Shipped)

```mermaid
flowchart TD
    A["Sign up (Supabase Auth)"] --> B["Profile: goals, interests, education, language"]
    B --> C["Placement assessment, about 10 questions"]
    C --> D["AI roadmap: published courses in prerequisite order"]
    D --> E["Enrol in a course"]
    E --> F["Read lessons, progress saved"]
    F --> G{"Stuck?"}
    G -- "yes" --> H["Ask the AI tutor"]
    H --> I["Answer with sources and evidence trail"]
    I --> F
    G -- "no" --> J["Course quiz"]
    J --> K{"Pass mark met and all lessons done?"}
    K -- "no" --> F
    K -- "yes" --> L["Course complete, certificate issued"]
    L --> M["Share link, anyone can verify"]
```

### 5.2 The evidence loop: learner question to course fix (Shipped)

```mermaid
sequenceDiagram
    participant L as Learner
    participant T as Tutor (API)
    participant R as Retrieval (PostgreSQL)
    participant G as Gemini
    participant S as Course staff
    L->>T: Question, in English or Kiswahili
    T->>R: Embed question, search approved materials in enrolled courses only
    R-->>T: Excerpts with relevance 0 to 1
    T->>G: Only excerpts at or above 0.45, wrapped as data
    G-->>T: Answer citing excerpt ids
    T->>T: Accept only citations of excerpts it supplied, compute verdict
    T-->>L: Answer, sources, "How this answer was checked"
    L->>T: Rates answer helpful or not, optional note
    T-->>S: Unhelpful and not-from-materials answers appear in the review queue
    S->>S: Adds or fixes course material, approves it
    Note over L,S: The next learner who asks gets an answer grounded in the new material
```

### 5.3 Instructor: course from draft to published (Shipped)

```mermaid
flowchart LR
    A["Create draft course"] --> B["Modules and lessons, Markdown, autosave"]
    B --> C["Course quiz"]
    C --> D["Upload PDF, approve and index"]
    D --> E["Preview as learner"]
    E --> F{"Publish checklist: lesson content and saved quiz?"}
    F -- "missing items" --> B
    F -- "complete" --> G["Admin publishes"]
    G --> H["Analytics and tutor review queue"]
    H --> B
```

## 6. Functional requirements

Status key: **Shipped** = in the code on the branch named above. **Planned** = not built.

### 6.1 Learner

| ID | Requirement | Status | Where to check |
| --- | --- | --- | --- |
| L1 | Sign up, sign in, reset a forgotten password by email | Shipped | `frontend/app/login`, `signup`, `forgot-password`, `reset-password`; `e2e/auth.spec.ts` |
| L2 | Learner profile (goals, interests, education, preferred language) | Shipped | `frontend/app/(app)/onboarding`; `backend/app/agents/profiling.py` |
| L3 | Placement assessment of about 10 questions; objective questions graded in code | Shipped | `frontend/app/(app)/assessment`; `backend/app/services/assessment_service.py` |
| L4 | AI roadmap containing only real published course ids, in prerequisite order (enforced in code) | Shipped | `backend/app/agents/roadmap.py`, `services/roadmap_service.py` |
| L5 | Enrol, read Markdown lessons, track lesson completion | Shipped | `frontend/app/(app)/courses/[courseId]`; `e2e/learner.spec.ts` |
| L6 | Course quiz; the course completes only when every lesson is done and the pass mark is met | Shipped | `services/course_service.py`; `docs/AI_PILOT_CHECKLIST.md` (completion gate case) |
| L7 | AI tutor grounded in approved materials of enrolled courses, with citations (material, page, excerpt) | Shipped | `backend/app/agents/tutor.py`, `services/tutor_service.py` |
| L8 | Streaming answers, stop mid-answer, follow-up suggestions, history reopen and delete | Shipped | `agents/tutor_stream.py`; `tests/test_tutor_stream.py`, `tests/test_tutor_history.py` |
| L9 | Rate an answer helpful or not, with an optional note | Shipped | migration `sql/011_tutor_feedback.sql` |
| L10 | Evidence trail under every new answer: verdict, each excerpt's rank, relevance, material, page, whether it passed the 0.45 line, whether it was cited | Shipped | `services/pure.py` (`grounding_verdict`), `frontend/components/evidence-view.tsx`, migration `012_tutor_evidence.sql`; `tests/test_pure.py`, `e2e/learner.spec.ts` |
| L11 | See mentor and upcoming sessions | Shipped | `frontend/app/(app)/dashboard` |
| L12 | "My results": scores and reviewers' feedback | Shipped | `frontend/app/(app)/results` |
| L13 | In-app notifications; email notifications when SMTP is configured | Shipped | `services/notification_service.py` |
| L14 | Certificate on completion; printable; public verify page with an 80-bit code | Shipped | `services/certificate_service.py`; `frontend/app/verify` |
| L15 | Installable PWA; recently visited pages open offline | Shipped | `frontend/app/offline`; service worker |
| L16 | Light, dark, or match-device theme | Shipped | `frontend/lib/theme.tsx`; `e2e/theme.spec.ts` |
| L17 | Privacy notice, download all my data (JSON), delete my account | Shipped | `services/privacy_service.py`; `e2e/account.spec.ts` |
| L18 | English and Kiswahili on every page | Shipped (Kiswahili not yet reviewed by a native speaker) | `frontend/lib/i18n.tsx` |
| L19 | Reading scanned PDFs (text recognition) | Planned | |
| L20 | Matching learners with projects and internships (opportunity agent) | Planned | `docs/AI_AGENT_GUIDE.md` section 7 |

### 6.2 Mentor

| ID | Requirement | Status | Where to check |
| --- | --- | --- | --- |
| M1 | Mentor profile; see mentees' courses and progress | Shipped | `frontend/app/(app)/mentor`; `services/mentoring_service.py` |
| M2 | Log mentoring sessions | Shipped | same |
| M3 | Notified when matched with a learner | Shipped | `services/notification_service.py` |
| M4 | AI-suggested mentor matches from goals and expertise | Planned | `docs/AI_AGENT_GUIDE.md` section 7 |

### 6.3 Instructor

| ID | Requirement | Status | Where to check |
| --- | --- | --- | --- |
| I1 | Course editor: drafts, modules, lessons, Markdown preview, reorder, autosave with reasons when a save is blocked | Shipped | `frontend/app/(app)/admin/courses`; `e2e/admin.spec.ts` |
| I2 | Author course quizzes | Shipped | same |
| I3 | Upload course PDFs; approve and index them in the background (status processing, ready or failed with retry) | Shipped | `services/ingestion.py`; migration `010_ingestion_jobs.sql` |
| I4 | "Preview as learner" without recording progress | Shipped | `frontend/app/(app)/admin/courses/[courseId]/preview` |
| I5 | Tutor-answer review queue: unhelpful answers and answers not supported by materials; learners not named; instructors see only their own courses | Shipped | `frontend/app/(app)/admin/tutor-answers`; `services/tutor_review.py` |
| I6 | Course analytics: 8 weeks of enrolments and completions, per-lesson finish rate with the biggest drop, quiz pass rate, most-missed questions; aggregates only | Shipped | `services/course_analytics.py`; `tests/test_course_analytics.py` |
| I7 | Grade written answers the AI could not mark, limited to courses the instructor created or teaches | Shipped | `frontend/app/(app)/admin/reviews`; `services/review_service.py` |
| I8 | Group uncovered questions by topic so the biggest gaps show first | Planned | |

### 6.4 Admin

| ID | Requirement | Status | Where to check |
| --- | --- | --- | --- |
| A1 | Publish, archive, restore courses; publishing needs a lesson with content and a saved quiz (checklist shown) | Shipped | `services/course_management_rules.py`; `tests/test_course_management_rules.py` |
| A2 | Find people by email or name; add or remove roles | Shipped | `services/user_admin.py`; `tests/test_admin_tools.py` |
| A3 | Assign mentors to learners | Shipped | `frontend/app/(app)/admin/mentoring` |
| A4 | Revoke certificates | Shipped | `frontend/app/(app)/admin/certificates` |
| A5 | Several organisations on one deployment with their own admins, courses and AI budgets | Planned | see section 7.6 |
| A6 | Separate approver for course materials (author cannot approve own material) | Planned | open security item, section 7.5 |

### 6.5 Public visitor and demo

| ID | Requirement | Status | Where to check |
| --- | --- | --- | --- |
| P1 | Landing page explaining problem, method, evidence loop, architecture, plans; interactive explainer with three labelled sample questions | Shipped | `frontend/app/page.tsx`, `frontend/lib/landing-content.ts` |
| P2 | Team section rendered only from real entries in `frontend/lib/team.ts` (currently empty, so hidden) | Shipped (content pending) | `frontend/lib/team.ts` |
| P3 | Certificate check without an account | Shipped | `frontend/app/verify` |
| P4 | Offline demo: `cd frontend && npm run demo`, mock Auth and API in memory, one-click sample accounts, scripted tutor scenarios, persistent banner with "Reset demo" | Shipped | `frontend/scripts/demo.mjs`, `frontend/e2e/mock-server.mjs`, `frontend/components/demo-banner.tsx` |
| P5 | Demo UI absent from real builds (build-time flag `NEXT_PUBLIC_DEMO_MODE`) | Shipped | `frontend/lib/demo.ts` |

## 7. Non-functional requirements

### 7.1 Accessibility

| Requirement | Status |
| --- | --- |
| WCAG 2.1 A/AA checked with axe on every main page, desktop and phone sizes, light and dark themes | Shipped (`frontend/e2e/a11y.spec.ts`) |
| Visible focus rings; keyboard access to every control, including the evidence-trail disclosure (`aria-expanded`) | Shipped |
| Colour never the only signal (status badges have a dot and text; evidence rows have numbers and "Cited / Not cited / Below the line" labels) | Shipped |
| Touch targets at least 36 px, 44 px for primary actions | Shipped (`frontend/components/ui.tsx` button sizes) |
| Motion switched off under `prefers-reduced-motion` | Shipped (`frontend/app/globals.css`, `components/reveal.tsx`, `components/celebrate.tsx`) |
| Manual screen-reader and keyboard test before a pilot | Planned [TEAM: schedule and record] |

### 7.2 Bilingual

| Requirement | Status |
| --- | --- |
| English and Kiswahili on every page, switchable at any time; Kiswahili downloaded only when chosen | Shipped |
| Tutor and AI agents reply in the learner's preferred language | Shipped (behaviour not measured against a live model in this session) |
| Native-speaker review of all Kiswahili interface copy and of AI replies | Planned [TEAM: name the reviewer and date] |

### 7.3 Mobile and offline

| Requirement | Status |
| --- | --- |
| Phone-first layout (bottom tabs on phones and tablets) | Shipped |
| Installable PWA; recently visited pages work without a connection; offline page otherwise | Shipped |
| Offline answers from the tutor | Not planned: the tutor needs the model and the database |
| Tested on real low-end devices and real 3G networks | Planned. Not measured |

### 7.4 Performance budgets

Budgets enforced in CI (measured values are in `docs/competition/evidence/`):

| Budget | Limit | Measured 2026-12-07 (local production build, mock API) |
| --- | --- | --- |
| First-load JavaScript, public pages | 168 kB gzipped | Landing 166.0 kB (2026-12-15, after the Next.js 16 upgrade) |
| First-load JavaScript, signed-in pages | 200 kB gzipped (course editor 210 kB, sign-in pages 190 kB) | Tutor 197.6 kB (2026-12-15, after the Next.js 16 upgrade) |
| Lighthouse performance score (simulated mid-range phone, slow 4G) | at least 0.9 | Landing 1.0, tutor 0.99 |
| Largest contentful paint | at most 2,500 ms | Landing 633 ms, lesson 1,233 ms |
| Total blocking time | at most 300 ms | Tutor 105 ms |
| Cumulative layout shift | at most 0.1 | Tutor 0.017 |

API throughput on one 4-vCPU machine with a read-only mix of 11 endpoints (no AI endpoints) is in
`BLECA_AI_COMPETITION_SCORECARD.md` (scalability and performance) and in
`docs/competition/evidence/loadtest/`. AI answer latency and cost
have **not** been measured. Targets to set for a pilot: [TEAM: choose a target for time to first
tutor token and for full answer time, then measure with a live key].

### 7.5 Privacy and security

| Requirement | Status |
| --- | --- |
| Sign-in through Supabase Auth; JWT verified server-side; role checked on every route | Shipped |
| Learners can only reach their own data; tutor only searches the learner's enrolled courses | Shipped |
| Data export and account deletion; deleted account's old token refused | Shipped |
| Error reports scrubbed of emails, tokens and query strings; no monitoring script in the browser | Shipped |
| Content-Security-Policy and security headers; request ids | Shipped |
| Request body size limits (413) and rate limits keyed on the trusted proxy's address | Shipped |
| Dependency scans in CI (npm audit, pip-audit) | Shipped |
| Shared rate-limit store across instances and a global AI spend cap | Planned (open item) |
| Separation of duties for approving course materials | Planned (open item) |
| Limits on quiz retakes | Planned (open item) |
| AI log retention policy | Planned (open item) |
| Privacy notice reviewed by whoever is responsible for data protection, against applicable law | Planned [TEAM: confirm reviewer and applicable law] |

### 7.6 Scalability and tenancy

| Requirement | Status |
| --- | --- |
| Batched data reads (no N+1 queries on the profile endpoint) | Shipped |
| Faster exact similarity function for retrieval (migration 014) | Shipped |
| Approximate nearest-neighbour index (pgvector with HNSW) and filtering by course before scoring | Planned |
| More than one API worker in production; connection pooling | Planned |
| Tenant id on courses, enrolments and materials; per-tenant admins and AI budgets | Planned |

### 7.7 Reliability and operations

| Requirement | Status |
| --- | --- |
| Migrations applied on every deploy, idempotent, under an advisory lock | Shipped (`backend/app/migrate.py`) |
| `/health` and `/health/ready` (reports pending migrations); uptime workflow | Shipped |
| Every AI run logged with input, output, tokens, latency and errors | Shipped (`ai_agent_runs`) |
| Staging smoke test before a pilot | Documented (`docs/STAGING_SMOKE_TEST.md`); not run in this session |

## 8. AI requirements and guardrails

| ID | Requirement | Status |
| --- | --- | --- |
| AI1 | Agents return a proposal parsed by a Pydantic schema; a service validates it against business rules before writing | Shipped |
| AI2 | Tutor retrieval limited to approved materials in the learner's enrolled courses | Shipped |
| AI3 | Only excerpts with relevance at or above `TUTOR_MIN_SIMILARITY` (default 0.45) are given to the model | Shipped |
| AI4 | The backend accepts only citations of excerpts it actually supplied; an answer without a valid citation is labelled "General guidance", never "From course materials" | Shipped |
| AI5 | Evidence trail stored with each answer and shown on request | Shipped |
| AI6 | Learner text and material text wrapped in tags and declared as data (prompt-injection control) | Shipped |
| AI7 | Roadmap course ids validated; prerequisites enforced in code | Shipped |
| AI8 | Grading: objective questions in code; AI grades short and code answers against the reference answer as a rubric; points clamped to each question's maximum; feedback that repeats a reference answer is withheld; people grade what the AI cannot | Shipped |
| AI9 | Per-user hourly AI limit (`AI_RATE_LIMIT_PER_HOUR`, default 60, counts runs in progress); timeout (`AI_TIMEOUT_SECONDS`, 45); output cap (`AI_MAX_OUTPUT_TOKENS`, 8192) | Shipped |
| AI10 | Friendly error (502) when the model fails; the failure is logged | Shipped |
| AI11 | A golden set of about 20 questions with expected behaviour, re-run after any prompt or model change | Planned (recommended in `docs/AI_AGENT_GUIDE.md`; not run) |
| AI12 | Measured answer quality: grounding precision, citation validity, Kiswahili quality, latency, cost per answer | Planned. **Not measured**: no Gemini key was available in the test environment |
| AI13 | Global AI spend cap across all users | Planned |
| AI14 | Check of Google's data-use terms for the Gemini tier used, since learner data is involved | Planned [TEAM: confirm tier and terms] |

## 9. Success metrics for a pilot

These are **targets to measure**, not results. No pilot has run. Baselines are unknown and must be
collected first. [TEAM: set target values with the pilot partner before starting.]

| Area | Metric | How to collect | Target |
| --- | --- | --- | --- |
| Trust in tutor | Share of tutor answers rated helpful | Existing rating buttons | [TEAM: set] |
| Grounding | Share of answers with verdict `grounded`, per course | `tutor_messages.evidence` | [TEAM: set] |
| Grounding quality | Share of grounded answers a reviewer judges correctly supported by the cited page | Reviewer sample using `docs/AI_PILOT_CHECKLIST.md` | [TEAM: set] |
| Loop to staff | Median days from a question entering the review queue to new approved material for that topic | Review queue plus material approval dates | [TEAM: set] |
| Loop effect | Share of repeated uncovered questions that become grounded after material is added | Evidence verdicts over time | [TEAM: set] |
| Progress | Lesson finish rate and biggest drop per course | Course analytics | [TEAM: set] |
| Completion | Share of enrolled learners who complete a course within a set period | Enrolments and completions | [TEAM: set] |
| Learning | Score change between placement and course quiz on matched skills | Assessment results | [TEAM: set] |
| Language | Share of sessions in Kiswahili; native-speaker rating of Kiswahili replies | Profile language, reviewer sample | [TEAM: set] |
| Access | Share of sessions on phones; share of offline page loads | Privacy-respecting aggregate counts [TEAM: decide whether to add] | [TEAM: set] |
| AI cost | Tokens and cost per active learner per month | `ai_agent_runs` | [TEAM: set] |
| AI latency | Time to first token and full answer time, p50 and p95 | `ai_agent_runs` | [TEAM: set] |
| Inclusion | Share of women among active learners and completers (only if collected with consent) | Optional profile field, not yet built | [TEAM: decide] |

## 10. Release plan

| Phase | Scope | Status |
| --- | --- | --- |
| 0. MVP | All features marked Shipped above; CI with backend, database, browser, accessibility and performance checks | Done |
| 1. Competition | Evidence trail, offline demo mode, rebuilt landing page, security fixes F1 to F5 and F8 (partial), data-layer performance fix, screenshots | Done on branch `claude/sweet-mccarthy-zaqhiz` (not yet merged or deployed [TEAM: confirm]) |
| 2. Pilot readiness | Deploy migrations 012 to 014; native Kiswahili review; run the golden set and the pilot AI checklist with a live key; measure AI latency and cost; staging smoke test; privacy review; real course PDFs; two or more API workers | Planned |
| 3. Pilot | One cohort with one partner [TEAM: supply partner once agreed]; collect the metrics in section 9 | Planned |
| 4. After pilot | pgvector with HNSW; shared rate limits and global AI spend cap; separate material approver; grouping of uncovered questions by topic; scanned-PDF text recognition; mentor-matching and opportunity agents; multi-tenancy if institutions need it | Planned |

## 11. Open questions

1. Who are the first pilot learners and which organisation hosts the pilot? [TEAM: supply]
2. Which courses will be offered first, and who owns their PDFs and their licences? [TEAM: supply]
3. Is 0.45 the right relevance line for real course material? It should be tuned with the golden set.
4. What answer latency and cost per learner are acceptable on Gemini 2.5 Flash? Not measured.
5. Which data-protection law and obligations apply to the pilot, and who signs off the privacy notice? [TEAM: confirm]
6. Should learners be able to retake quizzes without limit? Currently unlimited.
7. Should the tutor give general guidance at all when the materials do not cover a question, or
   refuse? Currently it gives clearly labelled general guidance.
8. Will institutions need their own branded tenant, or is one deployment per institution enough at first?
9. Who reviews the Kiswahili copy and AI replies, and how often? [TEAM: supply]
