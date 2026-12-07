import pytest
from fastapi import HTTPException
from sqlalchemy import Column, Integer, MetaData, String, Table, create_engine

from app.core import security
from app.core.db import Database


def test_verified_claims_idempotently_create_local_profile_and_learner_role(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    Table("profiles", metadata, Column("id", String, primary_key=True), Column("full_name", String),
          Column("email", String))
    Table("user_roles", metadata, Column("user_id", String, primary_key=True),
          Column("role", String, primary_key=True))
    Table("audit_log", metadata, Column("id", Integer, primary_key=True), Column("actor_id", String),
          Column("action", String), Column("entity", String), Column("entity_id", String))
    metadata.create_all(engine)
    database = Database(engine)
    monkeypatch.setattr(security, "get_db", lambda: database)
    security._roles_cache.clear()
    claims = {"sub": "user-1", "email": "ada@example.test",
              "user_metadata": {"full_name": "Ada Lovelace"}}

    first_roles = security._load_roles("user-1", claims)
    second_roles = security._load_roles("user-1", claims)

    assert first_roles == second_roles == frozenset({"learner"})
    assert database.table("profiles").select("*").execute().data == [
        {"id": "user-1", "full_name": "Ada Lovelace", "email": "ada@example.test"}
    ]
    assert database.table("user_roles").select("*").execute().data == [
        {"user_id": "user-1", "role": "learner"}
    ]



def _db(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    Table("profiles", metadata, Column("id", String, primary_key=True), Column("full_name", String),
          Column("email", String))
    Table("user_roles", metadata, Column("user_id", String, primary_key=True),
          Column("role", String, primary_key=True))
    Table("audit_log", metadata, Column("id", Integer, primary_key=True), Column("actor_id", String),
          Column("action", String), Column("entity", String), Column("entity_id", String))
    metadata.create_all(engine)
    database = Database(engine)
    monkeypatch.setattr(security, "get_db", lambda: database)
    security._roles_cache.clear()
    return database


def test_a_deleted_account_is_not_recreated_by_a_token_that_is_still_valid(monkeypatch):
    database = _db(monkeypatch)
    database.table("audit_log").insert({"action": "delete_account", "entity": "profiles",
                                        "entity_id": "gone-1"}).execute()
    with pytest.raises(HTTPException) as e:
        security._load_roles("gone-1", {"sub": "gone-1", "email": "gone@example.test"})
    assert e.value.status_code == 401
    assert database.table("profiles").select("*").execute().data == []
    assert database.table("user_roles").select("*").execute().data == []


def test_a_token_without_a_subject_is_unauthorized_not_a_server_error(monkeypatch):
    monkeypatch.setattr(security, "decode_token", lambda token: {"email": "x@example.test"})
    from fastapi.security import HTTPAuthorizationCredentials
    with pytest.raises(HTTPException) as e:
        security.get_current_user(HTTPAuthorizationCredentials(scheme="Bearer", credentials="t"))
    assert e.value.status_code == 401
