# BLECA AI: Deploy and Review Guide

## 1. PostgreSQL and Supabase integrations

The FastAPI backend connects directly to PostgreSQL for application data. Use a
private PostgreSQL database reachable by the backend (local PostgreSQL for
development; a managed PostgreSQL service for hosted deployments). Set its SQLAlchemy
connection URL as `DATABASE_URL`, for example
`postgresql+psycopg://bleca_ai_app:<password>@<host>:5432/bleca_ai`.

Supabase remains in use for Auth and private PDF Storage:

1. Configure Email under Supabase Auth > Providers.
2. Create a private Storage bucket named `course-materials`.
3. Keep the Supabase URL and service-role key in backend environment variables.
   The browser receives only the public anon key.
4. Database schema: the backend applies the SQL files in `sql/` itself with
   `python -m app.migrate` (see "Database migrations" below). The hosted start
   command runs it on every deploy; locally, `scripts/local-db.ps1` runs it. The
   SQL setup does not require pgvector.
5. Password reset: under Supabase Auth > URL Configuration, set **Site URL** to the
   frontend URL and add `<frontend-url>/reset-password` to **Redirect URLs**
   (also `http://localhost:3000/reset-password` for local work). The default
   "Reset Password" email works when the learner opens the link in the same
   browser they requested it from. To make links work on any device, change that
   email template's link to
   `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery`.

### Database migrations

`python -m app.migrate` (run from `backend/`) applies every SQL file in `sql/` that the
database has not had yet, in order, each in its own transaction, and records it in a
`schema_migrations` table. It is safe to run at any time.

- `python -m app.migrate --status` lists applied and pending migrations.
- `python -m app.migrate --include-demo-seed` also loads `003_demo_seed.sql`; it is
  skipped automatically if the database already has courses. Use it for local and
  staging databases only.
- **Existing databases** set up by hand before the runner existed are recognised on
  the first run: migrations whose tables, columns or functions already exist are
  recorded as applied (marked `adopted`) without being re-run, and only missing
  ones are applied. Nothing needs to be done by hand.
- `GET /health/ready` returns 200 when the database is reachable and up to date,
  and 503 with the pending migrations otherwise.

Notes on recent migrations:

- `005_course_assessments.sql` previously ended with a stray `\n` that made `psql`
  stop with an error, so the old `local-db.ps1` never reached 006 onwards. Fixed; the
  runner applies whatever was missed.
- `006_tutor_citations.sql`: materials indexed earlier show citations without page
  numbers until an instructor clicks "Approve and index" for them again.
- `007_admin_tools.sql`: existing users are searchable by name until they next sign in.
- `008_reviews_mentoring_certificates.sql`: attempts submitted earlier have no
  per-question grades, so they never appear in the review queue.
- `009_notifications.sql`: in-app notifications and each person's email preference.
- `012_tutor_evidence.sql`: stores each tutor answer's evidence trail (retrieved excerpts, relevance,
  threshold, citations, verdict). Answers given before it have no trail.
- `013_deleted_account_lookup.sql`: an index so sign-in can refuse a deleted account's
  still-valid token quickly.
- `014_faster_cosine.sql`: replaces `cosine_similarity` with a version that gives the same
  results about twice as fast. No data changes.
- `015_mentor_profiles_backfill.sql`: gives each existing mentor a default profile (capacity 5,
  open to new mentees) so they appear in mentor matching. Profiles already saved are not changed.

New migrations should be safe to run twice (`if not exists`, `create or replace`) and
add a check to `_ALREADY_APPLIED_CHECKS` in `backend/app/migrate.py`.

## 2. Backend on Render

1. Push the repository to GitHub and create a Render Blueprint from `render.yaml`.
2. Configure `DATABASE_URL` to a reachable PostgreSQL database, plus
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and
   `FRONTEND_ORIGINS` (for example `https://bleca-ai.vercel.app`). Set
   `SUPABASE_JWT_SECRET` only for a legacy HS256 Supabase project.
3. The start command in `render.yaml` runs `python -m app.migrate` before starting
   the API, so each deploy brings the database up to date first. If a migration
   fails, the deploy stops and the previous version keeps serving.
4. Verify `https://<service>.onrender.com/health` returns `{"status":"ok"}` and
   `/health/ready` returns 200 with `"pending_migrations": []`.
5. Optional email notifications: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`,
   `SMTP_PASSWORD`, `SMTP_FROM` and `APP_URL` (the frontend address, used for links
   in emails). Without `SMTP_HOST`, notifications are shown in the app only. People
   can turn email off from the notifications panel.

## 3. Frontend on Vercel

1. Create a Vercel project with `frontend` as its root directory.
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
   `NEXT_PUBLIC_API_URL` (the Render URL without a trailing slash).
3. Add the Vercel URL to the backend's `FRONTEND_ORIGINS` and redeploy.
4. Set `NEXT_PUBLIC_PRIVACY_CONTACT` to the email address people should write to about
   their data; it is shown on the privacy page.
5. The frontend's Content-Security-Policy is built from `NEXT_PUBLIC_API_URL` and
   `NEXT_PUBLIC_SUPABASE_URL` at build time. If either address changes, redeploy the
   frontend, or the browser will block calls to the new address.

## 4. Local run (PowerShell)

Prepare PostgreSQL with a `bleca_ai` database and a `bleca_ai_app` login. Copy
`backend/.env.example` to `backend/.env`, then set `DATABASE_URL`, `SUPABASE_URL`,
and the available integration keys. Install the backend once:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ..
```

Then, from the repository root, create or update the schema (with demo content):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local-db.ps1 -IncludeDemoSeed
```

In one terminal, start the API:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```

In a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

The backend listens on port 8000 and the frontend on port 3000. `GEMINI_API_KEY`
is required for AI features; the API health route can run without it. Supabase
Storage credentials are required only for PDF operations.

## 5. First admin and learner journey

Sign up through the app, then use the new user's Supabase Auth UUID to grant the
first admin role in the local PostgreSQL database. After that, admins can find
people by email or name and change roles on the Admin page.

```sql
insert into user_roles(user_id, role)
values ('<your-auth-user-uuid>', 'admin');
```

Walk through onboarding and placement, profile analysis, course authoring,
material upload/approval, roadmap generation, enrollment, lesson completion,
and tutor questions. Approving a material starts indexing in the background:
the admin page shows "Indexing…" until it is ready, or the error and a retry
button if it fails. Confirm private PDF operations use the Storage bucket and
application records appear in the local PostgreSQL database.

The browser uses Supabase Auth only. All application data goes through FastAPI;
keep PostgreSQL, Supabase service-role, and Gemini credentials out of browser
configuration.

## 6. Mentoring, reviews and certificates

- **Mentors:** give a person the Mentor role on the Admin page. They fill in their
  profile (expertise and how many mentees they can take) on their Mentees page.
  Admins then assign mentors to learners under Admin > Mentoring; suggestions are
  ranked by how well the mentor's expertise matches the learner's interests and goals.
  Mentor and mentee can see each other's email address.
- **Written-answer review:** when the AI cannot grade a written placement answer, the
  attempt appears under Admin > Reviews for admins and instructors. Saving grades
  recalculates the score and the learner's skill levels.
- **Certificates** are issued automatically when a learner completes a course (all
  lessons plus the course quiz pass mark). Anyone with the code can check one at
  `/verify`, which shows the learner's name, course and date. Admins can revoke
  and reinstate certificates. The `certificate_rules.requires_project` setting is not
  enforced yet, because projects are not built.

## 7. Offline support and accessibility

The frontend is installable (web app manifest) and registers a service worker in
production builds (`frontend/public/sw.js`). It caches built files and recently
visited pages so repeat visits are fast, and shows an offline page when there is no
connection. It never caches API responses, so no personal data is stored on shared
devices. Change `VERSION` in `sw.js` if you change its caching rules.

**Slow and unreliable connections.** The frontend waits up to 60 seconds for the API,
long enough for a sleeping free-tier server to start, and after 5 seconds on the first
load it tells the person the server may be waking up. Reads (GET) are retried twice
when the connection drops or the API answers 502, 503 or 504; writes are never retried
automatically, since the first attempt may already have been saved. Failures show a
plain message ("You're offline…", "Couldn't reach the server…") instead of a browser error.

**Page weight.** Only the Supabase sign-in client is sent to browsers (not the database,
storage or realtime clients), Swahili strings download only when someone picks Swahili,
and the Markdown parser loads only on pages that show lessons or tutor answers.

`frontend/e2e/a11y.spec.ts` runs axe accessibility checks (WCAG 2.1 A and AA) on every
main page, on desktop and phone sizes. Automated checks catch only part of the
picture: also test with a keyboard and a screen reader before a pilot.

## 8. Staging smoke test

Before a pilot, and after releases that touch sign-in, uploads, AI or email, run
[docs/STAGING_SMOKE_TEST.md](docs/STAGING_SMOKE_TEST.md) on a staging deployment.
It checks what automated tests cannot reach: the real Supabase project, Storage,
Gemini, email delivery and hosting.

## 9. Privacy, security and monitoring

**Privacy.** The privacy notice is at `/privacy` (text in `frontend/lib/privacy-content.ts`,
English and Kiswahili). It describes what this code does and the services it uses;
**have whoever is responsible for data protection review it before a pilot**, and update
it if you add services or change hosting. From their Account page, people can download
all their data as JSON and delete their account. Deletion removes the person's data and
their Supabase sign-in in one step (if Supabase cannot be reached, nothing is deleted
and they can retry); courses, reviews and other records they made for others are kept
without their name. The last remaining admin cannot delete their account.

**Security.**
- Every page sends a Content-Security-Policy and other security headers; every API
  response sends security headers and an `X-Request-ID` (also written to the logs).
- Rate limits, per server instance: certificate checks (30 a minute per address),
  frontend error reports (20 a minute per address), data downloads (5 an hour per person).
- CI fails if production dependencies have a known high or critical vulnerability
  (`npm audit`, `pip-audit`). Dependabot proposes updates weekly.
- The frontend runs on Next.js 15.5 and React 19. Next.js 14 is no longer patched;
  14.2.35 had a critical remote-code-execution advisory in its image optimiser.

**Error reporting.** Set `SENTRY_DSN` on the backend to send errors to Sentry or to
GlitchTip (a free, self-hostable alternative that accepts the same DSN). The
frontend sends its crashes to the backend (`POST /api/v1/client-errors`), which removes
email addresses, tokens and query strings and forwards them, so no monitoring script
loads in learners' browsers. Without a DSN, errors only go to the backend logs. No
names, emails, request bodies or IP addresses are sent.

**Uptime.** `.github/workflows/uptime.yml` checks `/health/ready` and the login page
every 15 minutes once you set the repository variables `BACKEND_URL` and
`FRONTEND_URL` (Settings > Secrets and variables > Actions > Variables). GitHub emails
the person who last changed the workflow when a check fails. GitHub can delay scheduled
runs, so for alerts within minutes also add a free external monitor (for example
UptimeRobot or Better Stack) pointed at `<backend>/health/ready`.

## 10. Checks

CI (`.github/workflows/ci.yml`) runs these on every pull request; run them locally
before pushing:

```bash
cd backend && python -m pytest -q
cd frontend && npm run lint && npm run typecheck && npm run test:e2e
cd frontend && npm run test:perf && npm run check:bundle
```

Backend tests include PostgreSQL integration tests (`backend/tests/integration`) that
run when `TEST_DATABASE_URL` points at a PostgreSQL server whose user may create
databases, for example
`TEST_DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/postgres`.
Each run creates a throwaway database, applies every migration, and drops it. CI
runs them against PostgreSQL 16; without the variable they are skipped.

`npm run test:e2e` builds the frontend and runs Playwright tests against
`frontend/e2e/mock-server.mjs`, a local stand-in for Supabase Auth and the API, so
it needs no real services or secrets. Install the browser once with
`npx playwright install chromium`.

Two performance budgets also run in CI:

- `npm run test:perf` runs Lighthouse on the landing, log-in, certificate check,
  dashboard, course and tutor pages, as a mid-range phone on slow 4G. Each page needs a
  performance score of at least 90, its largest content shown within 2.5 s, at most
  300 ms of blocked main thread, and a layout shift under 0.1. Each test attaches
  Lighthouse's full report to the Playwright report, which CI uploads when a check fails.
- `npm run check:bundle` (after a build) fails if a page's first-load JavaScript, gzipped,
  grows past its budget in `frontend/scripts/check-bundle-size.mjs`: 135 kB for public
  pages, 160 kB for sign-in pages, 170 kB for signed-in pages and 180 kB for the course
  editor. Raise a budget only on purpose.
