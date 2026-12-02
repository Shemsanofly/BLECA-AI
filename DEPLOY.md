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
4. Apply SQL files `001_schema.sql` through `005_course_assessments.sql` to a
   **fresh PostgreSQL database**, in numeric order. On Windows, run
   `scripts/local-db.ps1 -IncludeDemoSeed`; it connects with `DATABASE_URL` and
   also loads demo content. The SQL setup does not require pgvector.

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

Sign up through the app, then use the new user's Supabase Auth UUID to grant an
admin role in the local PostgreSQL database:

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
