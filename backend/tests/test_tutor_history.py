from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine

from app.core import db as db_module
from app.schemas.agents import TutorOutput
from app.services import tutor_service
from app.services.pure import chunk_pages, chunk_text, excerpt


def _id() -> str:
    return str(uuid4())


@pytest.fixture
def database(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    # Server-side defaults stand in for gen_random_uuid()/now(); the app reflects these tables.
    uid = "(lower(hex(randomblob(16))))"
    with engine.begin() as c:
        c.exec_driver_sql("create table courses (id text primary key, title text)")
        c.exec_driver_sql("create table learning_materials (id text primary key, title text, course_id text)")
        c.exec_driver_sql("create table material_chunks (id text primary key, material_id text, page_number integer, content text)")
        c.exec_driver_sql(f"create table tutor_conversations (id text primary key default {uid}, learner_id text, "
                          "course_id text, created_at text default '2026-12-01T10:00:00')")
        c.exec_driver_sql(f"create table tutor_messages (id text primary key default {uid}, conversation_id text, "
                          "role text, content text, source_chunk_ids JSON default '[]', practice_exercise text, "
                          "follow_ups JSON default '[]', feedback_helpful boolean, feedback_comment text, "
                          "feedback_at text, evidence JSON, created_at text default '2026-12-01T10:00:00')")
    database = db_module.Database(engine)
    monkeypatch.setattr(tutor_service, "get_db", lambda: database)
    return database


def _seed(database):
    course, material, chunk = _id(), _id(), _id()
    database.table("courses").insert({"id": course, "title": "Python for Beginners"}).execute()
    database.table("learning_materials").insert({"id": material, "title": "Python handbook", "course_id": course}).execute()
    database.table("material_chunks").insert({"id": chunk, "material_id": material, "page_number": 4,
                                              "content": "A variable names a value. " * 30}).execute()
    return course, material, chunk


def test_chunk_pages_matches_chunk_text_and_attributes_pages():
    pages = ["Intro  text " * 60, "", "Second page words " * 80, "Third page end."]
    chunked = chunk_pages(pages)
    assert [c for c, _ in chunked] == chunk_text("\n".join(pages))
    assert chunked[0][1] == 1
    assert chunked[-1][1] in (3, 4)
    assert all(page != 2 for _, page in chunked)  # empty page never cited
    assert [p for _, p in chunked] == sorted(p for _, p in chunked)


def test_excerpt_cuts_at_a_word_boundary():
    assert excerpt("short text") == "short text"
    long = excerpt("word " * 200, limit=50)
    assert long.endswith("…") and len(long) <= 51 and "wor…" not in long


def test_resolve_sources_describes_citations_in_order_and_skips_unknown(database):
    course, material, chunk = _seed(database)
    sources = tutor_service.resolve_sources([chunk, _id(), "not-a-uuid", chunk])
    assert len(sources) == 1
    assert sources[0]["material_title"] == "Python handbook"
    assert sources[0]["course_title"] == "Python for Beginners"
    assert sources[0]["page_number"] == 4
    assert sources[0]["excerpt"].endswith("…")


def test_history_round_trip_lists_reads_and_deletes_only_own_conversations(database):
    course, _, chunk = _seed(database)
    learner, other = _id(), _id()
    out = TutorOutput(answer="A variable stores a value.", grounded=True, source_chunk_ids=[chunk],
                      practice_exercise="Make a variable.")
    conv = tutor_service.save_turn(learner, None, course, "What is a variable?", out)
    # save_turn relies on the database for created_at; set it so ordering is deterministic here.
    database.execute("update tutor_messages set created_at = case role when 'user' then '2026-12-01T10:00:01' else '2026-12-01T10:00:02' end")
    tutor_service.save_turn(other, None, None, "Someone else's question", out)

    listed = tutor_service.list_conversations(learner)
    assert [c["id"] for c in listed] == [conv]
    assert listed[0]["title"] == "What is a variable?"
    assert listed[0]["course_title"] == "Python for Beginners"

    detail = tutor_service.get_conversation(learner, conv)
    assert [m["role"] for m in detail["messages"]] == ["user", "assistant"]
    reply = detail["messages"][1]
    assert reply["grounded"] is True and reply["practice_exercise"] == "Make a variable."
    assert reply["sources"][0]["page_number"] == 4
    assert detail["messages"][0]["grounded"] is False

    for bad in (_id(), "not-a-uuid"):
        with pytest.raises(HTTPException) as err:
            tutor_service.get_conversation(learner, bad)
        assert err.value.status_code == 404
    with pytest.raises(HTTPException):
        tutor_service.get_conversation(other, conv)  # another learner cannot read it
    with pytest.raises(HTTPException):
        tutor_service.delete_conversation(other, conv)

    tutor_service.delete_conversation(learner, conv)
    assert tutor_service.list_conversations(learner) == []


def test_long_titles_are_shortened(database):
    learner = _id()
    out = TutorOutput(answer="ok", grounded=False, source_chunk_ids=[])
    tutor_service.save_turn(learner, None, None, "why " * 60, out)
    [conv] = tutor_service.list_conversations(learner)
    assert len(conv["title"]) <= 80 and conv["title"].endswith("…")


def test_follow_ups_are_saved_and_answers_can_be_rated_only_by_their_learner(database):
    learner, other = _id(), _id()
    out = TutorOutput(answer="It names a value.", grounded=False, source_chunk_ids=[],
                      follow_ups=["How do I name a variable?", "What is a constant?"])
    conv = tutor_service.save_turn(learner, None, None, "What is a variable?", out)
    assert out.message_id
    question, answer = tutor_service.get_conversation(learner, conv)["messages"]
    assert question["follow_ups"] == [] and answer["follow_ups"] == ["How do I name a variable?", "What is a constant?"]
    assert answer["id"] == out.message_id and answer["helpful"] is None

    assert tutor_service.set_feedback(learner, out.message_id, False, "  Too   vague ") == {"helpful": False, "comment": "Too vague"}
    answer = tutor_service.get_conversation(learner, conv)["messages"][1]
    assert answer["helpful"] is False and answer["feedback_comment"] == "Too vague"
    assert tutor_service.set_feedback(learner, out.message_id, None, "ignored") == {"helpful": None, "comment": None}
    assert tutor_service.get_conversation(learner, conv)["messages"][1]["helpful"] is None

    # Someone else's answer, the learner's own question, and nonsense ids all look missing.
    for who, message_id in [(other, out.message_id), (learner, question["id"]), (learner, "not-a-uuid"), (learner, _id())]:
        with pytest.raises(HTTPException) as e:
            tutor_service.set_feedback(who, message_id, True, None)
        assert e.value.status_code == 404


def test_evidence_trail_is_saved_with_the_answer_and_returned_in_history(database):
    learner = _id()
    evidence = {"verdict": "below_threshold", "threshold": 0.45, "retrieved": [
        {"rank": 1, "similarity": 0.31, "material_title": "Python handbook", "page_number": 4,
         "excerpt": "A variable names a value.", "above_threshold": False, "cited": False}]}
    out = TutorOutput(answer="General guidance.", grounded=False, source_chunk_ids=[], evidence=evidence)
    conv = tutor_service.save_turn(learner, None, None, "What is blockchain?", out)
    question, answer = tutor_service.get_conversation(learner, conv)["messages"]
    assert question["evidence"] is None
    assert answer["evidence"] == evidence

    # Answers saved before the evidence trail existed have none.
    plain = TutorOutput(answer="Older answer.", grounded=False, source_chunk_ids=[])
    conv2 = tutor_service.save_turn(learner, None, None, "Older question", plain)
    assert tutor_service.get_conversation(learner, conv2)["messages"][1]["evidence"] is None
