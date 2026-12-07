# BLECA AI: innovation strategy

Date: 2026-12-07. Everything described as built is in the repository on branch
`claude/sweet-mccarthy-zaqhiz`. Everything marked **Planned** is not built. No user research,
pilot or learning-outcome data exists yet, so this document explains the reasoning and the design,
not measured impact.

## 1. The signature innovation in one paragraph

BLECA AI's tutor shows its working. Under every answer there is a disclosure, "How this answer was
checked", that lists each excerpt the search found in the learner's own course materials, how
relevant each one was on a 0 to 1 scale, the line an excerpt had to pass before the AI was allowed
to use it (0.45), and which excerpts the answer actually cites. A one-sentence verdict says whether
the answer came from the course or is general guidance. The questions the materials could not
answer, and the answers learners rated unhelpful, go to a review queue for course staff. When staff
add material, the next learner who asks gets an answer grounded in it. We call the two parts
together the **evidence loop**: an evidence trail for the learner, and a feedback path to the
instructor.

## 2. Why it matters for beginners

A beginner asking an AI tutor about code has two problems that an experienced developer does not:

1. **They cannot judge the answer.** An answer that is fluent, confident and wrong looks the same to
   them as one that is right. A general-purpose model that is not restricted to the course can also
   use terms, versions or methods the course never taught.
2. **They cannot tell the teacher what is missing.** When a learner is stuck at home at night, the
   gap in the course is invisible to the person who could fix it.

The evidence trail addresses the first by giving the learner something to check that does not
require expertise: a page number in a book they have, an excerpt they can read, and a plain label
("From course materials" or "General guidance"). The review queue addresses the second by turning
each uncovered question into a signal for staff.

Trust here is meant to be **calibrated**, not maximised. The aim is that learners rely on grounded
answers and treat general guidance with care. Whether learners actually behave this way has not
been tested; it is a pilot question (section 7).

## 3. How it works

```mermaid
flowchart TD
    Q["Learner question"] --> E["Question embedded (gemini-embedding-001)"]
    E --> S["Search approved materials in the learner's enrolled courses only"]
    S --> C{"Any excerpts indexed?"}
    C -- "no" --> V1["Verdict: no_materials"]
    C -- "yes" --> T{"Any excerpt at or above 0.45?"}
    T -- "no" --> V2["Verdict: below_threshold"]
    T -- "yes" --> M["Only those excerpts sent to Gemini, as data"]
    M --> A["Answer citing excerpt ids"]
    A --> K{"Cites an excerpt the backend supplied?"}
    K -- "yes" --> V3["Verdict: grounded, labelled From course materials"]
    K -- "no" --> V4["Verdict: not_supported, labelled General guidance"]
    V1 --> R["Evidence stored with the answer"]
    V2 --> R
    V3 --> R
    V4 --> R
    R --> U["Learner opens How this answer was checked"]
    V1 --> Q2["Review queue for course staff"]
    V2 --> Q2
    V4 --> Q2
    U -- "rated not helpful" --> Q2
    Q2 --> F["Staff add or fix material, approve it"]
    F --> S
```

Design decisions, each with the reason:

| Decision | Reason |
| --- | --- |
| Verdict computed by a pure function (`grounding_verdict` in `backend/app/services/pure.py`), not by the model | The label a learner sees must not depend on the model's own claim about itself |
| The backend accepts only citations of excerpts it actually supplied | A model can produce a plausible-looking citation; checking it against the supplied ids rules that out |
| Excerpts below the line are shown to the learner but never given to the model | The learner sees what the search found; the model cannot lean on weak matches |
| Relevance shown as a number with 2 decimals and a bar with a threshold marker | Precise enough to compare rows, simple enough for a beginner; text labels carry the meaning without colour |
| Collapsed by default | Keeps the chat calm; the evidence is one keyboard-accessible click away |
| Stored in a nullable `tutor_messages.evidence` column (migration 012) and returned with history | Evidence is available when a learner reopens a conversation; older answers have no trail and still work |
| Retrieval scoped to the learner's enrolled courses | The trail can never reveal another course's material |
| Review queue does not name learners; instructors see only their own courses | Staff get the signal without surveillance of individuals |
| Same wording in English and Kiswahili (`frontend/components/evidence-view.tsx`) | The explanation must reach the learners who most need it |

Tests that cover it: unit tests for the pure functions (`backend/tests/test_pure.py`), tutor stream
tests (`test_tutor_stream.py`), history round-trip (`test_tutor_history.py`), a PostgreSQL
integration test that builds evidence from real retrieval rows (`tests/integration/test_postgres.py`),
and a Playwright test that opens the trail (`frontend/e2e/learner.spec.ts`).

### What makes the innovation visible to a judge

- The landing page has an interactive explainer with three sample questions, clearly labelled
  "Sample course, excerpts and scores, to show how it works": one grounded, one general
  (`not_supported`), one below the line.
- The offline demo (`cd frontend && npm run demo`) runs the whole app on a laptop with scripted,
  labelled tutor scenarios, so the trail can be shown without a network: "What is a list?" gives a
  grounded answer citing the sample Python handbook page 12; "What is blockchain?" falls below the
  line and is labelled general guidance.
- Screenshots: `docs/competition/screenshots/*-04-tutor-evidence.png`,
  `*-02-landing-explainer-below-line.png` and `desktop-06-admin-tutor-answers.png` (synthetic data).

## 4. How this differs from a generic chatbot tutor

This comparison is qualitative and describes a pattern, not any named product. We have not
benchmarked other products.

| Question | Generic chatbot used as a tutor | BLECA AI tutor |
| --- | --- | --- |
| Where does the answer come from? | The model's general training, unless the user supplies material | Approved course materials of the learner's enrolled courses; anything else is labelled general guidance |
| Can the learner check it? | Usually only by searching elsewhere | Material title, page and excerpt for each cited source, plus relevance scores |
| Who decides if it is "from the course"? | The model's own wording | Code: a valid citation of an excerpt the backend supplied |
| What happens when the course does not cover the question? | The model usually answers anyway | The answer says so, and the question goes to course staff |
| Does the teacher learn anything? | No | Review queue and course analytics, without naming learners |
| Language | Depends on the model | Interface and replies in English or Kiswahili (Kiswahili not yet natively reviewed) |
| Fits a course? | Not tied to a syllabus | Tied to the roadmap, lessons, quizzes and certificates of the same course |

What BLECA AI does **not** claim: that its answers are more accurate than any other product's
(not measured), that it eliminates wrong answers (a grounded answer can still misread its source),
or that learners learn more with it (no outcome data).

## 5. Brainstorm of wow-factor ideas and verdicts

From the design spec (`docs/superpowers/specs/2026-12-07-competition-readiness-design.md`). The
test for each idea was: does it address the learner's problem, and can it be shown reliably live?

| # | Idea | Relevance to the problem | Feasible and reliable live | Verdict | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Evidence trail under every tutor answer: excerpts, relevance against the threshold, which were cited, plain-language verdict | Direct: trust in AI answers | Yes; uses data the tutor already computed | Build | Shipped |
| 2 | Offline demo mode: whole app on a laptop with scripted, labelled sample data and one-click accounts | Removes demo risk | Yes; the e2e mock server already emulated Auth and the API | Build | Shipped |
| 3 | Interactive "how the tutor decides" explainer on the landing page | Makes idea 1 understandable in about 20 seconds | Yes; client-only, labelled as illustrative | Build | Shipped |
| 4 | Material-gap radar: group ungrounded questions per course by topic using embeddings | Strong; closes the loop faster for instructors | Medium; needs clustering and enough questions to be meaningful | Later. The existing review queue already delivers the loop | Planned |
| 5 | Live side-by-side Kiswahili and English answer | Relevant | Needs Gemini live; doubles cost | No; the language switch already shows both languages | Not planned |
| 6 | Mentor-matching agent | Planned in the AI guide | Large; rule-based assignment already exists | Roadmap item | Planned |
| 7 | Animated 3D or decorative hero visuals | None | Yes | Rejected: decoration, not innovation | Not planned |

## 6. Supporting innovations already shipped

These are not new ideas on their own, but together they make the evidence loop credible:

- **Agents propose, services commit.** Every AI output is parsed by a Pydantic schema and checked by
  ordinary code before anything is written: roadmaps contain only real published courses in
  prerequisite order; grades are clamped to each question's points.
- **Grading with a human fallback.** Objective questions are graded in code; the AI grades short
  and code answers against the reference answer; feedback that would quote the reference answer is
  withheld; staff grade what the AI cannot.
- **Every AI run logged** (`ai_agent_runs`) with input, output, tokens, latency and errors, so
  quality and cost can be audited once a live key is used.
- **Built for the learner's context.** Kiswahili on every page, phone-first layout, installable
  app, recently opened pages offline, light JavaScript budgets enforced in CI.

## 7. What we still need to prove

| Claim we want to be able to make | Evidence needed | Status |
| --- | --- | --- |
| Grounded answers are correctly supported by the cited page | Golden set of about 20 questions plus a reviewer sample from a pilot | Not measured |
| The 0.45 line is right for real course PDFs | Relevance distribution on real material; precision and recall of the line | Not measured (tests used synthetic vectors) |
| Learners understand the trail and adjust their trust | Short usability sessions with beginners in both languages | Not done |
| The loop improves courses | Uncovered questions that become grounded after material is added | Not measured |
| Kiswahili explanations are clear | Native-speaker review of interface and AI replies | Not done |
| Answers arrive fast enough on a phone | Time to first token and full answer time with a live key | Not measured |

## 8. Roadmap of next innovations

All items in this section are **Planned**. None is built. Order reflects current thinking and
should be revisited after a pilot.

| Order | Innovation | What it adds to the loop | Main dependency |
| --- | --- | --- | --- |
| 1 | Golden-set evaluation in CI with a live key (scheduled, not on every pull request) | Turns "how the tutor decides" into measured grounding precision and citation validity | Gemini key for a test project; budget |
| 2 | Material-gap radar: uncovered questions grouped by topic per course | Staff see the biggest gaps first instead of a flat list | Enough real questions; embeddings already stored |
| 3 | Threshold tuning per course from reviewer feedback | Fewer weak matches used, fewer good matches discarded | Golden set and pilot data |
| 4 | Text recognition for scanned PDFs | More real course material becomes searchable | OCR choice and cost |
| 5 | Faster retrieval (pgvector with HNSW, filtering by course before scoring) | Keeps answers fast as material grows | Database extension on the host |
| 6 | Mentor-matching agent (suggestions from goals and expertise, confirmed by an admin) | Connects stuck learners to people as well as material | Mentor profiles at scale |
| 7 | Opportunity agent (projects and internships matched to finished skills) | Links completion to next steps | Partners that offer opportunities [TEAM: supply if any] |
| 8 | Per-institution tenants with their own courses, admins and AI budgets | Lets training centres run their own loop | Tenant id across tables (see architecture document) |

## 9. Risks to the innovation

| Risk | Mitigation in place | Still open |
| --- | --- | --- |
| A grounded answer misreads its source | Learner can read the excerpt and page; unhelpful rating sends it to staff | No measured error rate |
| Relevance numbers confuse beginners | Plain-language verdict first; legend explains the scale; trail is collapsed by default | Not tested with learners |
| Prompt injection inside a course PDF | Material text wrapped in tags and declared as data; only approved materials are indexed | Staff can approve their own materials (open item) |
| Cost grows with use | Per-user hourly limit, output-token cap, timeout | No global spend cap; per-process limits |
| Retrieval slows as material grows | Faster exact similarity function (about 2x on benchmark) | Still linear; index planned |
