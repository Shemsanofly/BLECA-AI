# Local PostgreSQL migration design

Date: 2026-12-01

## Intent

Run BLECA AI application data on a local PostgreSQL server and keep the existing frontend and backend usable. Supabase Auth remains the identity provider, and Supabase Storage remains the private PDF store. The backend verifies Supabase JWTs, but performs application data operations directly against PostgreSQL.

## Goals

- Replace Supabase PostgREST calls with a direct PostgreSQL data layer.
- Adapt the SQL setup scripts for a standalone PostgreSQL database, including user/profile creation, role bootstrap, row security assumptions, vector search, and quiz persistence.
- Keep the existing API behavior and frontend login/session flow.
- Make local setup reproducible with environment examples and documented migration/seed commands.
- Start and verify the frontend and backend after the migration, reporting missing external services or credentials clearly.

## Non-goals

- Replace Supabase Auth or its JWT issuer.
- Replace Supabase Storage for uploaded PDFs.
- Change product features, API routes, or the frontend design.
- Migrate production data from the current Supabase database.

## Approaches considered

1. **Direct PostgreSQL access through the Supabase SDK:** This SDK does not connect directly to PostgreSQL; it uses the Supabase HTTP APIs, so it does not meet the request.
2. **Keep Supabase for all data and connect to its PostgreSQL endpoint locally:** This still requires Supabase-managed database access and leaves the app's data layer dependent on PostgREST.
3. **Use SQLAlchemy with a PostgreSQL driver for application data (recommended):** This removes the REST database dependency and supports a standalone local server. It requires replacing the backend's query calls and adapting Supabase-specific SQL assumptions. Supabase Auth and Storage can remain independent integrations.

The requested direction is approach 3, using a local PostgreSQL server.

## Design decisions

- Use SQLAlchemy Core with psycopg and bound statements. A local table-query facade translates the existing service query subset into SQLAlchemy statements, moving data access off PostgREST while preserving service response shapes and authorization logic.
- Keep JWT verification against the configured Supabase Auth JWKS endpoint and retain role checks in the backend.
- Use a local `DATABASE_URL` setting for application data. Database credentials stay in ignored local env files.
- Standalone PostgreSQL cannot reference Supabase's remote `auth.users` table. Remove those foreign keys and the Supabase signup trigger from local migrations; create the local profile and default learner role lazily from verified JWT claims, and retain explicit admin role bootstrap SQL.
- The backend currently uses Supabase's service role, so RLS was not its authorization boundary. Local database access will be private to the backend; authorization remains in backend route/service checks. SQL migrations must remove Supabase-specific `auth.uid()` policies/functions or replace them with valid local equivalents.
- Keep Storage calls through Supabase's storage client. Store embeddings in `double precision[]` columns and use exact cosine similarity, avoiding a native pgvector install in the local setup. Keep quiz save behavior in a PostgreSQL function.
- Provide a clear local startup path. Running the frontend and API does not require a live database for health endpoints, but authenticated/data-backed routes require PostgreSQL, Supabase Auth configuration, and Gemini credentials where applicable.

## Constraints and risks

- This is a broad backend migration: query selection, joins, filters, upserts, nested relationship results, RPCs, and transaction behavior must all be accounted for.
- Exact cosine matching scans stored embeddings and may need pgvector indexing if the corpus grows substantially.
- Auth remains dependent on the existing Supabase project and its JWT keys; a standalone local PostgreSQL database does not provide user accounts.
- Supabase Storage still requires its URL and service-role key.

## Validation and completion

- Adapt and apply schema migrations to a clean local database, then load demo seed data.
- Verify the database connection and representative data reads/writes, including nested course reads, learner progress, quiz submission, and vector search.
- Run the backend and frontend, confirm both local URLs respond, and report any unavailable integration or credential separately.
- Do not claim full feature verification when required external credentials or PostgreSQL extensions are missing.

## Calls left to the builder

- Exact PostgreSQL driver/pool settings and migration command implementation.
- Boundaries and supported operators in the local table-query facade.
