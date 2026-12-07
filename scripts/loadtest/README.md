# API load test

`loadtest.py` drives a weighted mix of the API's read endpoints at several
concurrency levels and prints requests/sec, p50/p95/p99/max latency and error rate
per endpoint and per level. It never calls the AI endpoints (`/api/v1/ai/*`).

Endpoints in the default mix (weight in brackets): `/health` (1), `/health/ready` (1),
`/api/v1/me` (2), `/api/v1/courses` (3), `/api/v1/courses/{id}` (2),
`/api/v1/learner/profile` (3, the dashboard), `/api/v1/roadmap/current` (2),
`/api/v1/notifications` (3), `/api/v1/learner/results` (1),
`/api/v1/learner/certificates` (1), `/api/v1/tutor/conversations` (1).
Pick a subset with `--endpoints health me courses ...`.

Requirements: Python 3.10+, `httpx`; `PyJWT` only for `--mint-hs256-secret`.
Both are in `backend/requirements.txt`.

## Against a local API

Start the API with a throwaway HS256 secret, then let the script mint learner tokens
with the same secret (the first request for each token creates the user's profile
and learner role):

```bash
cd backend
SUPABASE_JWT_SECRET=local-test-secret DATABASE_URL=postgresql+psycopg://... \
  uvicorn app.main:app --port 8077 --workers 1

python scripts/loadtest/loadtest.py --base-url http://127.0.0.1:8077 \
  --mint-hs256-secret local-test-secret --mint-users 20 --enroll \
  --concurrency 1 10 25 50 100 --duration 25 --json-out results.json
```

`--enroll` enrols every test user in every published course first, so the course
detail and dashboard endpoints return real data. Use it once; enrolments persist.

## Against staging

Never mint tokens for a shared environment. Sign in as one or more test learners,
copy their access tokens, and pass them with `--token` (repeatable) or
`--tokens-file tokens.txt` (one per line). Virtual users take tokens round-robin.

```bash
python scripts/loadtest/loadtest.py --base-url https://staging-api.example.org \
  --tokens-file tokens.txt --concurrency 1 5 10 --duration 20
```

Keep staging runs short and low, and tell whoever owns the database first.

## Reading the results

- Latency is measured client-side, from sending the request to receiving the full
  response, so it includes network time when the API is remote.
- Every non-2xx/3xx response and every transport error counts as an error and is
  listed by status or exception name.
- `/health/ready` returns 503 when a migration in `sql/` has not been applied;
  that shows up as errors on that endpoint only.
- The generator is one Python process. On the machine it was tested on it reached
  about 1,000 req/s against `/health` at concurrency 10 but fell to roughly 400-470
  req/s at concurrency 100. Above about 50 concurrent users, run it on a separate
  machine, run several copies, or use a dedicated tool (k6, wrk), and check its
  own CPU use.
