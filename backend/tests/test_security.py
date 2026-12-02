from sqlalchemy import Column, MetaData, String, Table, create_engine

from app.core import security
from app.core.db import Database


def test_verified_claims_idempotently_create_local_profile_and_learner_role(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    Table("profiles", metadata, Column("id", String, primary_key=True), Column("full_name", String),
          Column("email", String))
    Table("user_roles", metadata, Column("user_id", String, primary_key=True),
          Column("role", String, primary_key=True))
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
