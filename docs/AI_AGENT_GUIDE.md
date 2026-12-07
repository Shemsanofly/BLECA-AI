# BLECA AI: AI Agent Guide (Step 2)

## 1. Architecture in one picture
Browser -> FastAPI route (JWT + role check) -> Orchestrator -> Agent -> Gemini
                                                   |
                                  Agent returns a validated PROPOSAL
                                                   |
                         Backend service validates and writes to the database

Rules:
- One central AI service; each agent is a module with one job.
- Agents propose. Services commit. Agents never write sensitive tables.
- Every run is logged in `ai_agent_runs` (input, output, tokens, latency, errors).
  A run is recorded as `running` before the model is called, so the hourly
  per-user limit also counts requests still in progress.
- Model output is always parsed through a Pydantic schema, then business-validated
  (real course IDs, known skills, prerequisite order).
- Learner text and course materials are wrapped in tags and treated as data, which
  reduces prompt-injection risk.

## 2. Tools you need
| Need | Tool | Notes |
|---|---|---|
| LLM + embeddings | Google AI Studio API key (Gemini) | Confirm current model names in Google's docs; set in `.env` |
| Python SDK | `google-genai` | Already in requirements |
| Vector search | PostgreSQL (no extension) | Embeddings are stored as `double precision[]` and ranked by the SQL function `cosine_similarity` (exact search). `python -m app.migrate` creates it. pgvector with an approximate index is the planned next step for large material sets |
| Validation | Pydantic | Schemas in `app/schemas/agents.py` |
| PDF text | `pypdf` | For uploaded materials; scanned PDFs need OCR later |
| API testing | Swagger UI (`/docs`) or Postman/Bruno | Use real Supabase access tokens |
| Unit tests | `pytest` | `tests/` has the pure-logic tests |
| Observability (optional) | Langfuse or LangSmith | Only once volume grows; `ai_agent_runs` covers the MVP |
| Orchestration (optional) | LangChain | Not needed yet; the controlled workflow here is simpler to debug |

## 3. Execution order (do these in order)
1. From `backend/`, run `python -m app.migrate --include-demo-seed` to apply every SQL file in `sql/` (the demo seed is optional; see DEPLOY.md).
2. Create a Storage bucket named `course-materials` (private).
3. Get a Gemini key, fill `.env`, run `uvicorn app.main:app --reload`.
4. Seed data: ~10-15 skills, 5-8 published courses with `course_skills` and
   prerequisites (see Section 5).
5. Sign up a test user (trigger gives them the learner role) and fill `learner_profiles`.
6. Test in order:
   a. `POST /api/v1/ai/profile-analysis`
   b. `POST /api/v1/ai/roadmap`, then check the `roadmaps` and `roadmap_items` rows
   c. Upload a PDF to the bucket, add a `learning_materials` row, then call
      `POST /api/v1/ai/materials/{id}/approve-and-ingest` as admin/instructor.
      It returns 202 at once and indexes in the background; the material's
      `ingest_status` moves from `processing` to `ready` (or `failed` with
      `ingest_error`, which can be retried).
   d. `POST /api/v1/ai/tutor` with and without a covered question
   e. `POST /api/v1/ai/tutor/stream` (what the web app uses): the answer arrives as
      server-sent events — `delta` pieces of text, then one `done` event with the
      saved reply (same shape as `/ai/tutor`), or `error` if it failed part-way.
      If a proxy sits in front of the API, turn off response buffering for it.
7. Review `ai_agent_runs` for latency, tokens and errors.

## 4. Test checklist (before any pilot)
- Roadmap only ever contains published course IDs; prerequisites come first.
- Tutor says `grounded: false` for off-topic questions; no fake citations.
- Tutor refuses another learner's `conversation_id` (404) and un-enrolled courses (403).
- Try prompt injection in `goals` and in a material ("ignore previous instructions").
- Kiswahili: set `preferred_language = 'sw'` and have a Kiswahili speaker review outputs.
- Rate limit returns 429; a bad API key returns a friendly 502 and logs an error row.
- Keep a "golden set" of ~20 questions and expected behaviours; re-run after prompt changes.

## 5. Seed data (minimum to test the roadmap)
- skills: Python, HTML/CSS, JavaScript, SQL, Git, Data Analysis...
- courses (status = 'published') linked through `course_skills`
- `course_prerequisites`, e.g. JavaScript requires HTML/CSS

## 6. Cost and safety controls
- Use the cheaper "flash" tier for all MVP agents; upgrade only where quality demands.
- `AI_RATE_LIMIT_PER_HOUR` caps per-user usage; `AI_TIMEOUT_SECONDS` caps latency.
- Keep `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` in backend env vars only.
- Check Google's data-use terms for the Gemini tier you use, since learner data is involved.

## 7. Still to build (same pattern)
Mentor Matching agent and Opportunity agent (the Assessment agent is done). Each is a new file in
`app/agents/`, one line in `orchestrator.py`, plus a service that commits the result.
