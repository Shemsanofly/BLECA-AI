"""Apply the SQL migrations in ../sql that a database has not had yet.

    python -m app.migrate                       # apply pending migrations (uses DATABASE_URL)
    python -m app.migrate --status              # list applied and pending, change nothing
    python -m app.migrate --include-demo-seed   # also load 003_demo_seed.sql (local/staging only)

Applied versions are recorded in the schema_migrations table. Each migration runs in
its own transaction, and an advisory lock stops two servers migrating at once.

Databases set up by hand before this runner existed have no schema_migrations table.
On first run the runner checks which migrations are already present (by the tables,
columns and functions they create), records those as applied without re-running them,
and then applies only what is missing.
"""
from __future__ import annotations

import argparse
import os
import sys
from dataclasses import dataclass
from pathlib import Path

DEMO_SEED = "003_demo_seed"
_LOCK_KEY = 72_351_904  # arbitrary, constant advisory-lock id for migrations

# How to recognise migrations that were applied by hand before tracking existed.
# Migrations added after the runner are always recorded, so they need no entry here.
_ALREADY_APPLIED_CHECKS = {
    "001_schema": "select to_regclass('public.profiles') is not null",
    "002_ai_support": "select exists (select 1 from pg_proc where proname = 'cosine_similarity')",
    "004_pilot_security": """select exists (select 1 from pg_proc where proname = 'match_material_chunks'
                             and pg_get_function_arguments(oid) like '%p_course_ids%')""",
    "005_course_assessments": "select exists (select 1 from pg_proc where proname = 'save_course_quiz')",
}
_COLUMN_CHECK = """select exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = '{table}' and column_name = '{column}')"""
_ALREADY_APPLIED_CHECKS.update({
    "006_tutor_citations": _COLUMN_CHECK.format(table="material_chunks", column="page_number"),
    "007_admin_tools": _COLUMN_CHECK.format(table="profiles", column="email"),
    "008_reviews_mentoring_certificates": _COLUMN_CHECK.format(table="assessment_attempts", column="grades"),
    "009_notifications": "select to_regclass('public.notifications') is not null",
    "010_ingestion_jobs": _COLUMN_CHECK.format(table="learning_materials", column="ingest_status"),
    "011_tutor_feedback": _COLUMN_CHECK.format(table="tutor_messages", column="feedback_helpful"),
    "012_tutor_evidence": _COLUMN_CHECK.format(table="tutor_messages", column="evidence"),
    "013_deleted_account_lookup": "select to_regclass('public.audit_log_deleted_accounts_idx') is not null",
    "014_faster_cosine": """select exists (select 1 from pg_proc where proname = 'cosine_similarity'
                            and prosrc like '%unnest(a, b)%')""",
    "015_mentor_profiles_backfill": """select not exists (select 1 from user_roles r where r.role = 'mentor'
                                       and not exists (select 1 from mentor_profiles p
                                                       where p.user_id = r.user_id))""",
})
# Convention for new migrations: write them so they are safe to run twice ("if not exists",
# "create or replace"), and add a check above. Then a migration someone applied by hand
# is recognised, and re-running one is harmless even if a check is missing.


@dataclass(frozen=True)
class Migration:
    version: str
    path: Path

    def sql(self) -> str:
        return self.path.read_text(encoding="utf-8")


def migrations_dir() -> Path:
    return Path(os.environ.get("MIGRATIONS_DIR") or Path(__file__).resolve().parents[2] / "sql")


def discover(directory: Path | None = None, include_demo_seed: bool = False) -> list[Migration]:
    """All migration files in order. The demo seed is left out unless asked for."""
    found = sorted((directory or migrations_dir()).glob("[0-9][0-9][0-9]_*.sql"))
    return [Migration(p.stem, p) for p in found if include_demo_seed or p.stem != DEMO_SEED]


def psycopg_url(url: str) -> str:
    """psycopg wants postgresql://, SQLAlchemy URLs say postgresql+psycopg://."""
    return url.replace("postgresql+psycopg://", "postgresql://", 1)


def _ensure_table(conn) -> bool:
    """Create the tracking table. Returns True if it was just created."""
    existed = conn.execute("select to_regclass('public.schema_migrations') is not null").fetchone()[0]
    if not existed:
        conn.execute("""create table schema_migrations (
            version    text primary key,
            applied_at timestamptz not null default now(),
            adopted    boolean not null default false  -- recorded from an existing schema, not run
        )""")
    return not existed


def _adopt_existing(conn, migrations: list[Migration], log) -> None:
    """For a database set up before tracking: record migrations whose objects already exist."""
    for m in migrations:
        check = _ALREADY_APPLIED_CHECKS.get(m.version)
        if check and conn.execute(check).fetchone()[0]:
            conn.execute("insert into schema_migrations (version, adopted) values (%s, true)", (m.version,))
            log(f"  recorded {m.version} as already applied (found in the existing schema)")


def applied_versions(conn) -> set[str]:
    if not conn.execute("select to_regclass('public.schema_migrations') is not null").fetchone()[0]:
        return set()
    return {row[0] for row in conn.execute("select version from schema_migrations")}


def pending(conn, migrations: list[Migration]) -> list[Migration]:
    done = applied_versions(conn)
    return [m for m in migrations if m.version not in done]


def migrate(database_url: str, include_demo_seed: bool = False, status_only: bool = False,
            directory: Path | None = None, log=print) -> list[str]:
    """Apply pending migrations. Returns the versions applied (or pending, with status_only)."""
    import psycopg

    migrations = discover(directory, include_demo_seed)
    with psycopg.connect(psycopg_url(database_url), autocommit=True) as conn:
        if status_only:
            todo = pending(conn, migrations)
            for m in migrations:
                log(f"  {'pending' if m in todo else 'applied'}  {m.version}")
            return [m.version for m in todo]

        conn.execute("select pg_advisory_lock(%s)", (_LOCK_KEY,))
        try:
            with conn.transaction():
                created = _ensure_table(conn)
                has_schema = conn.execute("select to_regclass('public.profiles') is not null").fetchone()[0]
                if created and has_schema:
                    log("Existing database without migration tracking: checking what is already applied.")
                    _adopt_existing(conn, migrations, log)
            applied = []
            for m in pending(conn, migrations):
                if m.version == DEMO_SEED and conn.execute(
                        "select to_regclass('public.courses') is not null and exists (select 1 from courses)").fetchone()[0]:
                    log(f"  skipping {m.version}: this database already has courses")
                    continue
                log(f"  applying {m.version}")
                with conn.transaction():
                    conn.execute(m.sql())
                    conn.execute("insert into schema_migrations (version) values (%s)", (m.version,))
                applied.append(m.version)
            log("Database is up to date." if not applied else f"Applied {len(applied)} migration(s).")
            return applied
        finally:
            conn.execute("select pg_advisory_unlock(%s)", (_LOCK_KEY,))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--database-url", help="defaults to DATABASE_URL")
    parser.add_argument("--include-demo-seed", action="store_true", help="also load 003_demo_seed.sql")
    parser.add_argument("--status", action="store_true", help="show applied and pending migrations only")
    args = parser.parse_args(argv)
    url = args.database_url
    if not url:
        from app.core.config import get_settings
        url = get_settings().database_url
    if not url:
        print("Set DATABASE_URL (or pass --database-url).", file=sys.stderr)
        return 2
    try:
        todo = migrate(url, include_demo_seed=args.include_demo_seed, status_only=args.status)
    except Exception as exc:  # show a clear message, not a stack trace, at deploy time
        print(f"Migration failed: {exc}", file=sys.stderr)
        return 1
    return 1 if args.status and todo else 0


if __name__ == "__main__":
    sys.exit(main())
