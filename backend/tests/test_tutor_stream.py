"""Streaming tutor answers: the answer/metadata splitter and the /ai/tutor/stream endpoint."""
import asyncio
import json

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.agents import base, tutor
from app.agents.tutor import TutorAgent, TutorContext
from app.agents.tutor_stream import META_MARKER, AnswerSplitter, parse_meta
from app.core.security import CurrentUser, get_current_user
from app.main import app
from app.services import tutor_service
from app.services.pure import clean_follow_ups

ANSWER = "A **variable** names a value.\n\n```python\nage = 21\n```"
META = {"grounded": True, "cited_numbers": [2, 1, 2], "practice_exercise": "Make a variable `city`.",
        "follow_ups": ["How do I change a variable?", "  what is a VARIABLE? ", "", 7, "What is a constant?", "What is a type?"]}
FULL = f"{ANSWER}\n{META_MARKER}\n{json.dumps(META)}"


# ---- splitter ----------------------------------------------------------------

def _run(chunks):
    s = AnswerSplitter()
    shown = "".join(s.feed(c) for c in chunks) + s.finish()
    return s, shown


@pytest.mark.parametrize("cut", range(1, len(FULL)))
def test_marker_never_leaks_wherever_the_stream_is_cut(cut):
    s, shown = _run([FULL[:cut], FULL[cut:]])
    assert META_MARKER not in shown and "<<<" not in shown
    assert shown.strip() == ANSWER and s.answer == ANSWER
    assert parse_meta(s.meta_text).cited_numbers == [2, 1, 2]


def test_one_character_at_a_time():
    s, shown = _run(list(FULL))
    assert shown.strip() == ANSWER and parse_meta(s.meta_text).grounded is True


def test_text_resembling_the_marker_is_released_at_the_end():
    s, shown = _run(["Compare with a <<", "<META but not quite"])
    assert shown == "Compare with a <<<META but not quite" and s.meta_text == ""


def test_parse_meta_tolerates_fences_and_falls_back_safely():
    assert parse_meta('```json\n{"grounded": true, "cited_numbers": [1]}\n```').grounded is True
    for bad in ["", "not json", '{"grounded": "maybe"', '{"cited_numbers": "one"}']:
        assert parse_meta(bad).model_dump() == {"grounded": False, "cited_numbers": [], "practice_exercise": "",
                                                "follow_ups": []}


def test_malformed_follow_ups_do_not_cost_the_citations():
    meta = parse_meta('{"grounded": true, "cited_numbers": [1], "follow_ups": "Ask me more"}')
    assert meta.grounded is True and meta.cited_numbers == [1] and meta.follow_ups == []


def test_clean_follow_ups_keeps_three_distinct_short_questions():
    long = "Why " * 50
    assert clean_follow_ups(["  How do  loops work? ", "- How do loops work?", long, None, "What is a list?",
                             "What is a loop?", "What is a dict?", "What is a set?"], question="What is a loop?") == [
        "How do loops work?", "What is a list?", "What is a dict?"]
    assert clean_follow_ups("not a list") == []


# ---- endpoint ------------------------------------------------------------------

LEARNER = CurrentUser(id="11111111-1111-4111-8111-111111111111", email=None, roles=frozenset({"learner"}))
CHUNKS = [{"id": "chunk-a", "content": "x", "similarity": 0.82}, {"id": "chunk-b", "content": "y", "similarity": 0.61}]
# Retrieval also found an excerpt too far from the question to give the model.
ROWS = CHUNKS + [{"id": "chunk-c", "content": "z", "similarity": 0.2}]


@pytest.fixture
def harness(monkeypatch):
    runs = {"reserved": [], "finished": []}
    monkeypatch.setattr(base.BaseAgent, "_reserve", lambda self, run_id, uid, inp: runs["reserved"].append(run_id))
    monkeypatch.setattr(base.BaseAgent, "_finish",
                        lambda self, run_id, out, status, error, usage, t0: runs["finished"].append((status, error)))

    async def context(user, inp):
        return TutorContext(ROWS, CHUNKS, "prompt", inp.question)
    monkeypatch.setattr(tutor, "_context", context)
    monkeypatch.setattr(tutor, "resolve_sources", lambda ids: [
        {"chunk_id": i, "material_id": "m", "material_title": "Handbook", "excerpt": "..."} for i in ids])
    monkeypatch.setattr(tutor_service, "save_turn", lambda *a: "conv-1")
    runs["model"] = [FULL[:7], FULL[7:30], FULL[30:]]

    async def fake_stream(**kwargs):
        for piece in runs["model"]:
            if isinstance(piece, Exception):
                raise piece
            yield piece
    monkeypatch.setattr(tutor, "stream_text", fake_stream)
    app.dependency_overrides[get_current_user] = lambda: LEARNER
    yield runs
    app.dependency_overrides.clear()


def _events(response):
    events = []
    for block in response.text.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        events.append((lines["event"], json.loads(lines["data"])))
    return events


def test_stream_sends_text_then_the_saved_reply(harness):
    with TestClient(app) as client:
        r = client.post("/api/v1/ai/tutor/stream", json={"question": "What is a variable?"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/event-stream")
    events = _events(r)
    deltas = [d["text"] for name, d in events if name == "delta"]
    assert len(deltas) > 1 and "".join(deltas).strip() == ANSWER
    name, done = events[-1]
    assert name == "done" and done["answer"] == ANSWER and done["conversation_id"] == "conv-1"
    assert done["grounded"] is True and done["source_chunk_ids"] == ["chunk-b", "chunk-a"]
    assert done["practice_exercise"] == "Make a variable `city`."
    # Suggestions are tidied: no blanks, non-text or repeats of the question, at most three.
    assert done["follow_ups"] == ["How do I change a variable?", "What is a constant?", "What is a type?"]
    # The evidence trail lists everything retrieval found, in retrieval order.
    ev = done["evidence"]
    assert ev["verdict"] == "grounded" and ev["threshold"] == pytest.approx(0.45)
    assert [(r["similarity"], r["above_threshold"], r["cited"]) for r in ev["retrieved"]] == [
        (0.82, True, True), (0.61, True, True), (0.2, False, False)]
    assert harness["finished"] == [("success", None)]


def test_grounded_claim_without_valid_citations_is_not_trusted(harness):
    harness["model"] = [f"Answer.\n{META_MARKER}\n" + json.dumps({"grounded": True, "cited_numbers": [9]})]
    with TestClient(app) as client:
        name, done = _events(client.post("/api/v1/ai/tutor/stream", json={"question": "Why?"}))[-1]
    assert name == "done" and done["grounded"] is False and done["source_chunk_ids"] == []
    assert done["evidence"]["verdict"] == "not_supported"
    assert not any(r["cited"] for r in done["evidence"]["retrieved"])


def test_model_failure_mid_answer_ends_with_an_error_event(harness):
    harness["model"] = ["Partial answ", RuntimeError("connection reset")]
    with TestClient(app) as client:
        events = _events(client.post("/api/v1/ai/tutor/stream", json={"question": "What is a loop?"}))
    assert events[0] == ("delta", {"text": "Partial answ"})
    assert events[-1][0] == "error" and "try again" in events[-1][1]["detail"]
    assert harness["finished"][0][0] == "error"


def test_access_errors_are_plain_http_errors_before_streaming(harness, monkeypatch):
    async def forbidden(user, inp):
        raise HTTPException(403, "You are not enrolled in this course.")
    monkeypatch.setattr(tutor, "_context", forbidden)
    with TestClient(app) as client:
        r = client.post("/api/v1/ai/tutor/stream", json={"question": "Hello?", "course_id": "c1"})
    assert r.status_code == 403 and r.json()["detail"] == "You are not enrolled in this course."
    assert harness["finished"] == [("blocked", "You are not enrolled in this course.")]


def test_disconnecting_mid_answer_still_closes_the_run_record(harness):
    async def scenario():
        pieces = await TutorAgent().execute_stream(LEARNER, {"question": "What is a variable?"})
        first = await pieces.__anext__()
        await pieces.aclose()  # what the server does when the browser goes away
        return first
    assert asyncio.run(scenario())
    assert harness["finished"] == [("error", "Client disconnected before the answer finished")]
