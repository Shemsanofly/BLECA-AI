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
4. Apply SQL files `001_schema.sql` through `008_reviews_mentoring_certificates.sql` to a
   **fresh PostgreSQL database**, in numeric order. On Windows, run
   `scripts/local-db.ps1 -IncludeDemoSeed`; it connects with `DATABASE_URL` and
   also loads demo content. The SQL setup does not require pgvector.
5. Password reset: under Supabase Auth > URL Configuration, set **Site URL** to the
   frontend URL and add `<frontend-url>/reset-password` to **Redirect URLs**
   (also `http://localhost:3000/reset-password` for local work). The default
   "Reset Password" email works when the learner opens the link in the same
   browser they requested it from. To make links work on any device, change that
   email template's link to
   `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery`.

### Upgrading an existing database

Apply only the migrations you have not run yet, **before deploying the backend**:

- `006_tutor_citations.sql`: the AI Tutor stores practice exercises and the indexer
  stores page numbers. Materials indexed earlier show citations without page numbers
  until an instructor clicks "Approve and index" for them again.
- `007_admin_tools.sql`: stores each user's email on sign-in so admins can find
  people by email. Existing users are searchable by name until they next sign in.
- `008_reviews_mentoring_certificates.sql`: per-question grades and a review flag
  on assessment attempts, who logged each mentoring session, and certificates for
  courses already completed before certificates existed. Attempts submitted
  earlier have no per-question grades, so they never appear in the review queue.

## 2. Backend on Render

1. Push the repository to GitHub and create a Render Blueprint from `render.yaml`.
2. Configure `DATABASE_URL` to a reachable PostgreSQL database, plus
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and
   `FRONTEND_ORIGINS` (for example `https://bleca-ai.vercel.app`). Set
   `SUPABASE_JWT_SECRET` only for a legacy HS256 Supabase project.
3. Verify `https://<service>.onrender.com/health` returns `{"status":"ok"}`.

## 3. Frontend on Vercel

1. Create a Vercel project with `frontend` as its root directory.
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
   `NEXT_PUBLIC_API_URL` (the Render URL without a trailing slash).
3. Add the Vercel URL to the backend's `FRONTEND_ORIGINS` and redeploy.

## 4. Local run (PowerShell)

Prepare PostgreSQL with a `bleca_ai` database and a `bleca_ai_app` login. Copy
`backend/.env.example` to `backend/.env`, then set `DATABASE_URL`, `SUPABASE_URL`,
and the available integration keys. From the repository root:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local-db.ps1 -IncludeDemoSeed
```

In one terminal:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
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
and tutor questions. Confirm private PDF operations use the Storage bucket and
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

`frontend/e2e/a11y.spec.ts` runs axe accessibility checks (WCAG 2.1 A and AA) on every
main page, on desktop and phone sizes. Automated checks catch only part of the
picture: also test with a keyboard and a screen reader before a pilot.

## 8. Checks

CI (`.github/workflows/ci.yml`) runs these on every pull request; run them locally
before pushing:

```bash
cd backend && python -m pytest -q
cd frontend && npm run lint && npm run typecheck && npm run test:e2e
```

`npm run test:e2e` builds the frontend and runs Playwright tests against
`frontend/e2e/mock-server.mjs`, a local stand-in for Supabase Auth and the API, so
it needs no real services or secrets. Install the browser once with
`npx playwright install chromium`.
