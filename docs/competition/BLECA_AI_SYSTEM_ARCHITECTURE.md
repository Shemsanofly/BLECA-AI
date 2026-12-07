# BLECA AI: system architecture

Date: 2026-12-07. Describes the code on branch `claude/sweet-mccarthy-zaqhiz` (commit
`69cbffc`). Sections 1 to 6 describe what is built. Section 7 is a **proposed** target
architecture for scale and multi-tenancy; none of it is built.

## 1. Overview

BLECA AI has three parts that the project owns and three managed services it depends on.

| Part | Technology | Responsibility |
|---|---|---|
| Web app | Next.js 15 (App Router), React 19, TypeScript, Tailwind | All screens, English and Kiswahili text (Kiswahili loaded on demand), service worker for offline pages, security headers including a Content-Security-Policy |
| API | FastAPI on Python 3.12, SQLAlchemy 2 Core with a small query layer (`backend/app/core/db.py`) | Every read and write of application data, role checks, AI orchestration, background indexing of course PDFs |
| Database schema | PostgreSQL, SQL migrations `sql/001` to `sql/014` | Application data, SQL functions for retrieval (`match_material_chunks`, `cosine_similarity`) |
| Supabase Auth (managed) | JWT access tokens | Sign-up, sign-in, password reset |
| Supabase Storage (managed) | Private bucket `course-materials` | Course PDFs |
| Google Gemini (managed) | `google-genai`; text model `gemini-2.5-flash`, embeddings `gemini-embedding-001` (768 values) | Text generation for the four agents; embeddings for retrieval |

The browser talks to Supabase only to sign in. All application data goes through the API.
Database, Supabase service-role and Gemini credentials live only in the API's environment.

## 2. Components

```mermaid
flowchart LR
  subgraph Browser["Learner or staff browser"]
    UI["Next.js web app"]
    SW["Service worker - offline pages"]
  end

  subgraph API["FastAPI service"]
    MW["Middleware: request ID, body size limit, CORS"]
    AUTH["JWT verification and role checks"]
    ROUTES["Routes: me, learner, courses, tutor, assessments, programs, admin, account, health"]
    ORCH["AI orchestrator"]
    AGENTS["Agents: profiling, roadmap, tutor, assessment"]
    SERVICES["Services: business rules and all writes"]
    INGEST["Background indexing of PDFs"]
    DBL["Query layer - db.py"]
  end

  subgraph Managed["Managed services"]
    SBA["Supabase Auth"]
    SBS["Supabase Storage - private PDFs"]
    GEM["Google Gemini - text and embeddings"]
  end

  PG[("PostgreSQL")]

  UI -->|"sign in"| SBA
  UI -->|"HTTPS + bearer token"| MW
  MW --> AUTH --> ROUTES
  ROUTES --> SERVICES
  ROUTES --> ORCH --> AGENTS
  AGENTS -->|"prompts, embeddings"| GEM
  AGENTS -->|"validated proposal"| SERVICES
  SERVICES --> DBL --> PG
  AGENTS -->|"reads and retrieval"| DBL
  ROUTES --> INGEST
  INGEST --> SBS
  INGEST -->|"embed chunks"| GEM
  INGEST --> DBL
  AUTH -->|"JWKS public keys"| SBA
```

Notes:

- **Agents propose, services commit.** Agents read what they need and return a
  Pydantic-validated proposal; services check business rules and write. The AI technical report
  covers this in detail.
- **Background indexing** runs inside the API process after it has replied 202. A job left in
  `processing` for more than 15 minutes (for example after a restart) can be claimed again.
- **Migrations** run with `python -m app.migrate` before the server starts on every deploy.
  The runner takes an advisory lock, is idempotent, and can adopt a database whose schema was
  applied by hand. `/health/ready` reports any migration that is still pending.

## 3. Request flow: a tutor question

The web app uses the streaming endpoint `POST /api/v1/ai/tutor/stream`. The sequence below
is the path of one question, including retrieval and the evidence trail.

```mermaid
sequenceDiagram
  autonumber
  participant L as Learner browser
  participant A as FastAPI route
  participant B as BaseAgent
  participant T as Tutor agent
  participant G as Gemini
  participant D as PostgreSQL

  L->>A: POST /ai/tutor/stream with question and bearer token
  A->>A: Verify JWT, load roles, require learner role
  A->>B: orchestrator.stream tutor
  B->>B: Validate input schema
  B->>D: Hourly limit check and insert run as running, under a per-user lock
  B->>T: prepare_stream
  T->>D: Load enrolments, language, level, last 6 messages of own conversation
  T->>T: Scope retrieval to enrolled courses, 403 if a requested course is not enrolled
  T->>G: Embed the question, 768 values
  G-->>T: Query vector
  T->>D: match_material_chunks with vector, top 5, enrolled course IDs
  D-->>T: Up to 5 approved excerpts with cosine similarity
  T->>T: Keep excerpts with similarity at or above 0.45 for the prompt
  T->>G: Stream answer, excerpts and question wrapped in tags as data
  loop While the answer is written
    G-->>T: Text pieces
    T-->>A: Text pieces, marker line held back
    A-->>L: SSE delta events
  end
  T->>T: Parse metadata, accept only citations of supplied excerpts
  T->>T: Build evidence trail and verdict
  B->>D: Update run with output, tokens, latency, status
  A->>D: Save question and answer with sources and evidence
  A-->>L: SSE done event with saved reply and evidence
```

What happens on failure:

- Permission, validation, enrolment and usage-limit errors are plain HTTP errors returned before
  any text is streamed.
- A model error or timeout after streaming has started ends the stream with an `error` event;
  the web app removes the partial answer and gives the question back to the learner.
- If the learner disconnects mid-answer, the run record is still closed as an error.
- If the model claims the answer is grounded but cites nothing valid, the answer is stored and
  shown as general guidance, not as "from course materials".

## 4. Data model overview

The schema has 37 tables (`sql/001` to `sql/014`); the fuller entity-relationship diagram is
`docs/erd.mermaid`. The simplified view below shows the tables that carry the main flows. Tables for opportunities
and applications exist in the schema but have no product features yet.

```mermaid
erDiagram
  PROFILES ||--o{ USER_ROLES : has
  PROFILES ||--o| LEARNER_PROFILES : "learner details"
  COURSES ||--o{ MODULES : contains
  MODULES ||--o{ LESSONS : contains
  COURSES ||--o{ COURSE_INSTRUCTORS : "taught by"
  COURSES ||--o{ LEARNING_MATERIALS : has
  LEARNING_MATERIALS ||--o{ MATERIAL_CHUNKS : "indexed as"
  PROFILES ||--o{ ENROLLMENTS : enrols
  COURSES ||--o{ ENROLLMENTS : has
  PROFILES ||--o{ LESSON_PROGRESS : records
  COURSES ||--o{ ASSESSMENTS : has
  ASSESSMENTS ||--o{ ASSESSMENT_QUESTIONS : has
  PROFILES ||--o{ ASSESSMENT_ATTEMPTS : takes
  PROFILES ||--o{ ROADMAPS : receives
  ROADMAPS ||--o{ ROADMAP_ITEMS : lists
  PROFILES ||--o{ TUTOR_CONVERSATIONS : starts
  TUTOR_CONVERSATIONS ||--o{ TUTOR_MESSAGES : contains
  PROFILES ||--o{ AI_AGENT_RUNS : triggers
  PROFILES ||--o{ CERTIFICATES : earns
  PROFILES ||--o{ AUDIT_LOG : acts

  MATERIAL_CHUNKS {
    uuid id
    uuid material_id
    text content
    int page_number
    float8_array embedding "768 values, exact cosine"
  }
  TUTOR_MESSAGES {
    uuid id
    uuid conversation_id
    text role
    text content
    uuid_array source_chunk_ids "accepted citations"
    boolean feedback_helpful
    jsonb evidence "verdict and excerpts, migration 012"
  }
  AI_AGENT_RUNS {
    uuid id
    text agent
    uuid user_id
    jsonb input
    jsonb output
    text status
    int tokens_in
    int tokens_out
    int latency_ms
  }
```

Points worth knowing:

- **Embeddings** are stored as `double precision[]` and compared with an SQL cosine function.
  There is no vector index; see the performance report.
- **Roles** (`admin`, `instructor`, `mentor`, `learner`) are global. Instructors are scoped to
  courses they created (`courses.created_by`) or are listed on (`course_instructors`).
- **Audit log** records sensitive staff actions (for example material approval and account
  deletion). Account deletion removes personal data and keeps shared records.
- **Evidence** is a nullable JSON column added by migration 012; answers saved before it have
  no trail.

## 5. Deployment

```mermaid
flowchart TB
  DEV["Developer push or pull request"] --> CI["GitHub Actions CI"]
  CI -->|"fresh-DB migrations twice, pytest with PostgreSQL, pip-audit"| CHECK1["Backend job"]
  CI -->|"npm audit, lint, typecheck, Playwright desktop and mobile, Lighthouse, bundle budgets"| CHECK2["Frontend job"]

  subgraph Vercel["Vercel"]
    WEB["Next.js web app and static assets via CDN"]
  end

  subgraph Render["Render web service"]
    START["python -m app.migrate, then uvicorn, 1 worker"]
    HEALTH["Health check: /health"]
  end

  subgraph Supabase["Supabase"]
    AUTHS["Auth"]
    STORE["Storage: course-materials, private"]
  end

  DB[("PostgreSQL")]
  GEMINI["Google Gemini API"]
  UPTIME["uptime.yml scheduled checks"]

  USERS["Browsers and installed PWA"] --> WEB
  USERS --> AUTHS
  WEB -->|"API calls with bearer token"| START
  START --> DB
  START --> STORE
  START --> GEMINI
  START -->|"JWKS"| AUTHS
  UPTIME --> HEALTH
  UPTIME --> WEB
```

- `render.yaml` defines the API service: Python 3.12.3, migrations then uvicorn, single worker,
  health check `/health`. Secrets are set in the Render dashboard (`sync: false`), not in the
  file.
- The web app is a Vercel project with `frontend` as its root. Its API and Supabase addresses
  are fixed at build time, which also fixes the Content-Security-Policy `connect-src`.
- `uptime.yml` checks the deployed API and web app once repository variables are set.
- Optional error reporting goes to any Sentry-compatible service; browser error reports are
  scrubbed of emails, tokens and query strings and are rate-limited.
- The offline demo (`npm run demo`) is a separate build that talks only to a local mock
  server. It is not a deployment target.

## 6. Security boundaries

| Boundary | What crosses it | Control |
|---|---|---|
| Browser to API | Bearer token, JSON or multipart body | JWT verified server-side (HS256 secret for legacy projects, or ES256/RS256 via JWKS, audience `authenticated`); roles checked per route; body size capped before parsing (413); CORS limited to configured origins; request ID on every response |
| Browser to Supabase Auth | Credentials, tokens | Managed by Supabase; the browser holds only the public anon key |
| API to PostgreSQL | Parameterised SQL | Bound parameters throughout the query layer; table names validated; credentials only in API environment |
| API to Supabase Storage | Service-role access to a private bucket | Upload type and size checks; key held only by the API |
| API to Gemini | Learner text and course excerpts | Text wrapped in tags and declared as data; output parsed into schemas and checked against business rules; per-user hourly limit; timeout; output-token cap |
| Learner to learner | Conversations, attempts, results | Ownership checks on every learner route; tutor retrieval limited to the learner's enrolled courses |
| Instructor to other courses | Reviews, analytics, tutor answers | Scoped to courses the instructor created or teaches; analytics are aggregates only |
| Web app to other origins | Scripts, data | Content-Security-Policy (`frame-ancestors 'none'`, `object-src 'none'`, limited `connect-src`), `X-Frame-Options: DENY`, `nosniff`, strict referrer policy |

The public security audit in this folder lists the fixed findings and the open items.

## 7. Proposed target architecture (not built)

Everything in this section is a proposal. None of it exists in the code.

### 7.1 Multi-tenancy assessment (current state)

- **Single-tenant today.** One deployment holds one organisation's data. Roles are global.
  Instructors are scoped per course (`created_by` or `course_instructors`), which is the only
  partitioning that exists.
- **No `organization_id`** (or equivalent) on any table.
- **Retrieval** is scoped by enrolled course, not by organisation. Because courses would belong
  to one tenant, this would carry over, but it relies on enrolment data being correct.
- **AI limits** are per user per hour. There is no budget per organisation.
- **Rate limits** live in each process's memory.

To offer the platform to several institutions from one deployment, it would need: a tenant
identifier on courses, enrolments, materials and the tables that hang off them; tenant-level
admins separate from platform admins; tenant-scoped retrieval; per-tenant AI budgets; and, for
large clients that require it, a separate schema or database per tenant.

### 7.2 Target design

```mermaid
flowchart LR
  subgraph Edge["Edge"]
    CDN["Vercel CDN - web app per tenant domain or path"]
  end

  subgraph AppTier["API tier - stateless, 2 or more instances"]
    API1["FastAPI instance 1"]
    API2["FastAPI instance 2"]
    TEN["Tenant resolution from token claim or domain"]
  end

  subgraph Workers["Background workers"]
    Q["Job queue"]
    IDX["Indexing workers - PDF text and embeddings"]
    EVAL["Scheduled evaluation runs - golden set"]
  end

  subgraph Shared["Shared state"]
    RL["Shared rate-limit and AI budget store"]
    POOL["Connection pooler"]
  end

  subgraph Data["Data"]
    PGM[("PostgreSQL with tenant_id and row-level security")]
    VEC["pgvector HNSW index on material chunks"]
    DED[("Dedicated database for large tenants - optional")]
  end

  GEM2["Gemini - per-tenant budgets"]
  OBS["Metrics and traces: latency, tokens, cost per tenant"]

  CDN --> API1
  CDN --> API2
  API1 --> TEN
  API2 --> TEN
  TEN --> RL
  TEN --> POOL --> PGM
  PGM --- VEC
  POOL --> DED
  API1 --> Q
  API2 --> Q
  Q --> IDX
  Q --> EVAL
  IDX --> GEM2
  API1 --> GEM2
  API2 --> GEM2
  API1 --> OBS
  IDX --> OBS
```

Design choices and why:

- **Shared database with a tenant column and PostgreSQL row-level security** as the default.
  It is the cheapest to run and keeps one migration path. Row-level security adds a second
  check under the application's own filters.
- **Dedicated database per tenant only when a client requires it** (for example a ministry or a
  large university with data-residency rules). The migration runner already applies the same
  `sql/` files to any database, which makes this practical.
- **Stateless API instances** behind the platform's load balancer, with rate limits and AI
  budgets in a shared store (Redis or a PostgreSQL table), so that limits hold across
  instances.
- **Indexing moved to a job queue** so that a restart or a large PDF does not depend on the
  API process staying up.
- **pgvector with an HNSW index**, filtered by tenant and course before scoring, so retrieval
  time stops growing linearly with the number of chunks.
- **Per-tenant observability**: AI latency, tokens and cost per tenant, read from
  `ai_agent_runs` at first and from a metrics system later.

### 7.3 Migration path

Each step can ship on its own and leaves the system working. Steps 1 to 3 help even with a
single tenant.

| Step | Change | Why first | Risk and check |
|---|---|---|---|
| 1 | Run 2 or more uvicorn workers; add a connection pooler (PgBouncer or the Supabase pooler) | Measured gain of about 3.5x throughput with 4 workers on the test machine | Memory on the hosting plan; repeat the load test |
| 2 | Move rate limits and add an organisation-wide AI budget to a shared store | Needed as soon as there is more than one process or instance | Load test with several instances; test that limits hold |
| 3 | Add pgvector, a vector column and an HNSW index; keep the exact function as a fallback and compare results on a sample | Retrieval time is linear in chunk count today | Recall of approximate search versus exact on the golden set |
| 4 | Add `organizations` and a nullable `organization_id` to courses, enrolments, materials and related tables; backfill a default organisation | Additive and reversible; no behaviour change yet | Migration runs twice cleanly in CI, as today |
| 5 | Resolve the tenant per request (token claim or domain); filter every query and retrieval by tenant; add tenant-level admin role | Makes tenant data separation real | Add cross-tenant access tests mirroring the existing ownership tests |
| 6 | Enable row-level security policies keyed on the tenant | Second layer of separation | Run the full integration suite with policies on |
| 7 | Move PDF indexing and scheduled evaluations to a job queue with workers | Indexing no longer tied to API uptime | Existing ingestion tests adapted to the queue |
| 8 | Per-tenant AI budgets, usage reports and dashboards | Needed for pricing per institution | Reconcile with provider invoices |
| 9 | Optional dedicated database for tenants that require it | Data residency or contractual isolation | Same migrations; routing tested per tenant |

Estimated effort and hosting cost for these steps have not been worked out.
[TEAM: supply effort estimates and hosting budget if needed for the submission.]
