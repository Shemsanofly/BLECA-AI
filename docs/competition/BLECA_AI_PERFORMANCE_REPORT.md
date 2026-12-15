# BLECA AI: performance report

Date: 2026-12-07. All figures were measured on that date on one machine, except the JavaScript
budgets in section 2.7, which were re-measured on 2026-12-15 after the Next.js 16 upgrade. Raw
output for the API load tests is in `docs/competition/evidence/loadtest/`, for Lighthouse in
`docs/competition/evidence/lighthouse_2026-12-07.txt` and for the 2026-12-15 front-end run in
`docs/competition/evidence/frontend_next16_2026-12-15.txt`. Each table names its source file.

**Not measured:** AI answer latency and cost (no Gemini key in the test environment);
behaviour on real 3G networks and real devices; latency to the hosted services (Supabase,
Render, Vercel); production database size. None of the figures below should be read as
production capacity.

## 1. Method

### 1.1 Environment

| Item | Value |
|---|---|
| Machine | One machine, 4 vCPU Xeon at 2.3 GHz, 16 GB RAM |
| Database | PostgreSQL 16 on loopback (same machine) |
| API | FastAPI with uvicorn, 1 or 4 worker processes |
| Load generator | `scripts/loadtest/loadtest.py`, one Python process, **on the same machine** |
| Authentication | HS256 tokens minted locally for 20 synthetic learners |
| Data | Synthetic: 20 learners enrolled in 6 published courses, 18 modules, 72 lessons |

### 1.2 Workload

A weighted, read-only mix of 11 GET endpoints (weight in brackets): `/health` (1),
`/health/ready` (1), `/api/v1/me` (2), `/api/v1/courses` (3), `/api/v1/courses/{id}` (2),
`/api/v1/learner/profile` (3, the dashboard), `/api/v1/roadmap/current` (2),
`/api/v1/notifications` (3), `/api/v1/learner/results` (1), `/api/v1/learner/certificates` (1),
`/api/v1/tutor/conversations` (1).

Each virtual user sends the next request as soon as the previous one completes (no think time).
"Concurrency" (c) is the number of virtual users. No AI endpoints were called and nothing was
written. Latency is measured client-side from send to full response.

### 1.3 Runs

| Raw file | Code | Workers | Levels | Duration per level |
|---|---|---|---|---|
| `2026-12-07_baseline_f9e4744_1worker.txt` | commit `f9e4744` (before the data-layer change) | 1 | 1, 10, 25, 50, 100 | 25 s |
| `2026-12-07_baseline_f9e4744_4workers.txt` | commit `f9e4744` | 4 | 1, 10, 25, 50, 100 | 25 s |
| `2026-12-07_before_1worker.txt` | commit `8e8745b` (same data layer as baseline) | 1 | 1, 10, 50 | 15 s |
| `2026-12-07_after_1worker.txt` | batched nested reads and cached foreign keys | 1 | 1, 10, 50 | 15 s |
| `2026-12-07_after_4workers.txt` | same as "after" | 4 | 10, 50 | 15 s |

The before/after pair ran back to back against the same database.

## 2. Results

### 2.1 Baseline, 1 worker

Source: `2026-12-07_baseline_f9e4744_1worker.txt`.

| c | Requests | req/s | p50 ms | p95 ms | p99 ms | Errors |
|---|---|---|---|---|---|---|
| 1 | 1326 | 52.9 | 6.4 | 86.9 | 100.2 | 0% |
| 10 | 1142 | 45.3 | 81.1 | 1018.2 | 1112.1 | 0% |
| 25 | 1247 | 47.6 | 411.2 | 1370.3 | 1783.3 | 0% |
| 50 | 1252 | 48.3 | 1099.8 | 2079.9 | 2320.0 | 0% |
| 100 | 1188 | 42.4 | 2631.4 | 3622.0 | 3903.9 | 0% |

Throughput stayed flat at about 42 to 53 requests per second from one user upwards, so a single
worker was saturated almost immediately. Extra users only added queueing time. The dashboard
endpoint (`/learner/profile`) had a median of 80.3 ms at c1 and 953.0 ms at c10.

### 2.2 Baseline, 4 workers

Source: `2026-12-07_baseline_f9e4744_4workers.txt`.

| c | Requests | req/s | p50 ms | p95 ms | p99 ms | Errors |
|---|---|---|---|---|---|---|
| 1 | 1436 | 57.3 | 5.9 | 78.6 | 90.6 | 0% |
| 10 | 3942 | 156.5 | 20.2 | 392.4 | 553.4 | 0% |
| 25 | 4310 | 169.9 | 53.0 | 640.5 | 878.9 | 0% |
| 50 | 4625 | 183.0 | 73.5 | 954.9 | 1385.8 | 0% |
| 100 | 2970 | 115.4 | 620.3 | 2416.0 | 3986.5 | 0.03% (1 read error) |

Four workers gave about 3.5 times the throughput of one worker at c10 (156.5 against 45.3). The
drop at c100 is mostly the load generator competing for the same four cores; see caveats.

### 2.3 What was slow, and the change

While profiling the dashboard endpoint, about 61 SQL statements were counted per
`/learner/profile` request. Two causes in the query layer (`backend/app/core/db.py`):

1. **Nested reads were loaded per row** (an N+1 pattern). A course with modules and lessons
   issued a query for each parent row.
2. **Foreign keys were read from the PostgreSQL catalogue on every call** to work out how tables
   join.

The change (commit `35f543d`):

1. Nested relations are loaded with **one query per relation**, not one per row. A unit test
   checks this (`test_nested_relations_load_with_one_query_per_relation_not_per_row`).
2. Foreign keys are **read once per process and cached**. This is safe because the schema only
   changes through migrations, which run before the server starts.

The same commit added a faster SQL `cosine_similarity` for retrieval (section 2.5).

### 2.4 Before and after, same database

Sources: `2026-12-07_before_1worker.txt`, `2026-12-07_after_1worker.txt`. One worker, 15 s per
level, run back to back.

| c | Before req/s | Before p50 ms | Before p95 ms | After req/s | After p50 ms | After p95 ms | Throughput change |
|---|---|---|---|---|---|---|---|
| 1 | 62.5 | 5.3 | 73.3 | 176.6 | 4.5 | 13.0 | 2.8x |
| 10 | 43.1 | 81.6 | 1008.7 | 131.0 | 56.3 | 184.9 | 3.0x |
| 50 | 43.4 | 1180.4 | 2145.8 | 131.6 | 415.6 | 565.7 | 3.0x |

Dashboard endpoint (`/learner/profile`), median at c1: 68.6 ms before, 11.4 ms after. At c10:
975.9 ms before, 176.7 ms after.

After the change, with 4 workers (source: `2026-12-07_after_4workers.txt`):

| c | req/s | p50 ms | p95 ms | p99 ms | Errors |
|---|---|---|---|---|---|
| 10 | 471.5 | 17.0 | 51.0 | 66.0 | 0% |
| 50 | 274.0 | 118.5 | 539.3 | 798.3 | 0% |

At c10, four workers on the new code served 471.5 requests per second with a p95 of 51 ms,
against 45.3 requests per second and a p95 of 1018 ms for one worker on the old code. The fall
at c50 is again mostly the generator sharing the four cores.

### 2.5 Tutor retrieval benchmark

Retrieval scores every chunk of approved material in the learner's enrolled courses with an
exact cosine similarity over `double precision[]` (768 values). There is no vector index.

Method: synthetic random 768-value vectors inserted for one approved material in one course;
`match_material_chunks` called with a random query vector, top 5; 12 queries per size, first
two dropped as warm-up, median of the rest. A second run compared the old and new
`cosine_similarity` functions on a bare benchmark table.

Raw output and method notes: `docs/competition/evidence/retrieval_benchmark_2026-12-07.txt`.

Original function, through `match_material_chunks`:

| Chunks | Median time |
|---|---|
| 1,000 | about 298 ms |
| 5,000 | about 1,404 ms |
| 20,000 | about 6,326 ms |

Time grows linearly, about 0.3 ms per chunk. How many chunks a real course produces has not
been measured; it depends on the length of its PDFs (each chunk holds at most 900 characters).

New `cosine_similarity` (migration 014, walks both arrays in one `unnest(a, b)`; a parity test
checks it gives the same results as the definition), bare benchmark table:

| Chunks | Before | After |
|---|---|---|
| 1,000 | 310 ms | 130 ms |
| 5,000 | 1,482 ms | 747 ms |

About twice as fast, but still linear. The next step is pgvector with an HNSW index
(approximate nearest neighbour), filtering by course before scoring.

### 2.6 Front end: Lighthouse

Source: `docs/competition/evidence/lighthouse_2026-12-07.txt`. Lighthouse run by
`frontend/e2e/lighthouse.spec.ts` against a local production build with the mock API, using
Lighthouse's default simulated mobile settings (mid-range phone, slow 4G). Budgets enforced in
CI: score at least 0.9, LCP at most 2500 ms, TBT at most 300 ms, CLS at most 0.1.

| Page | Score | LCP ms | TBT ms | CLS |
|---|---|---|---|---|
| Landing | 1.0 | 633 | 1 | 0 |
| Log in | 1.0 | 618 | 0 | 0 |
| Certificate check | 1.0 | 684 | 9 | 0 |
| Dashboard | 1.0 | 1078 | 20 | 0.001 |
| Course lesson | 1.0 | 1233 | 39 | 0 |
| AI tutor | 0.99 | 1006 | 105 | 0.017 |

The same run: 78 Playwright tests passed (desktop, mobile and Lighthouse projects).

Lighthouse was run again on 2026-12-15 after the Next.js 16 upgrade, on a different machine. All
six pages scored 1.0, with LCP between 619 ms and 1,102 ms, and 81 Playwright tests passed
(`docs/competition/evidence/frontend_next16_2026-12-15.txt`).

### 2.7 Front end: JavaScript budgets

`frontend/scripts/check-bundle-size.mjs` (run in CI as `npm run check:bundle`) fails the build
if any page's first-load JavaScript, gzipped, goes over its budget. Code loaded later (for
example Kiswahili strings, the evidence trail component, the Markdown editor) is not counted.

Source: `docs/competition/evidence/frontend_next16_2026-12-15.txt`.

| Page group | Budget | Measured 2026-12-15 |
|---|---|---|
| Public pages (landing, verify, privacy, offline) | 168 kB | Landing 166.0 kB |
| Sign-in pages | 190 kB | Largest 187.5 kB |
| Course editor | 210 kB | 203.4 kB |
| Other signed-in pages | 200 kB | AI tutor 197.6 kB |

The budgets were raised with the upgrade from Next.js 15 to Next.js 16 on 2026-12-15. Next.js 16
sends about 30 kB more framework code to every page (the scripts all pages share went from
100.5 kB to 129.8 kB for the same application code), so each budget went up by about that much.
Before the upgrade the budgets were 135, 160, 180 and 170 kB, and the landing page measured
134.7 kB and the tutor page 168.6 kB on 2026-12-07.

All pages were within budget. The landing page and the tutor page are close to their limits,
so any addition to them needs to be loaded lazily or offset.

## 3. Why the change helped

- On one worker, throughput did not rise as users were added, so the single API process was the
  limit. Much of each dashboard request went on issuing and processing dozens of small queries
  and re-reading catalogue metadata. Cutting the number of statements removes both the database
  round trips and the application work around each one, so the same worker serves about three
  times as many requests.
- Because one worker was saturated from the first user, a lower cost per request translated
  directly into higher throughput and lower queueing at every concurrency level.
- More workers help because each worker is a separate process that can use its own CPU core.
  Four workers multiplied throughput by about 3.5 at c10, both before and after the change
  (156.5 against 45.3, and 471.5 against 131.0 requests per second).

## 4. Caveats

- **Generator on the same machine.** The load generator and the API shared four cores. At 50
  and more users the generator itself limits results, especially with 4 workers. The c100 and
  4-worker c50 figures understate what the API can do.
- **Synthetic data, small database.** 20 learners and 72 lessons. Real course catalogues, more
  enrolments and longer histories will change query times.
- **No think time.** Each virtual user sends requests back to back. Ten virtual users here
  represent far more than ten real learners, but the ratio is not known.
- **Read-only, no AI.** Writes, file uploads, PDF indexing and AI calls were not tested. A tutor
  answer depends mostly on Gemini response time, which was not measured.
- **Loopback database.** Production adds network latency between the API (Render) and the
  database, and between the browser and both.
- **Retrieval benchmark** used random vectors, one course and one-off scripts (output in
  `evidence/retrieval_benchmark_2026-12-07.txt`); real embeddings cluster differently.
- **Lighthouse** uses simulated throttling on a local build with a mock API, not real devices
  or networks.

## 5. Recommendations, in priority order

| # | Recommendation | Expected effect | Evidence |
|---|---|---|---|
| 1 | Run 2 or more uvicorn workers in production (`render.yaml` currently starts one), as memory on the plan allows | Roughly proportional throughput gain for read traffic | 3.5x at c10 with 4 workers in both baseline and after runs |
| 2 | Move retrieval to pgvector with an HNSW index, filtering by course before scoring; keep exact search to compare recall | Retrieval time stops growing linearly with chunk count | 0.3 ms per chunk today; 20,000 chunks took about 6.3 s before the cosine change |
| 3 | Add a connection pooler (PgBouncer or the Supabase pooler) before adding workers or instances | Keeps database connections bounded; each process has its own SQLAlchemy pool | Engine created with default pool settings in `db.py` |
| 4 | Move rate limits and AI budgets to a shared store when running more than one process or instance | Limits stay correct with several workers | Limits are held in process memory today |
| 5 | Measure AI latency and cost with the evaluation plan (time to first text, total time, tokens per answer) | First real numbers for the slowest user-facing path | Not measured today |
| 6 | Re-run the load test from a separate machine against a staging deployment, with think time and a write mix | Realistic capacity figures | Current runs are same-box and read-only |
| 7 | Keep static assets on the CDN (Vercel already does this) and watch the landing and tutor bundle budgets | Keeps first load fast on phones | Landing 166.0 of 168 kB; tutor 197.6 of 200 kB |
| 8 | Point external uptime monitors at `/health`, not `/health/ready`; the readiness check opens a new database connection each time | Avoids load from monitoring | `backend/app/api/routes/health.py` |
| 9 | Save raw output for every benchmark in the evidence folder, including the retrieval benchmark script | Makes results repeatable and checkable | Retrieval raw output missing today |
