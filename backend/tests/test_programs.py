from datetime import datetime, timezone
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine

from app.core import db as db_module
from app.services import (assessment_service, certificate_service, mentoring_service,
                          review_service)


def _id() -> str:
    return str(uuid4())


SCHEMA = [
    "create table profiles (id text primary key, full_name text not null, email text, preferred_language text default 'en')",
    "create table user_roles (user_id text references profiles(id), role text, primary key (user_id, role))",
    "create table audit_log (id integer primary key, actor_id text, action text, entity text, entity_id text, details JSON)",
    "create table learner_profiles (user_id text primary key references profiles(id), interests JSON, goals text)",
    "create table courses (id text primary key, title text, status text)",
    "create table modules (id text primary key, course_id text references courses(id), title text, position int)",
    "create table lessons (id text primary key, module_id text references modules(id), title text, content text, position int)",
    "create table lesson_progress (learner_id text, lesson_id text, primary key (learner_id, lesson_id))",
    "create table enrollments (id text primary key default (lower(hex(randomblob(16)))), learner_id text, course_id text, status text, completed_at text)",
    "create table skills (id text primary key, name text)",
    "create table learner_skills (learner_id text, skill_id text, level int, source text, updated_at text, primary key (learner_id, skill_id))",
    "create table assessments (id text primary key, course_id text, title text, type text, pass_mark real, created_at text default '2026-01-01')",
    "create table assessment_questions (id text primary key, assessment_id text references assessments(id), skill_id text references skills(id), "
    "type text, prompt text, options JSON, correct_answer JSON, points real, position int)",
    "create table assessment_attempts (id text primary key, assessment_id text references assessments(id), learner_id text, answers JSON, "
    "score real, started_at text, submitted_at text, grades JSON default '{}', needs_review boolean default 0, reviewed_by text, reviewed_at text)",
    "create table certificates (id text primary key default (lower(hex(randomblob(16)))), learner_id text, course_id text, code text unique, "
    "status text default 'pending', approved_by text, issued_at text, pdf_path text, unique (learner_id, course_id))",
    "create table mentor_profiles (user_id text primary key references profiles(id), bio text, expertise JSON, capacity int default 5, is_active boolean default 1)",
    "create table mentor_assignments (id text primary key default (lower(hex(randomblob(16)))), learner_id text, mentor_id text, status text, "
    "proposed_by text, match_score real, match_rationale text, approved_by text, started_at text, ended_at text, created_at text default '2026-01-01')",
    "create table mentor_sessions (id text primary key default (lower(hex(randomblob(16)))), assignment_id text, scheduled_at text, notes text, created_by text, created_at text default '2026-01-01')",
]


@pytest.fixture
def database(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    with engine.begin() as c:
        for statement in SCHEMA:
            c.exec_driver_sql(statement)
    database = db_module.Database(engine)
    for module in (assessment_service, certificate_service, mentoring_service, review_service):
        monkeypatch.setattr(module, "get_db", lambda: database)
    return database


def _person(db, name, roles=("learner",), email=None):
    pid = _id()
    db.table("profiles").insert({"id": pid, "full_name": name, "email": email}).execute()
    for role in roles:
        db.table("user_roles").insert({"user_id": pid, "role": role}).execute()
    return pid


# ---------- written-answer review ----------

def _placement(db, learner):
    skill, assessment, attempt = _id(), _id(), _id()
    db.table("skills").insert({"id": skill, "name": "Python"}).execute()
    db.table("assessments").insert({"id": assessment, "title": "Placement", "type": "placement", "course_id": None}).execute()
    db.table("assessment_questions").insert([
        {"id": "q1", "assessment_id": assessment, "skill_id": skill, "type": "mcq", "prompt": "2+2?",
         "options": [{"id": "a", "text": "4"}], "correct_answer": "a", "points": 1, "position": 1},
        {"id": "q2", "assessment_id": assessment, "skill_id": skill, "type": "short", "prompt": "What is a loop?",
         "options": None, "correct_answer": "Repeats code", "points": 3, "position": 2},
    ]).execute()
    db.table("assessment_attempts").insert({"id": attempt, "assessment_id": assessment, "learner_id": learner,
                                            "answers": {"q1": "a", "q2": "It runs code again"}}).execute()
    return attempt


def test_unreviewed_written_answers_are_queued_then_scored_by_staff(database):
    learner, staff = _person(database, "Amina"), _person(database, "Instructor", ("instructor",))
    attempt = _placement(database, learner)

    result = assessment_service.finalize(learner, attempt, review=None)  # AI grading unavailable
    assert result["short_answers_pending"] is True
    assert result["score"] == 25.0  # 1 of 4 points

    queue = review_service.list_attempts("pending")
    assert [a["id"] for a in queue] == [attempt] and queue[0]["learner_name"] == "Amina"
    detail = review_service.get_attempt(attempt)
    written = next(q for q in detail["questions"] if q["id"] == "q2")
    assert written["answer"] == "It runs code again" and written["reference_answer"] == "Repeats code"
    assert next(q for q in detail["questions"] if q["id"] == "q1")["reference_answer"] is None

    reviewed = review_service.submit_review(staff, attempt, {"q2": {"points": 2, "comment": "Good start"}})
    assert reviewed["score"] == 75.0 and reviewed["needs_review"] is False
    assert reviewed["questions"][1]["grade"]["source"] == "staff"
    assert review_service.list_attempts("pending") == []
    assert [a["id"] for a in review_service.list_attempts("reviewed")] == [attempt]
    level = database.fetch_one("select level from learner_skills where learner_id = :l", {"l": learner})
    assert level["level"] == 4  # 75% -> level 4


@pytest.mark.parametrize("grades, status", [
    ({"q2": {"points": 4}}, 422),      # above the question's 3 points
    ({"q1": {"points": 1}}, 422),      # objective questions are auto-graded
    ({"nope": {"points": 1}}, 422),
])
def test_review_rejects_invalid_grades(database, grades, status):
    learner = _person(database, "Amina")
    attempt = _placement(database, learner)
    assessment_service.finalize(learner, attempt, review=None)
    with pytest.raises(HTTPException) as err:
        review_service.submit_review("staff", attempt, grades)
    assert err.value.status_code == status


def test_unsubmitted_or_unknown_attempts_are_not_reviewable(database):
    learner = _person(database, "Amina")
    attempt = _placement(database, learner)  # never submitted
    for bad in (attempt, _id(), "not-a-uuid"):
        with pytest.raises(HTTPException) as err:
            review_service.get_attempt(bad)
        assert err.value.status_code == 404


# ---------- certificates ----------

def test_certificates_issue_once_verify_publicly_and_can_be_revoked(database):
    learner = _person(database, "Amina Juma")
    course = _id()
    database.table("courses").insert({"id": course, "title": "Python", "status": "published"}).execute()

    first = certificate_service.ensure_certificate(learner, course)
    again = certificate_service.ensure_certificate(learner, course)
    assert first["code"] == again["code"] and first["code"].startswith("BLECA-")
    assert len(first["code"].replace("BLECA-", "").replace("-", "")) == 16

    shown = certificate_service.verify(first["code"].lower())  # codes are case-insensitive
    assert shown == {"code": first["code"], "status": "issued", "issued_at": first["issued_at"],
                     "course_id": course, "course_title": "Python", "learner_name": "Amina Juma"}
    assert [c["code"] for c in certificate_service.my_certificates(learner)] == [first["code"]]

    assert certificate_service.set_revoked("admin", first["code"], True)["status"] == "revoked"
    assert certificate_service.verify(first["code"])["status"] == "revoked"  # still verifiable, shown revoked
    assert certificate_service.my_certificates(learner) == []
    with pytest.raises(HTTPException) as err:
        certificate_service.verify("BLECA-NOPE")
    assert err.value.status_code == 404


def test_completing_a_course_issues_a_certificate(database):
    learner = _person(database, "Amina")
    course, module, lesson, quiz = _id(), _id(), _id(), _id()
    database.table("courses").insert({"id": course, "title": "Python", "status": "published"}).execute()
    database.table("modules").insert({"id": module, "course_id": course, "title": "M", "position": 1}).execute()
    database.table("lessons").insert({"id": lesson, "module_id": module, "title": "L", "content": "x", "position": 1}).execute()
    database.table("assessments").insert({"id": quiz, "course_id": course, "title": "Quiz", "type": "quiz", "pass_mark": 50}).execute()
    database.table("enrollments").insert({"learner_id": learner, "course_id": course, "status": "active"}).execute()
    database.table("assessment_attempts").insert({"id": _id(), "assessment_id": quiz, "learner_id": learner,
                                                  "answers": {}, "score": 80, "submitted_at": "2026-12-01"}).execute()
    assert assessment_service.sync_course_completion(learner, course) is False  # lesson not done yet
    assert certificate_service.my_certificates(learner) == []
    database.table("lesson_progress").insert({"learner_id": learner, "lesson_id": lesson}).execute()
    assert assessment_service.sync_course_completion(learner, course) is True
    assert len(certificate_service.my_certificates(learner)) == 1


# ---------- mentoring ----------

def test_match_score_compares_expertise_with_interests_and_goals():
    assert mentoring_service.match_score(["Web development"], "get a data job", ["web", "data", "design"]) == 66.7
    assert mentoring_service.match_score(["art"], None, []) == 0.0


def test_mentoring_flow(database):
    admin = _person(database, "Admin", ("admin",))
    learner = _person(database, "Amina", ("learner",), "amina@example.org")
    web = _person(database, "Web Mentor", ("mentor",), "web@example.org")
    full = _person(database, "Busy Mentor", ("mentor",))
    database.table("learner_profiles").insert({"user_id": learner, "interests": ["web development"], "goals": "build websites"}).execute()
    mentoring_service.save_mentor_profile(web, {"bio": "I build sites", "expertise": ["web", "javascript", " web "], "capacity": 2, "is_active": True})
    mentoring_service.save_mentor_profile(full, {"bio": "", "expertise": ["web"], "capacity": 0, "is_active": True})
    assert mentoring_service.get_mentor_profile(web)["expertise"] == ["web", "javascript"]

    suggestions = mentoring_service.mentor_suggestions(learner)
    assert [s["mentor_id"] for s in suggestions] == [web]  # the full mentor is left out
    with pytest.raises(HTTPException) as err:
        mentoring_service.assign(admin, learner, full)
    assert err.value.status_code == 409

    assignment = mentoring_service.assign(admin, learner, web)
    with pytest.raises(HTTPException) as err:
        mentoring_service.assign(admin, learner, web)  # one mentor at a time
    assert err.value.status_code == 409

    when = datetime(2026, 12, 10, 14, 0, tzinfo=timezone.utc)
    mentoring_service.add_session(web, assignment["id"], when, "  Portfolio review ")
    with pytest.raises(HTTPException):
        mentoring_service.add_session(full, assignment["id"], when, "")  # not their mentee

    [mentee] = mentoring_service.my_mentees(web)
    assert mentee["full_name"] == "Amina" and mentee["email"] == "amina@example.org"
    assert mentee["sessions"][0]["notes"] == "Portfolio review"
    mine = mentoring_service.my_mentor(learner)
    assert mine["full_name"] == "Web Mentor" and mine["expertise"] == ["web", "javascript"]
    assert [a["learner_name"] for a in mentoring_service.list_active()] == ["Amina"]

    with pytest.raises(HTTPException) as err:
        mentoring_service.end(full, {"mentor"}, assignment["id"])
    assert err.value.status_code == 403
    mentoring_service.end(web, {"mentor"}, assignment["id"])
    assert mentoring_service.my_mentor(learner) is None
    assert mentoring_service.my_mentees(web) == []
