from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine

from app.core import db as db_module
from app.services import course_management, user_admin

ADMIN = frozenset({"admin"})
INSTRUCTOR = frozenset({"instructor"})


def _id() -> str:
    return str(uuid4())


@pytest.fixture
def database(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    with engine.begin() as c:
        c.exec_driver_sql("pragma foreign_keys = on")
    uid = "(lower(hex(randomblob(16))))"
    statements = [
        "create table profiles (id text primary key, full_name text not null, email text)",
        "create table user_roles (user_id text references profiles(id) on delete cascade, role text, primary key (user_id, role))",
        "create table audit_log (id integer primary key, actor_id text, action text, entity text, entity_id text, details JSON)",
        "create table courses (id text primary key, title text, status text, created_by text)",
        "create table course_instructors (course_id text, instructor_id text)",
        f"create table modules (id text primary key default {uid}, course_id text references courses(id) on delete cascade, title text, position int, unique (course_id, position))",
        f"create table lessons (id text primary key default {uid}, module_id text references modules(id) on delete cascade, title text, content text, position int, unique (module_id, position))",
    ]
    with engine.begin() as c:
        for statement in statements:
            c.exec_driver_sql(statement)
    database = db_module.Database(engine)
    monkeypatch.setattr(user_admin, "get_db", lambda: database)
    monkeypatch.setattr(course_management, "_get_db", lambda: database)
    return database


def _course(database, status="draft", owner=None):
    course = _id()
    database.table("courses").insert({"id": course, "title": "Python", "status": status, "created_by": owner}).execute()
    modules = []
    for m in range(3):
        module = _id()
        database.table("modules").insert({"id": module, "course_id": course, "title": f"M{m}", "position": m + 1}).execute()
        lessons = []
        for l in range(2):
            lesson = _id()
            database.table("lessons").insert({"id": lesson, "module_id": module, "title": f"L{m}{l}", "content": "x", "position": l + 1}).execute()
            lessons.append(lesson)
        modules.append((module, lessons))
    return course, modules


def _order(database, table, parent_column, parent):
    rows = database.fetch_all(f"select id from {table} where {parent_column} = :p order by position", {"p": parent})
    return [r["id"] for r in rows]


def test_reorder_modules_and_lessons_rewrites_positions(database):
    course, modules = _course(database)
    wanted = [modules[2][0], modules[0][0], modules[1][0]]
    course_management.reorder_modules("u", ADMIN, course, wanted)
    assert _order(database, "modules", "course_id", course) == wanted

    module, lessons = modules[0]
    course_management.reorder_lessons("u", ADMIN, course, module, list(reversed(lessons)))
    assert _order(database, "lessons", "module_id", module) == list(reversed(lessons))


@pytest.mark.parametrize("case", ["empty", "missing", "duplicate", "foreign"])
def test_reorder_rejects_incomplete_or_foreign_lists(database, case):
    course, modules = _course(database)
    other_course, other_modules = _course(database)
    all_ids = [m for m, _ in modules]
    ids = {"empty": [], "missing": all_ids[:2], "duplicate": all_ids + all_ids[:1],
           "foreign": all_ids[:2] + [other_modules[0][0]]}[case]
    with pytest.raises(HTTPException) as err:
        course_management.reorder_modules("u", ADMIN, course, ids)
    assert err.value.status_code == 422
    assert _order(database, "modules", "course_id", course) == all_ids  # unchanged


def test_delete_module_and_lesson_on_draft_only(database):
    course, modules = _course(database)
    module, lessons = modules[0]
    course_management.delete_lesson("u", ADMIN, course, module, lessons[0])
    assert _order(database, "lessons", "module_id", module) == [lessons[1]]
    with pytest.raises(HTTPException) as err:
        course_management.delete_lesson("u", ADMIN, course, modules[1][0], lessons[1])  # wrong module
    assert err.value.status_code == 404

    course_management.delete_module("u", ADMIN, course, module)
    assert module not in _order(database, "modules", "course_id", course)

    published, pmods = _course(database, status="published")
    with pytest.raises(HTTPException) as err:
        course_management.delete_module("u", ADMIN, published, pmods[0][0])
    assert err.value.status_code == 409


def test_instructor_cannot_edit_someone_elses_course(database):
    course, modules = _course(database, owner="someone-else")
    with pytest.raises(HTTPException) as err:
        course_management.reorder_modules("me", INSTRUCTOR, course, [m for m, _ in modules])
    assert err.value.status_code == 403


def test_archive_and_restore(database):
    course, _ = _course(database, status="published")
    assert course_management.set_course_archived("a", course, True)["status"] == "archived"
    assert course_management.set_course_archived("a", course, True)["status"] == "archived"  # idempotent
    assert course_management.set_course_archived("a", course, False)["status"] == "draft"
    with pytest.raises(HTTPException) as err:
        course_management.set_course_archived("a", course, False)
    assert err.value.status_code == 409


def _user(database, name, email, roles=("learner",)):
    uid = _id()
    database.table("profiles").insert({"id": uid, "full_name": name, "email": email}).execute()
    for role in roles:
        database.table("user_roles").insert({"user_id": uid, "role": role}).execute()
    return uid


def test_search_users_by_email_name_and_id(database):
    amina = _user(database, "Amina Juma", "amina@example.org")
    _user(database, "Baraka Mushi", "baraka@example.org", roles=("learner", "instructor"))
    _user(database, "No Email Yet", None)

    assert [u["id"] for u in user_admin.search_users("AMINA@example")] == [amina]
    assert [u["full_name"] for u in user_admin.search_users("baraka")] == ["Baraka Mushi"]
    assert user_admin.search_users("baraka")[0]["roles"] == ["instructor", "learner"]
    assert [u["full_name"] for u in user_admin.search_users("email yet")] == ["No Email Yet"]
    assert [u["id"] for u in user_admin.search_users(amina)] == [amina]
    assert user_admin.search_users("example.org_") == []      # "_" is literal, not a wildcard
    assert len(user_admin.search_users("example.org")) == 2
    with pytest.raises(HTTPException):
        user_admin.search_users(" a ")


def test_assign_and_remove_roles(database):
    admin = _user(database, "Admin", "admin@example.org", roles=("admin",))
    learner = _user(database, "Amina", "amina@example.org")

    assert user_admin.assign_role(admin, learner, "instructor")["roles"] == ["instructor", "learner"]
    assert user_admin.assign_role(admin, learner, "instructor")["roles"] == ["instructor", "learner"]  # idempotent
    assert user_admin.remove_role(admin, learner, "instructor")["roles"] == ["learner"]
    assert [r["action"] for r in database.fetch_all("select action from audit_log order by id")] == \
        ["assign_role", "assign_role", "remove_role"]

    with pytest.raises(HTTPException) as err:
        user_admin.remove_role(admin, admin, "admin")
    assert err.value.status_code == 409
    for missing in (_id(), "not-a-uuid"):
        with pytest.raises(HTTPException) as err:
            user_admin.assign_role(admin, missing, "mentor")
        assert err.value.status_code == 404
