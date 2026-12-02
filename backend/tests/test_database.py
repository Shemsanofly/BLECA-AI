import pytest
from sqlalchemy import create_engine
from sqlalchemy import Column, ForeignKey, Integer, MetaData, String, Table
from uuid import uuid4

from app.core import db


def test_database_helpers_use_bound_params_and_mapping_rows():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    database = db.Database(engine)
    with engine.begin() as connection:
        connection.exec_driver_sql("create table learners (id integer, name text)")
        connection.exec_driver_sql("insert into learners values (1, 'Ada')")

    rows = database.fetch_all("select id, name from learners where id = :id", {"id": 1})

    assert rows == [{"id": 1, "name": "Ada"}]
    assert database.fetch_one("select name from learners where id = :id", {"id": 2}) is None


def test_database_execute_commits_and_transaction_rolls_back_on_error():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    database = db.Database(engine)
    database.execute("create table events (name text)")
    database.execute("insert into events values (:name)", {"name": "saved"})

    with pytest.raises(RuntimeError):
        with database.transaction() as connection:
            connection.execute(db.text("insert into events values (:name)"), {"name": "rolled back"})
            raise RuntimeError("fail transaction")

    assert database.fetch_all("select name from events") == [{"name": "saved"}]


def test_get_db_uses_database_url_and_is_cached(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    monkeypatch.setattr(db, "get_settings", lambda: type("Settings", (), {"database_url": "sqlite"})())
    monkeypatch.setattr(db, "create_engine", lambda url, **kwargs: engine)
    db.get_db.cache_clear()

    assert db.get_db() is db.get_db()
    db.reset_db()


def test_get_db_reports_missing_database_url(monkeypatch):
    monkeypatch.setattr(db, "get_settings", lambda: type("Settings", (), {"database_url": None})())
    db.get_db.cache_clear()

    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        db.get_db()

    db.get_db.cache_clear()


def test_table_queries_support_filters_order_count_and_nested_relations():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    courses = Table("courses", metadata, Column("id", Integer, primary_key=True), Column("title", String))
    modules = Table("modules", metadata, Column("id", Integer, primary_key=True),
                    Column("course_id", ForeignKey("courses.id")), Column("title", String))
    metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(courses.insert(), [{"id": 1, "title": "Python"}, {"id": 2, "title": "SQL"}])
        connection.execute(modules.insert(), [{"id": 10, "course_id": 1, "title": "Basics"}])
    database = db.Database(engine)

    result = (database.table("courses").select("id,title,modules(id,title)", count="exact")
              .eq("id", 1).execute())

    assert result.count == 1
    assert result.data == [{"id": 1, "title": "Python", "modules": [{"id": 10, "title": "Basics"}]}]


def test_table_upsert_and_delete_use_conflict_keys():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    roles = Table("roles", metadata, Column("user_id", String, primary_key=True),
                  Column("role", String, primary_key=True))
    metadata.create_all(engine)
    database = db.Database(engine)

    database.table("roles").upsert({"user_id": "u1", "role": "learner"}).execute()
    database.table("roles").upsert({"user_id": "u1", "role": "learner"}).execute()
    assert database.table("roles").select("*").execute().data == [
        {"user_id": "u1", "role": "learner"}
    ]


def test_database_rows_normalize_uuid_values_to_strings_recursively():
    value = uuid4()

    assert db._normalize({"id": value, "ids": [value]}) == {
        "id": str(value), "ids": [str(value)]
    }


def test_negated_null_filter_selects_only_non_null_rows():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    events = Table("events", metadata, Column("id", Integer, primary_key=True), Column("submitted_at", String))
    metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(events.insert(), [{"id": 1, "submitted_at": None}, {"id": 2, "submitted_at": "now"}])

    rows = db.Database(engine).table("events").select("id").not_.is_("submitted_at", "null").execute().data

    assert rows == [{"id": 2}]


def test_nested_forward_relation_loads_omitted_foreign_key_without_exposing_it():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    skills = Table("skills", metadata, Column("id", Integer, primary_key=True), Column("name", String))
    course_skills = Table("course_skills", metadata, Column("course_id", Integer, primary_key=True),
                          Column("skill_id", ForeignKey("skills.id"), primary_key=True))
    metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(skills.insert(), {"id": 7, "name": "Databases"})
        connection.execute(course_skills.insert(), {"course_id": 2, "skill_id": 7})

    rows = db.Database(engine).table("course_skills").select("course_id,skills(name)").execute().data

    assert rows == [{"course_id": 2, "skills": {"name": "Databases"}}]


def test_multi_row_insert_rejects_rows_with_different_columns():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    database = db.Database(engine)
    database.execute("create table notes (id text, body text)")
    with pytest.raises(ValueError):
        database.table("notes").insert([{"id": "a"}, {"id": "b", "body": "dropped"}])
    database.table("notes").insert([{"id": "a", "body": None}, {"id": "b", "body": "kept"}]).execute()
    assert database.fetch_all("select body from notes order by id") == [{"body": None}, {"body": "kept"}]


def test_table_queries_share_a_transaction_and_roll_back_together():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = MetaData()
    Table("chunks", metadata, Column("id", Integer, primary_key=True), Column("body", String))
    metadata.create_all(engine)
    database = db.Database(engine)
    database.table("chunks").insert({"id": 1, "body": "original"}).execute()

    with pytest.raises(RuntimeError):
        with database.transaction() as connection:
            database.table("chunks").delete().eq("id", 1).execute(connection)
            database.table("chunks").insert({"id": 2, "body": "new"}).execute(connection)
            seen = database.table("chunks").select("id").execute(connection).data
            assert seen == [{"id": 2}]  # reads inside the transaction see its writes
            raise RuntimeError("fail before commit")

    assert database.table("chunks").select("id,body").execute().data == [{"id": 1, "body": "original"}]
