from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException

from app.core.db import get_db
from app.schemas.agents import TutorOutput
from app.services.pure import excerpt

_TITLE_LIMIT = 80


def valid_uuid(value: str) -> bool:
    try:
        UUID(str(value))
        return True
    except ValueError:
        return False


def save_turn(learner_id: str, conversation_id: str | None, course_id: str | None,
              question: str, out: TutorOutput) -> str:
    """Save the question and answer; returns the conversation id and sets out.message_id."""
    db = get_db()
    if not conversation_id:
        conversation_id = db.table("tutor_conversations").insert(
            {"learner_id": learner_id, "course_id": course_id}).execute().data[0]["id"]
    # A multi-row insert takes its columns from the first row, so both rows must
    # carry the same keys or the assistant's citations are silently dropped.
    rows = db.table("tutor_messages").insert([
        {"conversation_id": conversation_id, "role": "user", "content": question,
         "source_chunk_ids": [], "practice_exercise": None, "follow_ups": [], "evidence": None},
        {"conversation_id": conversation_id, "role": "assistant", "content": out.answer,
         "source_chunk_ids": out.source_chunk_ids, "practice_exercise": out.practice_exercise,
         "follow_ups": out.follow_ups,
         "evidence": out.evidence.model_dump(mode="json") if out.evidence else None},
    ]).execute().data
    out.message_id = next((str(r["id"]) for r in rows if r["role"] == "assistant"), None)
    return conversation_id


def resolve_sources(chunk_ids: list[str]) -> list[dict]:
    """Describe cited chunks (material title, course, page, excerpt), keeping citation order."""
    ids = list(dict.fromkeys(str(c) for c in chunk_ids if c and valid_uuid(c)))
    if not ids:
        return []
    db = get_db()
    chunks = {r["id"]: r for r in db.table("material_chunks")
              .select("id,material_id,page_number,content").in_("id", ids).execute().data}
    material_ids = list({r["material_id"] for r in chunks.values()})
    materials = {r["id"]: r for r in db.table("learning_materials")
                 .select("id,title,course_id").in_("id", material_ids).execute().data}
    course_ids = list({m["course_id"] for m in materials.values() if m.get("course_id")})
    courses = {r["id"]: r["title"] for r in db.table("courses")
               .select("id,title").in_("id", course_ids).execute().data}
    sources = []
    for cid in ids:
        chunk = chunks.get(cid)
        material = chunk and materials.get(chunk["material_id"])
        if not material:
            continue  # material was deleted since the answer was given
        sources.append({
            "chunk_id": cid, "material_id": material["id"], "material_title": material["title"],
            "course_id": material.get("course_id"), "course_title": courses.get(material.get("course_id")),
            "page_number": chunk.get("page_number"), "excerpt": excerpt(chunk["content"]),
        })
    return sources


def list_conversations(learner_id: str, limit: int = 50) -> list[dict]:
    rows = get_db().fetch_all("""
        select * from (
          select c.id, c.course_id, co.title as course_title, c.created_at,
                 (select m.content from tutor_messages m
                   where m.conversation_id = c.id and m.role = 'user'
                   order by m.created_at asc limit 1) as title,
                 (select max(m.created_at) from tutor_messages m
                   where m.conversation_id = c.id) as last_message_at
          from tutor_conversations c
          left join courses co on co.id = c.course_id
          where c.learner_id = :learner_id
        ) s
        where s.title is not null
        order by coalesce(s.last_message_at, s.created_at) desc
        limit :limit""", {"learner_id": learner_id, "limit": limit})
    for row in rows:
        title = " ".join((row["title"] or "").split())
        row["title"] = title if len(title) <= _TITLE_LIMIT else title[:_TITLE_LIMIT - 1].rstrip() + "…"
    return rows


def _owned_conversation(learner_id: str, conversation_id: str) -> dict:
    if not valid_uuid(conversation_id):
        raise HTTPException(404, "Conversation not found.")
    rows = (get_db().table("tutor_conversations").select("id,course_id")
            .eq("id", conversation_id).eq("learner_id", learner_id).limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "Conversation not found.")
    return rows[0]


def get_conversation(learner_id: str, conversation_id: str) -> dict:
    db = get_db()
    conv = _owned_conversation(learner_id, conversation_id)
    messages = (db.table("tutor_messages")
                .select("id,role,content,source_chunk_ids,practice_exercise,follow_ups,"
                        "feedback_helpful,feedback_comment,evidence,created_at")
                .eq("conversation_id", conversation_id).order("created_at").execute().data)
    # Resolve every citation in one batch rather than per message.
    by_id = {s["chunk_id"]: s for s in resolve_sources(
        [cid for m in messages for cid in (m.get("source_chunk_ids") or [])])}
    out = []
    for m in messages:
        sources = [by_id[str(c)] for c in (m.get("source_chunk_ids") or []) if str(c) in by_id]
        out.append({
            "id": m["id"], "role": m["role"], "content": m["content"], "created_at": m["created_at"],
            "grounded": m["role"] == "assistant" and bool(m.get("source_chunk_ids")),
            "sources": sources, "practice_exercise": m.get("practice_exercise"),
            "follow_ups": list(m.get("follow_ups") or []),
            "helpful": m.get("feedback_helpful"), "feedback_comment": m.get("feedback_comment"),
            "evidence": m.get("evidence"),
        })
    course_title = None
    if conv.get("course_id"):
        course = db.table("courses").select("title").eq("id", conv["course_id"]).limit(1).execute().data
        course_title = course[0]["title"] if course else None
    return {"id": conv["id"], "course_id": conv.get("course_id"), "course_title": course_title,
            "messages": out}


def delete_conversation(learner_id: str, conversation_id: str) -> None:
    _owned_conversation(learner_id, conversation_id)
    get_db().table("tutor_conversations").delete().eq("id", conversation_id) \
        .eq("learner_id", learner_id).execute()


def set_feedback(learner_id: str, message_id: str, helpful: bool | None, comment: str | None) -> dict:
    """Rate one of the learner's own tutor answers. `helpful` None clears the rating."""
    if not valid_uuid(message_id):
        raise HTTPException(404, "Answer not found.")
    db = get_db()
    rows = (db.table("tutor_messages").select("id,conversation_id,role")
            .eq("id", message_id).eq("role", "assistant").limit(1).execute().data)
    owned = rows and (db.table("tutor_conversations").select("id").eq("id", str(rows[0]["conversation_id"]))
                      .eq("learner_id", learner_id).limit(1).execute().data)
    if not owned:
        raise HTTPException(404, "Answer not found.")  # someone else's answers look missing, not forbidden
    comment = " ".join((comment or "").split()) or None
    values = ({"feedback_helpful": None, "feedback_comment": None, "feedback_at": None} if helpful is None else
              {"feedback_helpful": helpful, "feedback_comment": comment, "feedback_at": datetime.now(timezone.utc)})
    db.table("tutor_messages").update(values).eq("id", message_id).execute()
    return {"helpful": values["feedback_helpful"], "comment": values["feedback_comment"]}
