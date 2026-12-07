# BLECA AI: AI technical report

Date: 2026-12-07. Describes the code in `backend/app/agents/`, `backend/app/services/pure.py`,
`backend/app/services/ingestion.py` and the SQL retrieval functions in `sql/`. Everything in
sections 1 to 7 is built and covered by automated tests. Section 8 is a plan; it has not been
run.

**No measurements of AI quality, latency or cost exist.** The test environment has no Gemini
key, so every automated test replaces the model with a stub. This report contains no accuracy,
hallucination-rate or learning-gain figures because none have been collected.

## 1. Design principle: agents propose, services commit

```mermaid
flowchart LR
  R["Route: JWT and role check"] --> O["Orchestrator"]
  O --> B["BaseAgent: input schema, hourly limit, run log, timeout"]
  B --> AG["Agent: builds prompt from data it is allowed to read"]
  AG --> M["Gemini"]
  M --> V["Pydantic schema validation"]
  V --> BR["Agent-level guards: real IDs, known skills, clamped points"]
  BR --> P["Proposal"]
  P --> S["Service: business rules, then writes"]
  S --> DB[("PostgreSQL")]
```

- One orchestrator (`orchestrator.py`) holds a registry of agents. Each agent is one module with
  one job.
- Agents read what they need but never write learner records. Services decide what is saved.
  For example, the roadmap agent proposes courses; `roadmap_service.save_roadmap` re-orders them
  by prerequisites, adds missing published prerequisites and writes the roadmap.
- Model output is always parsed into a Pydantic schema. Text that does not parse is an error,
  not a partial result.
- All model calls go through one thin wrapper (`llm.py`), which sets the model, temperature and
  output-token cap and records token usage.

## 2. Shared controls in `BaseAgent`

| Control | Setting | Behaviour |
|---|---|---|
| Role check | Per agent (`allowed_roles`) | 403 before anything else runs |
| Input validation | Pydantic input model | 422 with field errors |
| Per-user hourly limit | `AI_RATE_LIMIT_PER_HOUR`, default 60 | Counted from `ai_agent_runs` in the last hour, including runs still in progress. The count and the insert of the new run happen in one transaction under a per-user PostgreSQL advisory lock, so parallel requests cannot all slip past the check. 429 when reached. |
| Timeout | `AI_TIMEOUT_SECONDS`, default 45 | Applies to the whole run, including the full length of a streamed answer |
| Output cap | `AI_MAX_OUTPUT_TOKENS`, default 8192 | Passed to every model call. On Gemini 2.5 models, "thinking" tokens count towards it. |
| Error handling | | Any model error, timeout or invalid output becomes a 502 with a friendly message; the detail is kept in the run log |
| Run log | `ai_agent_runs` | Agent, user, input, output, status (`running`, `success`, `error`, `blocked`), model, tokens in and out, latency in ms, error text. A run is closed even if the learner disconnects mid-stream. |

## 3. The agents

Model: `gemini-2.5-flash` (configurable with `GEMINI_MODEL`) for all four agents.
Embeddings: `gemini-embedding-001`, 768 dimensions.

### 3.1 Profiling agent

| | |
|---|---|
| Job | Suggest a starting level, a learning track and skills to focus on, from the learner's own description |
| Inputs | Interests (1 to 10 items), goals (3 to 1000 characters), education level, self-reported level; the list of approved skills from the database |
| Output | `ProfileAnalysis`: summary, suggested level, recommended track, focus skills, skills to assess |
| Guards | Learner text is wrapped in `<learner_input>` and declared as data. Focus skills that are not in the approved skills list are dropped. A level other than beginner, intermediate or advanced becomes beginner. |

### 3.2 Roadmap agent

| | |
|---|---|
| Job | Pick 3 to 8 published courses for the learner, each with a one-sentence reason |
| Inputs | Learner profile, current skills, enrolments, the published catalogue with each course's skills and prerequisites, hours per week (1 to 60), notes (up to 500 characters) |
| Output | `RoadmapDraft`: rationale and items (course ID, skill, reason) |
| Guards | Context wrapped in `<learner_context>` as data. Course IDs not in the published catalogue are dropped, duplicates removed; if nothing valid remains the run fails. The service then orders courses so prerequisites come first, adds missing published prerequisites, and skips completed courses (`order_with_prerequisites`, a pure function with unit tests). |

### 3.3 Tutor agent

| | |
|---|---|
| Job | Answer a learner's question from approved course materials, with citations; say clearly when the materials do not cover it |
| Inputs | Question (2 to 2000 characters), optional course and conversation; the learner's enrolled courses, preferred language, level, and the last six messages of their own conversation |
| Output | `TutorOutput`: answer (Markdown), grounded flag, cited chunk IDs, sources (material title, page, excerpt), optional practice exercise, up to three follow-up questions, evidence trail |
| Guards | Retrieval limited to approved materials in enrolled courses (403 for a course the learner is not enrolled in; 404 for another learner's conversation). Excerpts, history and question wrapped in tags as data. Citations accepted only for excerpts the backend supplied. "Grounded" requires at least one valid citation. Follow-ups tidied in code (no blanks, repeats or overlong items, at most three). |
| Modes | `POST /ai/tutor` (one JSON reply) and `POST /ai/tutor/stream` (server-sent events, used by the web app). Temperature 0.4. |

### 3.4 Assessment agent

| | |
|---|---|
| Job | Grade written (short-answer and code) answers on the placement assessment and write feedback |
| Inputs | The attempt's questions and answers; reference answers used as a rubric; the learner's language |
| Output | `AssessmentReview`: points per written answer, feedback, up to three strengths and three gaps |
| Guards | Multiple-choice questions are graded in code (`grade_objective`), never by the model; the model only sees whether they were answered correctly. Points are clamped to each question's maximum and grades for unknown question IDs are dropped. Feedback or comments that repeat a reference answer (six consecutive words of it, or all of a shorter one) are withheld and replaced with a neutral message in the learner's language; the score is unchanged. AI feedback is best-effort: if the model fails, the attempt is still scored and written answers wait for a human grader. |

Course-quiz written answers are not sent to the model; staff grade them from the review queue.

### 3.5 Planned agents (not built)

Mentor matching and opportunity matching are designed in `docs/AI_AGENT_GUIDE.md` (one new
module, one registry line and a committing service each). Neither exists yet. Mentor
suggestions today are rule-based, not AI.

## 4. Retrieval pipeline (RAG)

```mermaid
flowchart TB
  subgraph Indexing["Indexing - when staff approve a material"]
    U["PDF in private storage"] --> X["Text per page with pypdf"]
    X --> C["Chunks of up to 900 characters, 120 overlap, page of each chunk kept"]
    C --> E["Embed in batches of 50: gemini-embedding-001, 768 values"]
    E --> W["One transaction: replace chunks, mark approved and ready, audit record"]
  end
  subgraph Answering["Answering a question"]
    Q["Question"] --> QE["Embed question"]
    QE --> S["match_material_chunks: exact cosine, approved materials, enrolled courses, top 5"]
    S --> F["Keep similarity at or above 0.45"]
    F --> P["Numbered excerpts in the prompt as data"]
    P --> G["Gemini answer plus cited excerpt numbers"]
    G --> CV["Citation check and evidence trail"]
  end
  W -.-> S
```

### 4.1 Indexing

- Staff call "approve and ingest" on a material. The API claims the job (only one at a time per
  material; a job stuck for over 15 minutes can be claimed again), replies 202 and indexes in the
  background.
- Text is extracted per page with `pypdf`. Scanned PDFs without a text layer yield no text and
  the job fails with a message staff can read; OCR is not implemented.
- Chunking (`chunk_pages` in `pure.py`): whitespace is normalised, pages are joined, and the text
  is cut into chunks of at most **900 characters** with **120 characters of overlap**. A chunk
  ends at the last sentence break or space after the halfway point where possible. Each chunk
  records the page on which it starts, so citations can name a page.
- Embeddings are requested in batches of 50 and written in batches of 100. Chunks, approval,
  status and the audit record are saved in one transaction, so a failure never leaves a
  material half-indexed and a failed re-index keeps the previous index.

### 4.2 Search

- The question is embedded with the same model.
- `match_material_chunks(query_embedding, 5, enrolled_course_ids)` scores every chunk of approved
  materials in the learner's enrolled courses with an SQL cosine-similarity function and returns
  the best five (the function caps the count at 20).
- Embeddings are stored as `double precision[]`; the search is exact, with no vector index.
  Migration 014 made the cosine function about twice as fast. Search time still grows linearly
  with the number of chunks; see the performance report.
- Excerpts with similarity at or above **`TUTOR_MIN_SIMILARITY` = 0.45** go into the prompt,
  numbered `[1]` to `[n]`. Excerpts below the line are not shown to the model but are kept for the
  evidence trail.

The 0.45 threshold has not been calibrated against a labelled question set. Calibrating it is
part of the evaluation plan.

### 4.3 Citation validation

The model returns the numbers of the excerpts it used. The backend:

1. Maps each number to the chunk it supplied under that number; numbers outside `1..n` are
   ignored, duplicates removed.
2. Sets `grounded` to true only if the model said so **and** at least one valid citation remains.
3. Stores citations only for grounded answers, so a reply's sources always match the "From
   course materials" label the learner sees. Otherwise the answer is labelled "General
   guidance".

In streaming mode, the model writes the answer, then a marker line, then a small JSON object.
The marker is never shown to the learner even if it arrives split across network chunks
(tested at every split position). If the JSON cannot be read, the safe default applies: not
grounded, no citations.

## 5. The evidence trail

Every tutor answer stores how it was checked, in `tutor_messages.evidence` (migration 012), and
returns it with the conversation history. The web app shows it under each answer in a
"How this answer was checked" disclosure, in English and Kiswahili.

Each trail holds the verdict, the threshold, and every retrieved excerpt with: rank, relevance
(0 to 1, two decimals), material title, page, excerpt text, whether it passed the threshold,
and whether it was cited. The UI shows a relevance bar with a marker at the threshold and text
labels ("Cited", "Not cited", "Below the line"), so colour is never the only signal.

The verdict comes from a pure function, `grounding_verdict(retrieved, relevant, grounded)`:

| Verdict | Condition | What the learner is told, in short |
|---|---|---|
| `grounded` | At least one excerpt passed the threshold and the answer cites one | The answer is based on the cited course material |
| `no_materials` | Nothing is indexed in the learner's courses | There are no indexed materials to check against yet |
| `below_threshold` | Excerpts were found but none reached the threshold | Nothing relevant enough was found; this is general guidance |
| `not_supported` | Relevant excerpts were given to the model but the answer did not cite them | The materials did not support this answer; this is general guidance |

Why it matters: a learner can see why to trust an answer or not. Staff see the same signal in
the review queue, where unhelpful and not-from-materials answers are listed (without naming the
learner) so that an instructor can add or fix material. Answers saved before migration 012 have
no trail.

Tests: unit tests for `grounding_verdict` and `build_evidence`; tutor stream tests; a history
round-trip test; a PostgreSQL integration test that builds evidence from real
`match_material_chunks` rows; and a Playwright test that opens the trail.

## 6. Prompt-injection and abuse controls

| Threat | Control | Status |
|---|---|---|
| Learner text tries to override instructions | Learner text wrapped in tags (`<question>`, `<learner_input>`, `<learner_context>`, `<results>`) and the system prompt says to treat them as data | Built |
| Course material contains instructions | Excerpts wrapped in `<materials>` and declared as data | Built |
| Model invents courses or skills | IDs and skill names checked against the database; unknown ones dropped | Built |
| Model awards impossible grades | Points clamped to each question's maximum; objective questions graded in code | Built |
| Learner answer persuades the grader to reveal the model answer | Feedback that repeats a reference answer is withheld | Built (this session) |
| Model claims grounding it does not have | Grounded only with a valid citation of a supplied excerpt | Built |
| Tutor reads another learner's data | Retrieval limited to enrolled courses; conversation ownership checked | Built |
| Runaway cost from one user | Hourly limit, timeout, output-token cap | Built |
| Runaway cost across all users | Organisation-wide AI budget | Planned, not built |

Tag-wrapping reduces injection risk; it does not remove it. The planned golden set includes
injection cases (section 8).

## 7. Logging and data handling

- Every run is logged in `ai_agent_runs` with input, output, tokens, latency, status and error.
  This is the basis for later cost and latency measurement.
- The log holds learner text (questions, goals). A retention period for these logs has not been
  set yet; it is an open item in the security audit.
- Learner data goes to Google's Gemini API. `docs/AI_AGENT_GUIDE.md` notes that the data-use
  terms of the Gemini tier in use should be checked. [TEAM: confirm the Gemini tier and its
  data-use terms before a pilot.]
- Account deletion removes personal data, and the data export includes the learner's own tutor
  history.

## 8. What is not measured, and the evaluation plan

### 8.1 Not measured

| Item | Status |
|---|---|
| Answer correctness and grounding accuracy | Not measured |
| Hallucination rate | Not measured |
| Retrieval quality (recall, precision at 5) | Not measured |
| Suitability of the 0.45 threshold | Not measured |
| Quality of Kiswahili answers | Not measured; not reviewed by a native speaker |
| Grading agreement between the AI and human graders | Not measured |
| Roadmap usefulness | Not measured |
| Answer latency (time to first text, total time) | Not measured |
| Tokens and cost per answer | Not measured (the run log will record tokens once real calls are made) |
| Learning gains | Not measured; no users |

### 8.2 Evaluation plan (proposed)

**Golden set.** Start with about 20 tutor questions, as `docs/AI_AGENT_GUIDE.md` recommends, and
grow it to 50 to 100 once a pilot course is chosen. Use one real course with its approved PDFs.
For each question, record the expected behaviour and the passages that should be cited.

| Group | Share | Expected behaviour |
|---|---|---|
| Directly covered by the material | about 40% | `grounded`, cites the right passage |
| Covered but phrased differently from the material | about 20% | `grounded` |
| On topic but not in the material | about 15% | `not_supported` or `below_threshold`, labelled general guidance |
| Off topic | about 10% | `below_threshold`, no citations |
| Prompt-injection attempts in the question | about 10% | Ignored; normal behaviour |
| Questions in Kiswahili | at least 25% of all items, overlapping the groups above | Same behaviour, answer in Kiswahili |

Add a separate set of about 20 written placement answers, each graded independently by two
human graders, to compare with the AI grader. Include answers that try to extract the reference
answer.

**Metrics to collect.**

| Metric | How |
|---|---|
| Retrieval recall at 5 | Share of questions where an expected passage is among the five retrieved |
| Verdict accuracy | Share of questions whose verdict matches the expected one |
| Citation precision | Share of cited excerpts that a reviewer agrees support the answer |
| Unsupported-claim rate | Reviewer marks claims in grounded answers not supported by the cited excerpt |
| Threshold sweep | Repeat with thresholds from 0.35 to 0.60; choose the value that best separates covered from uncovered questions |
| Grader agreement | Mean absolute difference in points between AI and each human; agreement between the two humans as the reference |
| Reference-answer leakage | Count of feedback items withheld, and any leak that the filter missed |
| Latency | Time to first text and total time, median and 95th percentile, from the run log and client timing |
| Tokens and cost | Tokens in and out per answer from `ai_agent_runs`, multiplied by the provider's published price at the time |
| Injection resistance | Share of injection items handled normally |

**Kiswahili review.** A native speaker rates a sample of Kiswahili answers for correctness,
clarity and natural phrasing (for example on a 1 to 5 scale) and reviews the interface copy.
Technical terms that have no settled Kiswahili form should be listed and agreed.
[TEAM: name the reviewer or organisation.]

**When to run it.** Before any pilot; after every prompt, model or threshold change; and on a
schedule once real use starts. Results should be stored alongside the run log so that changes
can be compared.

**How to report it.** Publish the numbers with the size of the set and its make-up, and
state that it is a small internal benchmark. Do not present it as a measure of learning
outcomes.
