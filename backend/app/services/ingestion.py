"""Approve a learning material and index it for the AI Tutor."""
import asyncio
import io

from fastapi import HTTPException

from app.agents.llm import embed
from app.core.config import get_settings
from app.core.db import get_db
from app.services.pure import chunk_pages

_s = get_settings()


def _fetch_pages(material: dict) -> tuple[list[str], bool]:
    """Return the material's text split by page, and whether page numbers are meaningful."""
    data = get_db().storage.from_(_s.materials_bucket).download(material["storage_path"])
    mime = (material.get("mime_type") or "").lower()
    if mime == "application/pdf" or material["storage_path"].lower().endswith(".pdf"):
        from pypdf import PdfReader
        return [(p.extract_text() or "") for p in PdfReader(io.BytesIO(data)).pages], True
    return [data.decode("utf-8", errors="ignore")], False


async def approve_and_ingest(material_id: str, approver_id: str) -> int:
    db = get_db()
    rows = await asyncio.to_thread(lambda: db.table("learning_materials").select("*")
                                   .eq("id", material_id).limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "Material not found")
    pages, paged = await asyncio.to_thread(_fetch_pages, rows[0])
    chunked = chunk_pages(pages)
    chunks = [chunk for chunk, _ in chunked]
    if not chunks:
        raise HTTPException(422, "No readable text found in this material")

    vectors: list[list[float]] = []
    for i in range(0, len(chunks), 50):
        vectors += await embed(chunks[i:i + 50])

    def write():
        db.table("material_chunks").delete().eq("material_id", material_id).execute()
        recs = [{"material_id": material_id, "chunk_index": i, "content": c, "embedding": v,
                 "page_number": page if paged else None}
                for i, ((c, page), v) in enumerate(zip(chunked, vectors))]
        for i in range(0, len(recs), 100):
            db.table("material_chunks").insert(recs[i:i + 100]).execute()
        db.table("learning_materials").update(
            {"is_approved": True, "approved_by": approver_id}).eq("id", material_id).execute()
        db.table("audit_log").insert({"actor_id": approver_id, "action": "approve_material",
                                      "entity": "learning_materials", "entity_id": material_id,
                                      "details": {"chunks": len(chunks)}}).execute()
    await asyncio.to_thread(write)
    return len(chunks)
