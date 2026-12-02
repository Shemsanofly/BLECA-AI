# Local PostgreSQL Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run BLECA AI with application data in local PostgreSQL while keeping the frontend and backend operational and retaining Supabase Auth and PDF Storage.

**Architecture:** Replace backend Supabase PostgREST access with SQLAlchemy Core backed by psycopg and a `DATABASE_URL`. A local table-query facade translates the current service query subset into bound PostgreSQL statements; Supabase remains for JWT JWKS and Storage. Adapt clean-install SQL scripts and provide a local migration/seed workflow.

**Tech Stack:** Python 3.13, FastAPI, SQLAlchemy Core, psycopg 3, PostgreSQL, exact cosine similarity over `double precision[]`, existing Next.js and Supabase Auth/Storage clients.

**Spec:** `docs/superpowers/specs/2026-12-01-local-postgresql-design.md`

## Global Constraints

- Keep the frontend login/session flow and Supabase JWT verification.
- Keep PDF files in the existing private Supabase Storage bucket.
- Read application data only through the direct PostgreSQL connection.
- Preserve API response fields and backend authorization checks.
- Never commit local database, Supabase, or Gemini secrets.
- Exact cosine matching scans embeddings and may need pgvector indexing if the corpus grows substantially.

## Review Focus

- Empty or malformed `DATABASE_URL`: settings should fail with a clear startup error and never expose credentials.
- Missing local profile for a valid Supabase JWT: lazily create profile and learner role without duplicating them on repeat requests.
- Queries returning zero or multiple rows: preserve existing endpoint behavior, status codes, and response shapes.
- JSON/array/UUID/numeric values: map cleanly between PostgreSQL and existing Pydantic/API payloads.
- Missing Supabase Storage credentials: startup should remain available and file operations should return a useful error.

## File Map

- `backend/app/core/config.py`: PostgreSQL URL and retained external integration settings.
- `backend/app/core/db.py`: SQLAlchemy engine, connection lifecycle, parameterized execution, row helpers, and the local table-query facade.
- `backend/app/core/security.py`: PostgreSQL role reads and idempotent local profile provisioning.
- `backend/app/api/routes/`, `backend/app/services/`, `backend/app/agents/`: keep existing query call shapes backed by local direct SQL; preserve outputs.
- `backend/app/services/course_management.py`, `backend/app/services/ingestion.py`: retain Storage through the Supabase Storage SDK client.
- `sql/001_schema.sql`–`sql/005_course_assessments.sql`: standalone PostgreSQL schema without Supabase `auth` schema/RLS functions/triggers; preserve constraints and feature SQL.
- `backend/requirements.txt`, `backend/.env.example`, `frontend/.env.example`: dependencies and local configuration.
- `scripts/local-db.ps1` (new): initialize schema and optional demo seed against `DATABASE_URL`.
- `README.md`, `backend/README.md`, `DEPLOY.md`: revised local setup and retained Supabase Auth/Storage requirements.
- Backend tests: focused tests for database settings, query facade, profile provisioning, and existing service semantics.

## Tasks

### Task 1: PostgreSQL connection foundation

- Add SQLAlchemy and psycopg dependencies.
- Add `database_url` configuration with a clear validation error when missing.
- Implement a cached SQLAlchemy engine, transaction/context manager, bound SQL helpers, and the subset of `table()`/`rpc()` operators used by existing services.
- Add unit tests proving URL handling, bound parameters, mappings, transactions, and disposal behavior with a mocked engine.
- Update backend env example with a local PostgreSQL URL placeholder.

### Task 2: Standalone schema and local DB setup

- Adapt schema migration 001 to use UUID IDs without `auth.users` FKs; remove Supabase `auth.uid()` functions and policies because backend authorization remains authoritative.
- Remove the trigger in migration 002 that reads `auth.users`; implement cosine matching over `double precision[]` arrays.
- Ensure migrations 003–005 remain idempotent or document clean-database-only behavior consistently; preserve course quiz RPC or move it to a transaction in its service task.
- Add `scripts/local-db.ps1` to apply SQL files in order and optionally load demo seed data, propagating `psql` failures.
- Document PostgreSQL prerequisites and add SQL/setup smoke checks where a local database is available.

### Task 3: Auth and role persistence

- Replace role lookup with direct SQL.
- After verifying a Supabase JWT, provision `profiles` and default `learner` role idempotently using `sub`, `email`, and `user_metadata.full_name` claims.
- Preserve the 60-second role cache and explicit admin bootstrap.
- Add tests for first login, repeated login, pre-existing roles, and missing optional name/email claims.

### Task 4: API route and core service data access

- Convert learner, me, admin, course service, assessment service, roadmap service, tutor service, and audit writes to parameterized PostgreSQL statements.
- Preserve existing function boundaries, HTTP errors, result fields, conflict behavior, and atomic multi-write operations.
- Add focused tests for CRUD and relationship behavior using a disposable PostgreSQL database or mocked SQLAlchemy connection fixtures.

### Task 5: Agent data access and vector retrieval

- Convert assessment, profiling, roadmap, tutor, and base-agent persistence to direct SQL.
- Replace PostgREST nested selections with explicit joins and deterministic result shaping.
- Implement approved/enrolled-course vector retrieval using PostgreSQL/pgvector; handle missing extension with an actionable error at operation time.
- Add focused tests for agent data shaping, learner course scoping, empty matches, and vector result mapping.

### Task 6: Course management and retained Storage

- Convert course management queries and quiz saving to PostgreSQL transactions.
- Retain Supabase Storage upload/download/removal; isolate Supabase client construction to Storage only and make missing Storage config fail only when storage is used.
- Preserve rollback cleanup if the material row insert fails.
- Add focused tests for nested course responses, course authorization, quiz save, and upload cleanup.

### Task 7: Remove old database dependencies and document startup

- Remove Supabase PostgREST client dependency if the Storage-only client supports a smaller dependency; otherwise keep the package and clearly isolate usage.
- Update local setup docs and env examples, including Supabase Auth/Storage settings, PostgreSQL initialization, API command, and frontend command.
- Confirm frontend configuration remains compatible and no application-data path uses PostgREST/RPC.

### Task 8: Run and verify both services

- Apply the schema and demo seed to local PostgreSQL when a server is installed and configured.
- Run backend startup and verify `/health`; run frontend startup and verify HTTP 200.
- Verify application routes that do not require a real user, and report authenticated flow limits when no Supabase/Gemini credentials are provided.
- Record commands and observed results in the final handoff.

## Execution Notes

- Use test-driven development for code behavior changes. Keep configuration and generated files proportionate to their owning task.
- Run the smallest relevant checks per task, then the full backend test suite and frontend production build only if dependencies and the environment allow.
- Do not commit local environment files, database data, or secrets.
