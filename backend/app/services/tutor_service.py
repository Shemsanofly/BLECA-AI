from app.core.db import get_db
from app.schemas.agents import TutorOutput


def save_turn(learner_id: str, conversation_id: str | None, course_id: str | None,
              question: str, out: TutorOutput) -> str:
    db = get_db()
    if not conversation_id:
        conversation_id = db.table("tutor_conversations").insert(
            {"learner_id": learner_id, "course_id": course_id}).execute().data[0]["id"]
    db.table("tutor_messages").insert([
        {"conversation_id": conversation_id, "role": "user", "content": question},
        {"conversation_id": conversation_id, "role": "assistant", "content": out.answer,
         "source_chunk_ids": out.source_chunk_ids},
    ]).execute()
    return conversation_id
