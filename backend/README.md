# BLECA AI Backend (FastAPI)

## Local PostgreSQL setup

1. Install and start PostgreSQL. Create a database named `bleca_ai` and a login
   role named `bleca_ai_app` with access to that database.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` for that role. Keep the
   file private; it is ignored by Git.
3. Install the API's dependencies (step 4's first three commands), then from the
   repository root create or update the schema and demo content:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local-db.ps1 -IncludeDemoSeed
   ```

   This runs `python -m app.migrate`, which applies only the migrations the database
   has not had yet, so it is safe to run again after pulling changes. Omit
   `-IncludeDemoSeed` for an empty application database; add `-Status` to only list
   what is applied and pending.
4. Install and run the API:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```

The API is at http://localhost:8000 and its docs are at http://localhost:8000/docs.

## Integrations

- Application data is read and written directly through SQLAlchemy and psycopg.
- Supabase Auth remains the identity provider. Set `SUPABASE_URL` so the API can
  verify JWTs against its signing keys. Set `SUPABASE_JWT_SECRET` only for legacy
  HS256 projects.
- Supabase Storage remains the private PDF store. Set
  `SUPABASE_SERVICE_ROLE_KEY` to enable upload and download routes.
- Set `GEMINI_API_KEY` to enable AI features. The API and health route can start
  without Gemini credentials; AI calls report an error until configured.
- Embeddings are stored as PostgreSQL arrays and ranked with exact cosine
  similarity, so local tutor search does not require pgvector.

## First admin

Sign up through the frontend. After the first authenticated API request creates
the local profile and learner role, grant the admin role in the local database:

```sql
insert into user_roles(user_id, role)
values ('<your-supabase-auth-user-uuid>', 'admin');
```

## Structure

- `app/core`: settings, PostgreSQL access, JWT verification, role checks
- `app/api/routes`: HTTP endpoints
- `app/schemas`: Pydantic request and response models
- `app/services`: application rules and persistence
- `app/agents`: AI agent modules

The PostgreSQL database should be reachable only by the backend. FastAPI checks
roles and record access before querying application tables.
