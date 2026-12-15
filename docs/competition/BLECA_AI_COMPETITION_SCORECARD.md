# BLECA AI: competition scorecard

Date: 2026-12-07.

This is a self-assessment written the way a strict judge would score the project, before and after
the competition-readiness work on branch `claude/sweet-mccarthy-zaqhiz`. It is an internal
estimate, not a mark from any judge.

**The competition's official criteria are not known.** The rubric below is a general 100-point
rubric for software and AI innovation competitions. [TEAM: map to the official rubric. Supply the
competition name, rules, criteria, weights, dates and time limits, then re-score against them.]

## 1. Summary

| # | Criterion | Max | Initial (commit `55aac43`) | Final (now) | Change |
| --- | --- | --- | --- | --- | --- |
| 1 | Problem and relevance | 10 | 7 | 8 | +1 |
| 2 | Innovation | 15 | 8 | 11 | +3 |
| 3 | AI depth and responsible AI | 15 | 11 | 12 | +1 |
| 4 | Product completeness | 15 | 13 | 14 | +1 |
| 5 | UX, design and accessibility | 10 | 8 | 9 | +1 |
| 6 | Engineering quality, testing and security | 10 | 8 | 9 | +1 |
| 7 | Scalability and performance | 5 | 2 | 3 | +1 |
| 8 | Impact, sustainability and business model | 10 | 3 | 6 | +3 |
| 9 | Demo and presentation readiness | 10 | 3 | 9 | +6 |
| | **Total** | **100** | **63** | **81** | **+18** |

```mermaid
xychart-beta
    title "Initial vs final score by criterion"
    x-axis ["Problem", "Innovation", "AI", "Completeness", "UX", "Engineering", "Scale", "Impact", "Demo"]
    y-axis "Points" 0 --> 15
    bar [8, 11, 12, 14, 9, 9, 3, 6, 9]
    line [7, 8, 11, 13, 8, 8, 2, 3, 3]
```

In the chart, bars are the final scores and the line is the initial scores. The maximum differs by criterion (see the table).

Commits behind the change: `93c7947` design and plan; `97e4416` evidence backend; `4ccef31`
evidence UI and fix F1; `f9e4744` fix F2 and output-token cap; `3ce014e` demo mode; `00efcdc` demo
build hygiene; `8e8745b` landing page; `35f543d` performance; `3e8ec88` forwarded-address and body
limit fixes; `8acd9d9` grader leak fix; `69cbffc` screenshots.

## 2. Criterion by criterion

### 2.1 Problem and relevance: 7 to 8 of 10

**Evidence.** The landing page now names four concrete problems (confident wrong chatbot answers,
one course order for everyone, teachers blind to uncovered questions, English-only and
connection-dependent material) in `frontend/lib/landing-content.ts`. The product answers each one:
evidence trail, placement and roadmap, review queue, Kiswahili and offline pages. The PRD
(`BLECA_AI_PRD.md` section 2) ties requirements to these problems. External context (internet use
in Tanzania 31.2% in 2024, World Bank WDI) is cited in `BLECA_AI_BUSINESS_MODEL.md`.

**Why it moved.** Before, the problem was never stated on the landing page and BLECA SMARTLABS was
not named.

**What would raise it.** Interviews or a survey with learners and trainers in Tanzania showing these
problems are real and ranked; one institution confirming the need in writing.

### 2.2 Innovation: 8 to 11 of 15

**Evidence.** The evidence trail: verdict computed in code (`grounding_verdict`,
`backend/app/services/pure.py`), citations accepted only for excerpts the backend supplied,
per-excerpt relevance against the 0.45 line, stored in `tutor_messages.evidence` (migration
`sql/012_tutor_evidence.sql`), shown in `frontend/components/evidence-view.tsx` in both languages.
The loop to instructors through the review queue (`backend/app/services/tutor_review.py`,
`frontend/app/(app)/admin/tutor-answers`). The landing-page explainer makes it understandable
quickly. Tests: `backend/tests/test_pure.py`, `test_tutor_stream.py`, `test_tutor_history.py`,
`tests/integration/test_postgres.py`, `frontend/e2e/learner.spec.ts`.

**Why it moved.** Before, grounding existed but the evidence was computed and discarded, so the
differentiator was invisible.

**What would raise it.** The material-gap radar (uncovered questions grouped by topic, Planned);
evidence that learners use the trail to calibrate trust; measured grounding precision.

### 2.3 AI depth and responsible AI: 11 to 12 of 15

**Evidence.** Four Gemini agents (profiling, roadmap, tutor with streaming, assessment) under one
pattern: schema-validated proposals, services commit (`backend/app/agents/`,
`docs/AI_AGENT_GUIDE.md`). Retrieval limited to approved materials in enrolled courses; learner and
material text wrapped as data; roadmap ids validated and prerequisites enforced in code; grades
clamped; per-user hourly limit, timeout, and (new) output-token cap of 8,192; every run logged in
`ai_agent_runs`. New this session: grader feedback that repeats a reference answer is withheld (F5).

**Why it moved.** Evidence trail adds transparency; output cap and grader-leak fix close two
responsible-AI gaps.

**What would raise it.** Running the golden set of about 20 questions with a live key and
publishing grounding precision, citation validity, Kiswahili quality, latency and cost; a global AI
spend cap; separation of duties for approving materials.

### 2.4 Product completeness: 13 to 14 of 15

**Evidence.** Full learner journey from sign-up to verifiable certificate, mentoring, notifications,
PWA, privacy export and deletion; staff course editor, publish checklist, review queue, analytics,
human grading, roles and certificate revocation (`README.md`; PRD section 6). Offline demo mode
(`frontend/scripts/demo.mjs`) makes all of it showable.

**What would raise it.** Mentor-matching and opportunity agents (Planned), scanned-PDF text
recognition (Planned), multi-tenancy for institutions (Planned).

### 2.5 UX, design and accessibility: 8 to 9 of 10

**Evidence.** A distinct design system (warm paper, forest green, marigold; Fraunces and Instrument
Sans; route motif) documented in `BLECA_AI_DESIGN_SYSTEM.md`. axe WCAG 2.1 A/AA checks on every
main page in light and dark themes, desktop and phone (`frontend/e2e/a11y.spec.ts`). Evidence trail
designed so colour is never the only signal; keyboard-accessible disclosure. Reduced motion
respected. Screenshots at three sizes in `docs/competition/screenshots/`.

**What would raise it.** Usability sessions with beginner learners in both languages; a manual
screen-reader pass; native Kiswahili review of all copy.

### 2.6 Engineering quality, testing and security: 8 to 9 of 10

**Evidence.** 414 backend tests pass (366 before), including PostgreSQL integration tests;
81 Playwright runs pass (desktop and mobile, 10 spec files, 6 Lighthouse page budgets; both counts
re-run on 2026-12-15), with a CSP
violation check on every test; lint and typecheck clean; bundle budgets in CI
(`.github/workflows/ci.yml`). Security review on 2026-12-07: no Critical or High findings; npm audit
0 vulnerabilities in production dependencies; pip-audit none known; no secrets found in git history.
Fixed with tests: F1 (instructor access to other courses' attempts, Medium), F2 (deleted account's
token, Medium), F3 (spoofable forwarded address for rate limits), F5 (grader leak, Medium), F8
partial (body size limits), and a missing-subject token returning 500.

**What would raise it.** Closing the open items: shared rate-limit store and global AI spend cap;
separate approver for materials; quiz retake limits; names visible in other users' notifications
and audit details; 60-second role cache; informational hardening (public API docs page, CSP
`unsafe-inline`, unpinned Python dependencies, CI token permissions, AI log retention, CORS
credentials, JWT issuer check).

### 2.7 Scalability and performance: 2 to 3 of 5

**Evidence** (all in `docs/competition/evidence/`). Same machine (4 vCPU, 16 GB, PostgreSQL 16 on
loopback), read-only mix of 11 endpoints, no AI endpoints, one worker, before and after the
data-layer fix:

| Concurrency | Before req/s | Before p95 | After req/s | After p95 |
| --- | --- | --- | --- | --- |
| 1 | 62.5 | 73 ms | 176.6 | 13 ms |
| 10 | 43.1 | 1,009 ms | 131.0 | 185 ms |
| 50 | 43.4 | 2,146 ms | 131.6 | 566 ms |

`/learner/profile` median at one user: 68.6 ms to 11.4 ms. With 4 workers after the fix: 471.5 req/s
at 10 concurrent (p95 51 ms). Retrieval similarity function about 2x faster (migration 014).
Lighthouse on a local production build: landing 1.0 (LCP 633 ms), AI tutor 0.99 (LCP 1,006 ms).

**What would raise it.** pgvector with HNSW and filtering by course before scoring; two or more
workers in production; a shared rate-limit store; connection pooling; measuring AI latency and
real-network behaviour.

### 2.8 Impact, sustainability and business model: 3 to 6 of 10

**Evidence.** `BLECA_AI_BUSINESS_MODEL.md` sets out segments, value propositions, channels, revenue
options, cost drivers, a unit-economics template with formulas, go-to-market phases, risks, SDG
alignment and an impact-measurement plan, all labelled as hypotheses. PRD section 9 lists pilot
metrics to collect. The product already logs what is needed to measure AI cost per learner
(`ai_agent_runs`) and progress (course analytics).

**Why it moved.** Before, there was no written model, no metrics plan and no SDG reasoning.

**What would raise it.** A signed pilot, letters of support, any price test, measured AI cost per
learner, real hosting costs, and named team members. [TEAM: supply what exists.]

### 2.9 Demo and presentation readiness: 3 to 9 of 10

**Evidence.** `cd frontend && npm run demo` runs the whole app offline against an in-memory mock of
Auth and the API, with one-click sample accounts, scripted tutor scenarios (grounded and below the
line), a persistent banner saying it is an offline demo, and "Reset demo". Real builds contain none
of the demo UI. Landing page tells the story in order. Sixteen screenshots (five views at desktop, tablet and phone sizes, plus the staff review queue on desktop).
Pitches and supporting documents in `docs/competition/`.

**Why it moved.** Before, a demo needed Supabase, PostgreSQL and a Gemini key all working at the
venue.

**What would raise it.** A timed rehearsal with Q&A; team section filled; the demo laptop checklist
in `BLECA_AI_FINAL_READINESS_CHECKLIST.md` completed.

## 3. Why the score is not higher

Stated plainly, so the team can answer these questions before a judge asks:

1. **No real users, pilot, partners or learning-outcome data.** Nothing in the repository shows
   use or impact. This limits criteria 1, 2 and 8.
2. **AI quality, latency and cost are unmeasured.** No Gemini key was available in the test
   environment. There are no accuracy, hallucination-rate or learning-gain figures. The demo's AI
   replies are pre-written.
3. **Retrieval is still exact and linear** in the number of chunks (about 0.3 ms per chunk before
   the new function, about half that after); no vector index yet.
4. **One API worker in production** (`render.yaml`); worker count depends on the hosting plan.
5. **Business model is hypotheses only**: no prices tested, no costs actually paid recorded.
6. **Team section is empty** (`frontend/lib/team.ts`), deliberately, until real people are supplied.
7. **Kiswahili is not natively reviewed.**
8. **Open security items** at Medium and Low level remain (listed in 2.6).
9. **Single-tenant**: an institution offering needs either one deployment per institution or the
   planned multi-tenancy work.
10. **The rubric is our own**, not the competition's.

## 4. Fastest ways to add points (in order of effort to value)

| Action | Criteria helped | Effort | Owner |
| --- | --- | --- | --- |
| Fill `frontend/lib/team.ts` with real names and roles (with consent) | 8, 9 | Low | [TEAM] |
| Rehearse the pitch and Q&A against section 3 | 9 | Low | [TEAM] |
| Native-speaker review of Kiswahili copy | 1, 5 | Low to medium | [TEAM] |
| Run the golden set and `docs/AI_PILOT_CHECKLIST.md` with a live key; record latency and tokens | 2, 3, 7, 8 | Medium | [TEAM] |
| Get one letter of intent from a training centre or college (only if genuine) | 1, 8 | Medium | [TEAM] |
| Deploy migrations 012 to 014 and the branch to the live environment | 4, 9 | Medium | [TEAM] |
| pgvector with HNSW | 7 | Medium to high | [TEAM] |
