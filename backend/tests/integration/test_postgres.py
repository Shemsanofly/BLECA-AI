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
    [profile] = pg["db"].table("mentor_profiles").select("*").eq("user_id", uid).execute().data
    assert (profile["expertise"], profile["capacity"], profile["is_active"]) == ([], 5, True)
    assert user_admin.remove_role(admin, uid, "mentor")["roles"] == ["learner"]


def test_backfill_gives_existing_mentors_a_profile_and_keeps_saved_ones(pg):
    from app import migrate
    from app.services import mentoring_service as ms
    db = pg["db"]
    bare, saved = _person(db, "Bare", ("mentor",)), _person(db, "Saved", ("mentor",))
    ms.save_mentor_profile(saved, {"bio": "Data", "expertise": ["data"], "capacity": 1, "is_active": False})
    [backfill] = [m for m in migrate.discover() if m.version == "015_mentor_profiles_backfill"]
    for _ in range(2):  # safe to re-run
        db.execute(backfill.sql())
    assert ms.get_mentor_profile(bare)["capacity"] == 5
    kept = ms.get_mentor_profile(saved)
    assert (kept["bio"], kept["expertise"], kept["capacity"], kept["is_active"]) == ("Data", ["data"], 1, False)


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

    # The evidence trail is built from the real retrieval rows and stored as jsonb.
    from app.services.pure import build_evidence
    described = {s["chunk_id"]: s for s in tutor_service.resolve_sources([r["id"] for r in rows])}
    evidence = build_evidence(rows, 0.45, [chunk], described, grounded=True)
    assert evidence["verdict"] == "grounded" and evidence["retrieved"][0]["similarity"] == 1.0

    out = TutorOutput(answer="It names a value.", grounded=True, source_chunk_ids=[chunk], practice_exercise="Try it.",
                      evidence=evidence)
    conv = tutor_service.save_turn(learner, None, course, "What is a variable?", out)
    [summary] = tutor_service.list_conversations(learner)
    assert summary["id"] == conv and summary["course_title"] == "Python"
    reply = tutor_service.get_conversation(learner, conv)["messages"][1]
    assert reply["grounded"] and reply["sources"][0]["page_number"] == 3 and reply["practice_exercise"] == "Try it."
    assert reply["evidence"]["retrieved"][0] == {
        "rank": 1, "similarity": 1.0, "material_title": "Handbook", "page_number": 3,
        "excerpt": "A variable names a value.", "above_threshold": True, "cited": True}
    tutor_service.delete_conversation(learner, conv)
    assert tutor_service.list_conversations(learner) == []


def test_cosine_similarity_matches_the_definition(pg):
    import math
    import psycopg
    from app import migrate
    cases = [([1, 0, 0], [1, 0, 0], 1.0), ([1, 0], [0, 1], 0.0), ([1, 2, 3], [-1, -2, -3], -1.0),
             ([0, 0], [1, 1], 0.0), ([1, 2, 3], [1, 2], 1.0),  # only shared positions count
             ([0.3, -1.2, 2.5, 0.0], [1.1, 0.4, -0.7, 2.0], None)]
    with psycopg.connect(migrate.psycopg_url(pg["url"])) as conn:
        for a, b, expected in cases:
            got = conn.execute("select cosine_similarity(%s::float8[], %s::float8[])", (a, b)).fetchone()[0]
            if expected is None:
                dot = sum(x * y for x, y in zip(a, b))
                expected = dot / math.sqrt(sum(x * x for x in a) * sum(y * y for y in b))
            assert got == pytest.approx(expected, abs=1e-12), (a, b)
        assert conn.execute("select cosine_similarity(null, array[1]::float8[])").fetchone()[0] is None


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


def test_publishing_needs_a_saved_course_quiz(pg):
    from fastapi import HTTPException
    from app.services import course_management as cm
    db = pg["db"]
    admin = _person(db, "Admin", ("admin",))
    course = _course(db, status="draft", title="Data Basics")
    module = cm.add_module(admin, {"admin"}, course, "Spreadsheets")["id"]
    cm.add_lesson(admin, {"admin"}, course, module, "Cells", "A cell holds one value.")
    with pytest.raises(HTTPException) as refused:
        cm.publish_course(admin, course)
    assert refused.value.status_code == 409 and "assessment" in refused.value.detail
    cm.save_course_quiz(admin, {"admin"}, course, {"title": "Check", "pass_mark": 50, "questions": [
        {"type": "mcq", "prompt": "What does a cell hold?", "options": [{"id": "a", "text": "One value"}, {"id": "b", "text": "A row"}],
         "correct_answer": "a", "points": 1}]})
    assert cm.publish_course(admin, course)["status"] == "published"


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


def test_tutor_follow_ups_feedback_and_staff_review(pg):
    from app.schemas.agents import TutorOutput
    from app.services import privacy_service, tutor_review, tutor_service
    db = pg["db"]
    admin = _person(db, "Admin", ("admin",))
    teacher, stranger = _person(db, "Teacher", ("instructor",)), _person(db, "Stranger", ("instructor",))
    learner = _person(db, "Neema")
    course = _course(db, title="Tutor review course")
    db.table("course_instructors").insert({"course_id": course, "instructor_id": teacher}).execute()

    def ask(question, course_id, grounded):
        out = TutorOutput(answer=f"Answer to {question}", grounded=grounded, source_chunk_ids=[],
                          follow_ups=["What next?", "Show an example"])
        tutor_service.save_turn(learner, None, course_id, question, out)
        return out.message_id

    vague = ask("What is a loop?", course, False)
    fine = ask("What is a list?", course, False)
    across = ask("What is a dict?", None, False)   # asked across all courses: admins only
    tutor_service.set_feedback(learner, vague, False, "Too vague")
    tutor_service.set_feedback(learner, fine, True, None)
    tutor_service.set_feedback(learner, across, False, None)

    conv = tutor_service.list_conversations(learner)[-1]["id"]
    answer = tutor_service.get_conversation(learner, conv)["messages"][1]
    assert answer["follow_ups"] == ["What next?", "Show an example"] and answer["helpful"] is False

    unhelpful = tutor_review.review(teacher, {"instructor"}, "unhelpful")
    assert [(i["question"], i["comment"], i["course_title"]) for i in unhelpful["items"]] == [
        ("What is a loop?", "Too vague", "Tutor review course")]
    assert unhelpful["summary"] == {"days": 30, "answers": 2, "ungrounded": 2, "rated": 2, "helpful": 1, "unhelpful": 1}
    assert [i["id"] for i in tutor_review.review(teacher, {"instructor"}, "helpful")["items"]] == [fine]
    assert {i["id"] for i in tutor_review.review(admin, {"admin"}, "unhelpful")["items"]} >= {vague, across}
    assert tutor_review.review(stranger, {"instructor"}, "ungrounded")["items"] == []

    exported = privacy_service.export(learner)["tutor_conversations"]
    rated = [m for c in exported for m in c["messages"] if m["feedback_helpful"] is False]
    assert {m["feedback_comment"] for m in rated} == {"Too vague", None}


def test_course_analytics_count_progress_and_quiz_results_for_course_staff_only(pg):
    from fastapi import HTTPException
    from app.services import assessment_service, course_analytics, course_management as cm, course_service
    db = pg["db"]
    admin = _person(db, "Admin", ("admin",))
    amina, baraka = _person(db, "Amina"), _person(db, "Baraka")
    course = _course(db, status="draft", title="Data Basics")
    module = cm.add_module(admin, {"admin"}, course, "Spreadsheets")["id"]
    first = cm.add_lesson(admin, {"admin"}, course, module, "Cells", "A cell holds one value.")["id"]
    cm.add_lesson(admin, {"admin"}, course, module, "Formulas", "Formulas start with =.")
    cm.save_course_quiz(admin, {"admin"}, course, {"title": "Check", "pass_mark": 50, "questions": [
        {"type": "mcq", "prompt": "What does a cell hold?", "options": [{"id": "a", "text": "One value"}, {"id": "b", "text": "A row"}],
         "correct_answer": "a", "points": 1}]})
    cm.publish_course(admin, course)
    for learner in (amina, baraka):
        db.table("enrollments").insert({"learner_id": learner, "course_id": course}).execute()
    course_service.complete_lesson(amina, course, first)
    attempt = assessment_service.start_course_quiz(amina, course)
    assessment_service.store_answers(amina, attempt["attempt_id"], {attempt["questions"][0]["id"]: "b"})
    assessment_service.finalize(amina, attempt["attempt_id"], None)

    stats = course_analytics.get_course_analytics(admin, {"admin"}, course)
    assert (stats["enrolled"], stats["started"], stats["completed"]) == (2, 1, 0)
    assert [(row["title"], row["completed"]) for row in stats["lessons"]] == [("Cells", 1), ("Formulas", 0)]
    assert sum(week["enrolled"] for week in stats["weekly"]) == 2
    quiz = stats["quiz"]
    assert (quiz["learners_attempted"], quiz["learners_passed"], quiz["average_best_score"]) == (1, 0, 0.0)
    assert quiz["questions"][0]["answered"] == 1 and quiz["questions"][0]["percent_correct"] == 0.0

    outsider = _person(db, "Other instructor", ("instructor",))
    with pytest.raises(HTTPException) as refused:
        course_analytics.get_course_analytics(outsider, {"instructor"}, course)
    assert refused.value.status_code == 403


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


# ---------- privacy: export and account deletion ----------

def test_every_reference_to_a_profile_is_handled_by_account_deletion(pg):
    """A new table pointing at profiles must be added to privacy_service, or deletion would fail."""
    from app.services import privacy_service
    rows = pg["db"].fetch_all("""
        select tc.table_name, kcu.column_name, rc.delete_rule
        from information_schema.table_constraints tc
        join information_schema.key_column_usage kcu on tc.constraint_name = kcu.constraint_name
        join information_schema.constraint_column_usage ccu on tc.constraint_name = ccu.constraint_name
        join information_schema.referential_constraints rc on tc.constraint_name = rc.constraint_name
        where tc.constraint_type = 'FOREIGN KEY' and ccu.table_name in ('profiles', 'mentor_profiles')""")
    handled = set(privacy_service.DELETE_ROWS) | set(privacy_service.CLEAR_COLUMNS)
    unhandled = [(r["table_name"], r["column_name"]) for r in rows
                 if r["delete_rule"] != "CASCADE" and (r["table_name"], r["column_name"]) not in handled]
    assert unhandled == []


def _full_learner(db):
    """A learner with data in every kind of table, a mentor, and an instructor who acted on their work."""
    from app.schemas.agents import TutorOutput
    from app.services import (assessment_service, certificate_service, mentoring_service as ms,
                              notification_service, review_service, tutor_service)
    admin = _person(db, "Admin", ("admin",))
    learner = _person(db, "Amina Juma", ("learner",), "amina@example.org")
    mentor = _person(db, "Neema", ("mentor",), "neema@example.org")
    instructor = _person(db, "Teacher", ("instructor",))
    course = _course(db)
    db.table("courses").update({"created_by": instructor}).eq("id", course).execute()
    db.table("learner_profiles").insert({"user_id": learner, "interests": ["web"], "goals": "Get a job"}).execute()
    db.table("enrollments").insert({"learner_id": learner, "course_id": course}).execute()
    tutor_service.save_turn(learner, None, course, "What is HTML?",
                            TutorOutput(answer="Markup.", grounded=False, source_chunk_ids=[]))
    db.table("ai_agent_runs").insert({"agent": "tutor", "user_id": learner, "input": {"q": "What is HTML?"},
                                      "status": "success"}).execute()
    ms.save_mentor_profile(mentor, {"bio": "", "expertise": ["web"], "capacity": 3, "is_active": True})
    assignment = ms.assign(admin, learner, mentor)
    ms.add_session(mentor, assignment["id"], datetime(2026, 12, 20, tzinfo=timezone.utc), "Kick-off")
    certificate_service.ensure_certificate(learner, course)
    # A course quiz owned by this test's course, with a written question.
    assessment = db.table("assessments").insert({"title": "Placement", "type": "quiz", "course_id": course,
                                                 "pass_mark": 50, "created_by": instructor}).execute().data[0]["id"]
    db.table("assessment_questions").insert({"assessment_id": assessment, "type": "short", "prompt": "Why?",
                                             "options": None, "correct_answer": "SECRET-ANSWER", "points": 2, "position": 1}).execute()
    attempt = assessment_service.start_course_quiz(learner, course)["attempt_id"]
    qid = db.table("assessment_questions").select("id").eq("assessment_id", assessment).execute().data[0]["id"]
    assessment_service.store_answers(learner, attempt, {qid: "Because"})
    assessment_service.finalize(learner, attempt, None)
    review_service.submit_review(instructor, attempt, {qid: {"points": 1, "comment": "OK"}})
    notification_service.notify(learner, "mentor_assigned", {"mentor_name": "Neema"})
    return {"admin": admin, "learner": learner, "mentor": mentor, "instructor": instructor,
            "course": course, "attempt": attempt, "assignment": assignment["id"]}


def test_export_contains_the_persons_data_but_not_correct_answers(pg):
    import json
    from app.services import privacy_service
    p = _full_learner(pg["db"])
    data = privacy_service.export(p["learner"])
    assert data["profile"]["email"] == "amina@example.org" and data["roles"] == ["learner"]
    assert data["learner_profile"]["goals"] == "Get a job"
    assert len(data["enrollments"]) == 1 and data["assessment_attempts"][0]["assessment_title"] == "Placement"
    assert data["tutor_conversations"][0]["messages"][0]["content"] == "What is HTML?"
    assert data["mentoring"][0]["with"] == "Neema" and data["mentoring"][0]["sessions"][0]["notes"] == "Kick-off"
    assert len(data["certificates"]) == 1 and len(data["notifications"]) >= 2 and len(data["ai_requests"]) == 1
    text_ = json.dumps(data, default=str)
    assert "SECRET-ANSWER" not in text_ and "neema@example.org" not in text_   # no answers, no one else's email


def test_deleting_an_account_removes_personal_data_and_keeps_shared_records(pg):
    from app.services import privacy_service
    db = pg["db"]
    p = _full_learner(db)
    removed_sign_ins = []

    def failing(uid):
        raise RuntimeError("Supabase is down")
    with pytest.raises(RuntimeError):
        privacy_service.delete_account(p["learner"], {"learner"}, delete_sign_in=failing)
    assert db.table("profiles").select("id").eq("id", p["learner"]).execute().data  # rolled back: nothing deleted

    privacy_service.delete_account(p["learner"], {"learner"}, delete_sign_in=removed_sign_ins.append)
    assert removed_sign_ins == [p["learner"]]
    for table, column in [("profiles", "id"), ("enrollments", "learner_id"), ("assessment_attempts", "learner_id"),
                          ("tutor_conversations", "learner_id"), ("certificates", "learner_id"),
                          ("mentor_assignments", "learner_id"), ("notifications", "user_id"),
                          ("ai_agent_runs", "user_id"), ("learner_profiles", "user_id")]:
        assert db.table(table).select(column).eq(column, p["learner"]).execute().data == [], table
    assert db.table("mentor_sessions").select("id").eq("assignment_id", p["assignment"]).execute().data == []
    assert db.table("profiles").select("id").eq("id", p["mentor"]).execute().data  # other people untouched
    log = db.fetch_one("select actor_id from audit_log where action = 'delete_account' and entity_id = :id", {"id": p["learner"]})
    assert log == {"actor_id": None}

    # An instructor's work stays when their account goes; it just no longer points to them.
    privacy_service.delete_account(p["instructor"], {"instructor"}, delete_sign_in=removed_sign_ins.append)
    assert db.table("courses").select("created_by").eq("id", p["course"]).execute().data == [{"created_by": None}]

    # Deleting a mentor removes the mentorships they gave.
    other = _full_learner(db)
    privacy_service.delete_account(other["mentor"], {"mentor"}, delete_sign_in=removed_sign_ins.append)
    assert db.table("mentor_assignments").select("id").eq("id", other["assignment"]).execute().data == []


def test_the_last_admin_cannot_delete_their_account(pg):
    from app.services import privacy_service
    db = pg["db"]
    admins = [r["user_id"] for r in db.table("user_roles").select("user_id").eq("role", "admin").execute().data]
    for a in admins[1:]:
        db.table("user_roles").delete().eq("user_id", a).eq("role", "admin").execute()
    with pytest.raises(HTTPException) as err:
        privacy_service.delete_account(admins[0], {"admin"}, delete_sign_in=lambda uid: None)
    assert err.value.status_code == 409
