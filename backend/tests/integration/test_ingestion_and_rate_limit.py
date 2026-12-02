"""Background material indexing and the atomic AI rate limit, on real PostgreSQL.

Set TEST_DATABASE_URL to a PostgreSQL URL whose user may create databases, e.g.
postgresql+psycopg://postgres:postgres@localhost:5432/postgres
The module creates a throwaway database, migrates it, and drops it afterwards.
"""
import asyncio
import os
import threading
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException
from pydantic import BaseModel
from sqlalchemy import create_engine

from app.agents import base
from app.agents.llm import Usage
from app.core import db as db_module
from app.core.security import CurrentUser
from app.services import ingestion

URL = os.getenv("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL is not set")


@pytest.fixture(scope="module")
def migrated_url():
    import psycopg
    from app import migrate

    name = f"bleca_it_{uuid.uuid4().hex[:10]}"
    admin_url = migrate.psycopg_url(URL)
    with psycopg.connect(admin_url, autocommit=True) as conn:
        conn.execute(f'create database "{name}"')
    try:
        test_url = f"{URL.rsplit('/', 1)[0]}/{name}"
        migrate.migrate(test_url, log=lambda *_: None)
        yield test_url
    finally:
        with psycopg.connect(admin_url, autocommit=True) as conn:
            conn.execute(f'drop database if exists "{name}" with (force)')


@pytest.fixture
def database(migrated_url, monkeypatch):
    engine = create_engine(migrated_url, pool_size=15, max_overflow=5)
    database = db_module.Database(engine)
    for module in (ingestion, base):
        monkeypatch.setattr(module, "get_db", lambda: database)
    yield database
    engine.dispose()


@pytest.fixture
def staff(database):
    user_id = str(uuid.uuid4())
    database.execute("insert into profiles (id, full_name) values (:id, 'Staff')", {"id": user_id})
    return user_id


@pytest.fixture
def material(database, staff):
    course = database.insert_returning(
        "insert into courses (title, created_by) values ('Test course', :u) returning id", {"u": staff})
    return database.insert_returning(
        "insert into learning_materials (course_id, title, storage_path, mime_type, uploaded_by) "
        "values (:c, 'Notes', 'test/notes.pdf', 'application/pdf', :u) returning id",
        {"c": course["id"], "u": staff})["id"]


def _material(database, material_id):
    return database.fetch_one("select * from learning_materials where id = :id", {"id": material_id})


def _chunks(database, material_id):
    return [r["content"] for r in database.fetch_all(
        "select content from material_chunks where material_id = :id order by chunk_index",
        {"id": material_id})]


def _fake_pipeline(monkeypatch, text="Variables store values. " * 200, fail_embed=False):
    half = len(text) // 2  # two "PDF pages", so page numbers are exercised too
    monkeypatch.setattr(ingestion, "_fetch_pages", lambda material: ([text[:half], text[half:]], True))

    async def fake_embed(texts):
        if fail_embed:
            raise RuntimeError("model unavailable")
        return [[0.1] * 768 for _ in texts]

    monkeypatch.setattr(ingestion, "embed", fake_embed)


# ---- material ingestion -------------------------------------------------------

def test_start_ingest_claims_once(database, material):
    ingestion.start_ingest(material)
    assert _material(database, material)["ingest_status"] == "processing"

    with pytest.raises(HTTPException) as exc:
        ingestion.start_ingest(material)
    assert exc.value.status_code == 409


def test_start_ingest_reclaims_a_stale_job(database, material):
    database.execute("update learning_materials set ingest_status = 'processing', "
                     "ingest_started_at = :t where id = :id",
                     {"id": material, "t": datetime.now(timezone.utc) - timedelta(hours=1)})
    ingestion.start_ingest(material)  # does not raise
    assert _material(database, material)["ingest_status"] == "processing"


def test_start_ingest_unknown_material(database):
    with pytest.raises(HTTPException) as exc:
        ingestion.start_ingest(str(uuid.uuid4()))
    assert exc.value.status_code == 404


def test_run_ingest_saves_everything_together(database, material, staff, monkeypatch):
    _fake_pipeline(monkeypatch)
    ingestion.start_ingest(material)

    count = asyncio.run(ingestion.run_ingest(material, staff))

    row = _material(database, material)
    assert count > 0 and len(_chunks(database, material)) == count
    assert row["ingest_status"] == "ready" and row["is_approved"] and row["approved_by"] == staff
    pages = {r["page_number"] for r in database.fetch_all(
        "select page_number from material_chunks where material_id = :id", {"id": material})}
    assert pages == {1, 2}
    assert database.fetch_one("select count(*) as n from audit_log where entity_id = :id",
                              {"id": material})["n"] == 1


def test_failed_save_keeps_previous_index(database, material, staff, monkeypatch):
    _fake_pipeline(monkeypatch, text="Original text. " * 50)
    ingestion.start_ingest(material)
    asyncio.run(ingestion.run_ingest(material, staff))
    before = _chunks(database, material)

    # An approver without a profile breaks the foreign key on the final update,
    # after the old chunks were deleted and new ones inserted in the transaction.
    _fake_pipeline(monkeypatch, text="Replacement text. " * 50)
    ingestion.start_ingest(material)
    assert asyncio.run(ingestion.run_ingest(material, str(uuid.uuid4()))) == 0

    row = _material(database, material)
    assert _chunks(database, material) == before
    assert row["ingest_status"] == "failed" and row["approved_by"] == staff
    assert row["ingest_error"] == "Indexing failed unexpectedly. Please retry."


def test_embedding_failure_is_reported_and_retryable(database, material, staff, monkeypatch):
    _fake_pipeline(monkeypatch, fail_embed=True)
    ingestion.start_ingest(material)
    asyncio.run(ingestion.run_ingest(material, staff))

    row = _material(database, material)
    assert row["ingest_status"] == "failed" and not row["is_approved"]
    assert "AI service" in row["ingest_error"]
    assert _chunks(database, material) == []

    _fake_pipeline(monkeypatch)
    ingestion.start_ingest(material)  # failed jobs may be retried
    asyncio.run(ingestion.run_ingest(material, staff))
    assert _material(database, material)["ingest_status"] == "ready"


# ---- AI rate limit ------------------------------------------------------------

class _Echo(BaseModel):
    text: str


class EchoAgent(base.BaseAgent[_Echo, _Echo]):
    name = "echo"
    allowed_roles = frozenset({"learner"})
    input_model = _Echo
    output_model = _Echo

    async def run(self, user, inp, usage: Usage):
        return inp


def test_concurrent_requests_cannot_exceed_the_hourly_limit(database, staff, monkeypatch):
    monkeypatch.setattr(base._s, "ai_rate_limit_per_hour", 3)
    agent, start = EchoAgent(), threading.Barrier(10)
    outcomes = []

    def attempt():
        start.wait()
        try:
            agent._reserve(str(uuid.uuid4()), staff, {"text": "hi"})
            outcomes.append("ok")
        except HTTPException as exc:
            outcomes.append(exc.status_code)

    threads = [threading.Thread(target=attempt) for _ in range(10)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert outcomes.count("ok") == 3 and outcomes.count(429) == 7


def test_agent_run_is_recorded_from_running_to_success(database, staff):
    user = CurrentUser(id=staff, email=None, roles=frozenset({"learner"}))

    result = asyncio.run(EchoAgent().execute(user, {"text": "hello"}))

    row = database.fetch_one("select status, output from ai_agent_runs where id = :id",
                             {"id": result.run_id})
    assert row == {"status": "success", "output": {"text": "hello"}}
