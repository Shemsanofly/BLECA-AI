# BLECA AI: system assessment

Date: 2026-12-07. Branch: `claude/sweet-mccarthy-zaqhiz`. Baseline for "before": commit
`55aac43` (start of the competition-readiness work). "Now": commit `69cbffc` plus the
documents in this folder.

This document says what BLECA AI is, what can be shown working today, and how it holds up
under a judge-style review. It lists the weaknesses found, in priority order, and says for
each one whether it was fixed, improved or is still open. Where something is not known, it
says so.

Related documents in this folder:

- `BLECA_AI_SYSTEM_ARCHITECTURE.md`: components, data, deployment, proposed target design.
- `BLECA_AI_AI_TECHNICAL_REPORT.md`: agents, retrieval, evidence trail, evaluation plan.
- `BLECA_AI_PERFORMANCE_REPORT.md`: load tests, retrieval benchmark, Lighthouse, budgets.
- `BLECA_AI_SECURITY_AUDIT.md`: public security audit summary.

## 1. What the system is

BLECA AI is a web learning platform for technology skills, built by BLECA SMARTLABS. It is
aimed at learners in Tanzania and East Africa, most of whom are expected to use a phone, and
at the mentors, instructors and administrators who support them. Every page is available in
English and Kiswahili.

The core idea is an AI tutor that a learner can check. The tutor answers from course PDFs that
staff have approved, cites the material and page it used, and shows under each answer how
the answer was checked against those materials (the "evidence trail"). When the materials do
not cover a question, the answer is labelled as general guidance, and the question reaches a
staff review queue so an instructor can add material.

Status: a working MVP with automated tests and continuous integration, deployable to Render
(API), Vercel (web app), Supabase (sign-in and PDF storage) and PostgreSQL. There is no
evidence in the repository of real users, pilots, partners, revenue or learning-outcome data,
and this document does not claim any.

## 2. What works today (built and tested)

| Area | What is built | How it is tested |
|---|---|---|
| Learner onboarding | Profile, placement assessment of about ten questions, AI roadmap of published courses in prerequisite order | Pure-function tests for ordering; e2e first-run test (sign-up to roadmap) |
| Learning | Markdown lessons with progress; course quizzes whose pass mark completes the course | Unit, PostgreSQL integration and e2e tests |
| AI tutor | Answers grounded in approved course PDFs, citations (material, page, excerpt), history, stop mid-answer, follow-up suggestions, helpful/not-helpful rating with a note | Stream tests, history round-trip, e2e tests |
| Evidence trail | Verdict plus every retrieved excerpt with rank, relevance, threshold, cited or not, stored with the answer | Unit tests, PostgreSQL integration test, e2e test that opens the trail |
| Written answers | AI grading against reference answers; human grading of answers the AI could not mark | Unit and integration tests, e2e grading test |
| Mentoring | Mentor assignment, mentor profiles, sessions | Integration and e2e tests |
| Certificates | Issued on course completion, public verification page, revocation | Integration and e2e tests |
| Notifications | In-app, plus email when SMTP is configured | Backend tests; e2e notification test |
| Staff tools | Course editor with autosave, publish checklist, "preview as learner", tutor-answer review queue, course analytics (aggregates only), role management | e2e and integration tests |
| Privacy | Privacy notice, data export, account deletion | Integration and e2e tests |
| Offline use | Installable PWA; recently visited pages open offline | e2e test |
| Accessibility | Keyboard navigation, skip link, page titles; axe checks in light and dark themes | Playwright with axe |
| Offline demo mode | Whole app runs on one laptop against a local mock server with labelled sample data and pre-written AI replies | Smoke-checked by hand during the session; no automated demo test in CI (the mock server it uses is the one the e2e suite runs against) |

Test totals on 2026-12-07: 412 backend tests pass (366 at the start of the session), including
PostgreSQL integration tests. Playwright: 78 runs pass across desktop and mobile projects in 10
spec files plus 6 Lighthouse page budgets. Lint and typecheck are clean. Bundle budgets are
enforced in CI. Re-run on 2026-12-15 after later changes: 414 backend tests and 81 Playwright
runs pass.

### Planned, not built

- Mentor-matching agent and opportunity agent (designed in `docs/AI_AGENT_GUIDE.md`, not
  implemented).
- Approximate vector search (pgvector with an HNSW index).
- Multi-tenancy (one deployment serving several institutions). See the architecture document.
- An AI evaluation run (golden question set). See the AI technical report.

## 3. How the assessment was done

The review used a 100-point rubric similar to those used by software and innovation
competitions. The actual competition's criteria were not available.
[TEAM: supply the competition name, rules and judging criteria, and re-map this rubric to them.]

| Criterion | Points |
|---|---|
| Problem and relevance | 10 |
| Innovation | 15 |
| AI depth and responsible AI | 15 |
| Product completeness | 15 |
| UX, design and accessibility | 10 |
| Engineering quality, testing and security | 10 |
| Scalability and performance | 5 |
| Impact, sustainability and business model | 10 |
| Demo and presentation readiness | 10 |

Evidence came from reading the code and existing documents, running the test suites, a
read-only OWASP-style security review with dependency scans, local load tests and Lighthouse
runs. All of these were done on 2026-12-07.

### Score summary

The self-assessed score moved from 63 to 81 out of 100 over the session. The full scorecard,
with the reasoning per criterion, is in
[BLECA_AI_COMPETITION_SCORECARD.md](BLECA_AI_COMPETITION_SCORECARD.md). These are internal estimates, not a judge's marks.

The score is held back mainly by: no real users, pilot or learning-outcome evidence; AI answer
quality and latency not measured; retrieval that is still exact and linear in the number of
chunks; a single API worker in production; a business model that is still a set of
hypotheses; an empty team section; Kiswahili copy not reviewed by a native speaker; and several
medium and low security items still open.

## 4. Weaknesses, in priority order

Priority 1 items would most affect a judge's view or a real deployment. Status is as of
2026-12-07.

### Priority 1

| # | Weakness (as found) | Status | What changed or what remains |
|---|---|---|---|
| W1 | The tutor's main differentiator was invisible. Retrieval results (which excerpts were found, how relevant, why an answer was or was not grounded) were computed and then thrown away. | Fixed | Evidence trail: stored in `tutor_messages.evidence` (migration 012), returned with history, shown under each answer in both languages, covered by unit, integration and e2e tests. |
| W2 | The product could not be shown without Supabase, PostgreSQL and a Gemini key all working. A poor venue network would end the demo. | Fixed | Offline demo mode (`npm run demo`) runs against a local mock server with a persistent "offline demo" banner, one-click sample accounts and scripted tutor scenarios. Real builds contain none of the demo UI. |
| W3 | No evidence of real users, a pilot, or learning outcomes. | Open | Nothing in the repository supports a claim of use or impact. A pilot plan with measurable outcomes is needed. [TEAM: supply any pilot, partner or user evidence that exists outside the repository.] |
| W4 | AI quality, latency and cost have never been measured. No accuracy or hallucination figures exist. | Open | An evaluation plan (golden set, metrics, Kiswahili review) is written in the AI technical report. It has not been run. |
| W5 | Security: instructors could list, open and grade written-answer attempts from courses they do not teach (OWASP API1, Medium). | Fixed | Review is now scoped to courses the instructor created or teaches; placement tests are admin-only. Tests added. |
| W6 | Security: a deleted account's still-valid access token re-created the profile on the next request (Medium). | Fixed | Such tokens are now refused with 401. Tests added; index added in migration 013. |

### Priority 2

| # | Weakness (as found) | Status | What changed or what remains |
|---|---|---|---|
| W7 | The dashboard endpoint (`/learner/profile`) issued about 61 SQL statements per request: nested reads were loaded per row, and foreign keys were re-read from the database catalogue on every call. Throughput on one worker was about 42 to 63 requests per second. | Fixed | Nested reads are batched and foreign keys cached per process. Same-database A/B on one worker: about 2.8 to 3 times the throughput at every load level tested; dashboard median latency at one user fell from 68.6 ms to 11.4 ms. |
| W8 | Tutor retrieval is an exact cosine scan over all approved chunks in the learner's courses, with no index. Time grows linearly (about 0.3 ms per chunk in the benchmark). | Improved | A faster `cosine_similarity` (migration 014) roughly halves the time per chunk. Still linear; pgvector with HNSW is the planned next step. |
| W9 | The production API runs a single uvicorn worker. | Open | The load test showed 4 workers give roughly 3.5 times the throughput at 10 concurrent users on the same machine. Raising the worker count depends on the memory of the hosting plan. |
| W10 | Rate limits are held in each server process's memory and there is no global AI spend cap. | Open | Acceptable for one instance. A shared store and an organisation-wide AI budget are needed before running more than one instance. |
| W11 | Kiswahili copy has not been reviewed by a native speaker. | Open | [TEAM: arrange a native-speaker review of the interface and of sample tutor answers.] |
| W12 | The landing page did not state the problem, did not name BLECA SMARTLABS, and did not show how the system works. | Fixed | Rebuilt landing page with the problem, a five-step "how it works", an interactive evidence explainer using clearly labelled sample data, "Today vs Planned", and a footer naming BLECA SMARTLABS. |

### Priority 3

| # | Weakness (as found) | Status | What changed or what remains |
|---|---|---|---|
| W13 | No upper bound on the length of each model reply. | Improved | `AI_MAX_OUTPUT_TOKENS` (default 8192) caps every model call. A global spend cap is still open (W10). |
| W14 | A learner's written answer could try to persuade the grader to quote the reference answer in its feedback (prompt injection, Low). | Fixed | Feedback or comments that repeat a reference answer are withheld and replaced with a neutral message; the score is unchanged. |
| W15 | Rate limits keyed on a client-supplied header entry that could be changed by the caller (Low). | Fixed | Keyed on the address added by the trusted proxy. |
| W16 | Request bodies were read fully before any size check (Low). | Fixed | Bodies are capped before parsing (2 MiB; PDF limit plus envelope on uploads); oversized requests get 413. |
| W17 | Single-tenant: one organisation's data per deployment, no tenant identifier in the data model. | Open | Assessment and a staged migration path are in the architecture document. Not built. |
| W18 | Business model and sustainability are hypotheses only; the team section is empty. | Open | The landing page's team section renders only from `frontend/lib/team.ts`, which is empty so that nothing is invented. [TEAM: supply team members, roles and the business model evidence.] |
| W19 | Several informational hardening items (see the security audit, open items). | Open | Tracked in the security audit. |

## 5. Strengths

- **Checkable AI answers.** The tutor only treats an answer as "from course materials" when it
  cites an excerpt that the backend actually supplied and that passed the relevance threshold.
  The evidence trail shows the learner why.
- **Agents propose, services commit.** Model output is parsed into Pydantic schemas and then
  checked against business rules (real published course IDs, known skills, prerequisite order,
  grade limits) before anything is written. Objective quiz questions are graded in code, not
  by the model.
- **Every AI run is logged** in `ai_agent_runs` with input, output, token counts, latency and
  errors, and counts towards a per-user hourly limit even while it is still running.
- **Retrieval is scoped** to approved materials in the learner's enrolled courses only.
- **Closed feedback loop for staff.** Unhelpful and not-from-materials answers reach a review
  queue (learners are not named), and course analytics show where learners stop.
- **Test and CI discipline.** Fresh-database migrations run twice in CI, PostgreSQL integration
  tests, dependency audits, lint, typecheck, Playwright on desktop and mobile, axe checks in
  both themes, a Content-Security-Policy violation check on every e2e test, Lighthouse budgets
  and JavaScript bundle budgets.
- **Built for low-end phones and weak connections.** Lighthouse performance scores of 0.99 to
  1.0 on six key pages under simulated mobile conditions; Kiswahili strings load only when
  chosen; recently visited pages open offline.
- **Privacy basics.** Data export, account deletion, aggregates-only analytics, scrubbed error
  reports.
- **Honest presentation.** Sample data and pre-written AI replies are labelled as such in the
  demo and on the landing page.

## 6. Risks

| Risk | Likelihood | Impact | Mitigation in place | Further mitigation |
|---|---|---|---|---|
| Tutor gives a wrong answer that looks authoritative | Medium (not measured) | High for learners | Grounding rules, citation validation, "General guidance" label, evidence trail, rating and review queue | Run the golden-set evaluation before any pilot; review a sample of answers each week |
| Kiswahili answers or interface text are unclear or wrong | Medium (not reviewed) | Medium | None beyond model instructions | Native-speaker review of UI and sample answers |
| AI costs grow faster than expected | Unknown (cost not measured) | Medium | Per-user hourly limit, timeout, output-token cap, flash-tier model | Organisation-wide daily budget, shared rate-limit store, cost per answer measured in the evaluation |
| Retrieval becomes slow as materials grow | Medium once courses add many PDFs | Medium | Faster cosine function (about 2x) | pgvector with HNSW; filter by course before scoring |
| A single API worker becomes the bottleneck | Medium under real use | Medium | Batched reads (about 3x throughput) | Two or more workers when memory allows; connection pooling |
| Dependency on Gemini and Supabase availability | Low to medium | High for AI features and sign-in | Friendly 502 on model failure; health and readiness checks; offline demo for presentations | Provider fallback for embeddings and generation is not designed yet |
| Over-claiming in the competition | Low if these documents are followed | High for credibility | Facts checked against code and measurements; unknowns marked for the team | Keep `[TEAM: ...]` placeholders until real evidence exists |

## 7. What would most improve the assessment next

1. Run a small pilot with a partner institution and record outcome measures agreed in advance.
   [TEAM: supply partner and pilot details if any exist.]
2. Run the golden-set evaluation and publish quality, latency and cost per answer.
3. Native-speaker review of Kiswahili.
4. Move retrieval to pgvector with an HNSW index, and run two or more API workers.
5. Close the remaining medium-priority security items (shared rate limits with an AI budget,
   two-person content approval).
6. Fill in the team section and a costed business model.
