"""Integration tests against a real PostgreSQL with every migration applied.

Set TEST_DATABASE_URL to a PostgreSQL URL whose user may create databases, e.g.
postgresql+psycopg://postgres:postgres@localhost:5432/postgres
Each run creates a throwaway database, migrates it, and drops it afterwards.
"""
import os
import uuid
from datetime import datetime, timezone

import pytest
from fastapi import HTTPException

URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL is not set")


def _id() -> str:
    return str(uuid.uuid4())


@pytest.fixture(scope="module")
def pg():
    import psycopg
    from app import migrate
    from app.core import db as db_module

    name = f"bleca_it_{uuid.uuid4().hex[:10]}"
    admin_url = migrate.psycopg_url(URL)
    with psycopg.connect(admin_url, autocommit=True) as conn:
        conn.execute(f'create database "{name}"')
    base = URL.rsplit("/", 1)[0]
    test_url = f"{base}/{name}"
    try:
        applied = migrate.migrate(test_url, log=lambda *_: None)
        settings = type("Settings", (), {"database_url": test_url})()
        original = db_module.get_settings
        db_module.get_settings = lambda: settings
        db_module.get_db.cache_clear()
        yield {"url": test_url, "applied": applied, "db": db_module.get_db()}
    finally:
        db_module.reset_db()
        db_module.get_settings = original
        with psycopg.connect(admin_url, autocommit=True) as conn:
            conn.execute(f'drop database if exists "{name}" with (force)')


def _person(db, name, roles=("learner",), email=None):
    pid = _id()
    db.table("profiles").insert({"id": pid, "full_name": name, "email": email}).execute()
    for role in roles:
        db.table("user_roles").insert({"user_id": pid, "role": role}).execute()
    return pid


def _course(db, status="published", title="Python"):
    cid = _id()
    db.table("courses").insert({"id": cid, "title": title, "status": status, "level": "beginner"}).execute()
    return cid


# ---------- migrations ----------

def test_all_migrations_apply_and_rerun_is_a_no_op(pg):
    from app import migrate
    expected = [m.version for m in migrate.discover()]
    assert pg["applied"] == expected and "003_demo_seed" not in expected
    assert migrate.migrate(pg["url"], log=lambda *_: None) == []


def test_untracked_database_is_adopted_without_rerunning(pg):
    import psycopg
    from app import migrate
    conn_url = migrate.psycopg_url(pg["url"])
    with psycopg.connect(conn_url, autocommit=True) as conn:
        conn.execute("drop table schema_migrations")
    assert migrate.migrate(pg["url"], log=lambda *_: None) == []  # everything recognised, nothing re-run
    with psycopg.connect(conn_url) as conn:
        adopted = conn.execute("select count(*) from schema_migrations where adopted").fetchone()[0]
    assert adopted == len(migrate.discover())


# ---------- sign-in, roles and search ----------

def test_sign_in_stores_email_and_admin_search_escapes_wildcards(pg):
    from app.core import security
    from app.services import user_admin
    uid = _id()
    security._roles_cache.clear()
    claims = {"sub": uid, "email": "Ama_1@Example.org", "user_metadata": {"full_name": "Ama Mensah"}}
    assert security._load_roles(uid, claims) == frozenset({"learner"})
    assert [u["id"] for u in user_admin.search_users("ama_1@example")] == [uid]
    assert user_admin.search_users("ama%") == []           # % is literal
    assert [u["id"] for u in user_admin.search_users(uid)] == [uid]

    admin = _person(pg["db"], "Admin", ("admin",))
    assert user_admin.assign_role(admin, uid, "mentor")["roles"] == ["mentor", "learner"]
    assert user_admin.remove_role(admin, uid, "mentor")["roles"] == ["learner"]


# ---------- tutor citations (uuid[] columns) ----------

def test_tutor_citations_round_trip_through_uuid_arrays(pg):
    from app.schemas.agents import TutorOutput
    from app.services import tutor_service
    db = pg["db"]
    learner, course = _person(db, "Amina"), _course(db)
    material, chunk = _id(), _id()
    db.table("learning_materials").insert({"id": material, "course_id": course, "title": "Handbook",
                                           "storage_path": "x.pdf", "is_approved": True}).execute()
    db.table("material_chunks").insert({"id": chunk, "material_id": material, "chunk_index": 0,
                                        "content": "A variable names a value.", "page_number": 3,
                                        "embedding": [1.0, 0.0, 0.0]}).execute()

    rows = db.rpc("match_material_chunks", {"query_embedding": [1.0, 0.0, 0.0], "match_count": 5,
                                            "p_course_ids": [course]}).execute().data
    assert [r["id"] for r in rows] == [chunk]
    assert db.rpc("match_material_chunks", {"query_embedding": [1.0, 0.0, 0.0], "match_count": 5,
                                            "p_course_ids": [_course(db)]}).execute().data == []

    out = TutorOutput(answer="It names a value.", grounded=True, source_chunk_ids=[chunk], practice_exercise="Try it.")
    conv = tutor_service.save_turn(learner, None, course, "What is a variable?", out)
    [summary] = tutor_service.list_conversations(learner)
    assert summary["id"] == conv and summary["course_title"] == "Python"
    reply = tutor_service.get_conversation(learner, conv)["messages"][1]
    assert reply["grounded"] and reply["sources"][0]["page_number"] == 3 and reply["practice_exercise"] == "Try it."
    tutor_service.delete_conversation(learner, conv)
    assert tutor_service.list_conversations(learner) == []


# ---------- course editing (unique positions, cascades) ----------

def test_reorder_respects_unique_positions_and_delete_cascades(pg):
    from app.services import course_management as cm
    db = pg["db"]
    course = _course(db, status="draft")
    modules = [cm.add_module("u", {"admin"}, course, f"M{i}")["id"] for i in range(3)]
    lesson = cm.add_lesson("u", {"admin"}, course, modules[0], "L1", "Text")["id"]
    cm.reorder_modules("u", {"admin"}, course, list(reversed(modules)))
    order = [m["id"] for m in cm.get_course("u", {"admin"}, course)["modules"]]
    assert order == list(reversed(modules))
    cm.delete_module("u", {"admin"}, course, modules[0])
    assert db.table("lessons").select("id").eq("id", lesson).execute().data == []


# ---------- quizzes, completion and certificates ----------

def test_quiz_pass_and_lessons_complete_the_course_and_issue_a_certificate(pg):
    from app.services import assessment_service, certificate_service, course_management as cm, course_service
    db = pg["db"]
    learner, admin = _person(db, "Amina Juma"), _person(db, "Admin", ("admin",))
    course = _course(db, status="draft", title="Web Basics")
    module = cm.add_module(admin, {"admin"}, course, "Intro")["id"]
    lesson = cm.add_lesson(admin, {"admin"}, course, module, "Tags", "HTML uses tags.")["id"]
    cm.save_course_quiz(admin, {"admin"}, course, {"title": "Quiz", "pass_mark": 50, "questions": [
        {"type": "mcq", "prompt": "Tag for a paragraph?", "options": [{"id": "a", "text": "<p>"}, {"id": "b", "text": "<q>"}],
         "correct_answer": "a", "points": 1}]})
    cm.publish_course(admin, course)
    db.table("enrollments").insert({"learner_id": learner, "course_id": course}).execute()

    attempt = assessment_service.start_course_quiz(learner, course)
    assert "correct_answer" not in attempt["questions"][0]
    assessment_service.store_answers(learner, attempt["attempt_id"], {attempt["questions"][0]["id"]: "a"})
    result = assessment_service.finalize(learner, attempt["attempt_id"], None)
    assert result["passed"] is True and result["course_completed"] is False
    assert course_service.complete_lesson(learner, course, lesson)["course_completed"] is True
    [cert] = certificate_service.my_certificates(learner)
    assert certificate_service.verify(cert["code"])["learner_name"] == "Amina Juma"


# ---------- written-answer review (jsonb grades) ----------

def test_written_answers_wait_for_review_then_staff_grades_update_the_score(pg):
    from app.services import assessment_service, review_service
    db = pg["db"]
    learner, staff = _person(db, "Amina"), _person(db, "Teacher", ("instructor",))
    assessment = db.table("assessments").insert({"title": "Placement", "type": "placement"}).execute().data[0]["id"]
    db.table("assessment_questions").insert([
        {"assessment_id": assessment, "type": "mcq", "prompt": "1+1?", "options": [{"id": "a", "text": "2"}],
         "correct_answer": "a", "points": 1, "position": 1},
        {"assessment_id": assessment, "type": "short", "prompt": "What is a loop?", "options": None,
         "correct_answer": "Repeats code", "points": 3, "position": 2},
    ]).execute()
    attempt = assessment_service.start_placement(learner)["attempt_id"]
    q = {row["type"]: row["id"] for row in db.table("assessment_questions").select("id,type").eq("assessment_id", assessment).execute().data}
    assessment_service.store_answers(learner, attempt, {q["mcq"]: "a", q["short"]: "It repeats"})
    assert assessment_service.finalize(learner, attempt, None)["short_answers_pending"] is True

    assert attempt in [a["id"] for a in review_service.list_attempts("pending")]
    done = review_service.submit_review(staff, attempt, {q["short"]: {"points": 3, "comment": "Right"}})
    assert done["score"] == 100.0 and done["needs_review"] is False

    from app.services import notification_service, results_service
    [result] = results_service.my_results(learner)
    assert result["score"] == 100.0 and result["written"][0]["comment"] == "Right"
    notes = notification_service.list_for(learner)
    assert notes["unread"] == 1 and notes["items"][0]["params"] == {"assessment_title": "Placement", "score": 100}
    notification_service.mark_read(learner, None)
    assert notification_service.list_for(learner)["unread"] == 0
    with pytest.raises(HTTPException):
        review_service.submit_review(staff, attempt, {q["short"]: {"points": 4}})


# ---------- mentoring (enums, one active mentor per learner) ----------

def test_mentoring_assignment_sessions_and_single_active_mentor(pg):
    from app.services import mentoring_service as ms
    db = pg["db"]
    admin = _person(db, "Admin", ("admin",))
    learner = _person(db, "Amina", ("learner",), "amina@example.org")
    mentor = _person(db, "Neema", ("mentor",), "neema@example.org")
    db.table("learner_profiles").insert({"user_id": learner, "interests": ["web"], "goals": "Build websites"}).execute()
    ms.save_mentor_profile(mentor, {"bio": "Web dev", "expertise": ["web", "css"], "capacity": 2, "is_active": True})

    [suggestion] = [s for s in ms.mentor_suggestions(learner) if s["mentor_id"] == mentor]
    assert suggestion["match_score"] == 50.0
    assignment = ms.assign(admin, learner, mentor)
    with pytest.raises(HTTPException):
        ms.assign(admin, learner, mentor)
    ms.add_session(mentor, assignment["id"], datetime(2026, 12, 20, 15, tzinfo=timezone.utc), "Portfolio")
    assert ms.my_mentor(learner)["sessions"][0]["notes"] == "Portfolio"
    ms.end(mentor, {"mentor"}, assignment["id"])
    assert ms.my_mentor(learner) is None
