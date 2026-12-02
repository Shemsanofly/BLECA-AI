"""Approve a learning material and index it for the AI Tutor.

Indexing (download, text extraction, embedding) can take minutes for a large
PDF, so it runs as a background job after the API has replied:

1. ``start_ingest`` claims the material by moving it to ``processing``.
2. ``run_ingest`` does the slow work, then saves the chunks, the approval and
   the audit record in ONE transaction, so a failure never leaves a material
   half-indexed. Any error marks the material ``failed`` with a message staff
   can read, and they can retry.
"""
import asyncio
import io
import logging
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

from app.agents.llm import embed
from app.core.config import get_settings
from app.core.db import get_db
from app.services.pure import chunk_pages

_s = get_settings()
_log = logging.getLogger(__name__)

EMBED_BATCH = 50
INSERT_BATCH = 100
# A job still marked 'processing' after this long was lost (e.g. server restart)
# and may be started again.
STALE_AFTER = timedelta(minutes=15)


class IngestError(Exception):
    """A failure whose message is safe to show to staff."""


def _fetch_pages(material: dict) -> tuple[list[str], bool]:
    """Return the material's text split by page, and whether page numbers are meaningful."""
    data = get_db().storage.from_(_s.materials_bucket).download(material["storage_path"])
    mime = (material.get("mime_type") or "").lower()
    if mime == "application/pdf" or material["storage_path"].lower().endswith(".pdf"):
        from pypdf import PdfReader
        return [(p.extract_text() or "") for p in PdfReader(io.BytesIO(data)).pages], True
    return [data.decode("utf-8", errors="ignore")], False


def start_ingest(material_id: str) -> None:
    """Atomically claim a material for indexing; 409 if a job is already running."""
    now = datetime.now(timezone.utc)
    claimed = get_db().insert_returning(
        "update learning_materials "
        "set ingest_status = 'processing', ingest_error = null, ingest_started_at = :now "
        "where id = :id and (ingest_status <> 'processing' "
        "or ingest_started_at is null or ingest_started_at < :stale) "
        "returning id",
        {"id": material_id, "now": now, "stale": now - STALE_AFTER},
    )
    if claimed is None:
        exists = (get_db().table("learning_materials").select("id")
                  .eq("id", material_id).limit(1).execute().data)
        if not exists:
            raise HTTPException(404, "Material not found")
        raise HTTPException(409, "This material is already being indexed.")


def _save(material_id: str, approver_id: str, chunked: list[tuple[str, int]], paged: bool,
          vectors: list[list[float]]) -> None:
    db = get_db()
    recs = [{"material_id": material_id, "chunk_index": i, "content": c, "embedding": v,
             "page_number": page if paged else None}
            for i, ((c, page), v) in enumerate(zip(chunked, vectors))]
    with db.transaction() as conn:
        db.table("material_chunks").delete().eq("material_id", material_id).execute(conn)
        for i in range(0, len(recs), INSERT_BATCH):
            db.table("material_chunks").insert(recs[i:i + INSERT_BATCH]).execute(conn)
        db.table("learning_materials").update({
            "is_approved": True, "approved_by": approver_id,
            "ingest_status": "ready", "ingest_error": None,
        }).eq("id", material_id).execute(conn)
        db.table("audit_log").insert({
            "actor_id": approver_id, "action": "approve_material",
            "entity": "learning_materials", "entity_id": material_id,
            "details": {"chunks": len(recs)},
        }).execute(conn)


def _mark_failed(material_id: str, message: str) -> None:
    get_db().table("learning_materials").update(
        {"ingest_status": "failed", "ingest_error": message[:500]}
    ).eq("id", material_id).execute()


async def run_ingest(material_id: str, approver_id: str) -> int:
    """Index a material claimed by ``start_ingest``. Never raises: the outcome
    is recorded on the material row. Returns the number of chunks indexed."""
    db = get_db()
    try:
        rows = await asyncio.to_thread(lambda: db.table("learning_materials").select("*")
                                       .eq("id", material_id).limit(1).execute().data)
        if not rows:
            return 0  # deleted while queued
        try:
            pages, paged = await asyncio.to_thread(_fetch_pages, rows[0])
        except Exception as exc:
            raise IngestError("Could not read the file from storage.") from exc
        chunked = chunk_pages(pages)
        chunks = [chunk for chunk, _ in chunked]
        if not chunks:
            raise IngestError("No readable text was found in this material.")
        vectors: list[list[float]] = []
        try:
            for i in range(0, len(chunks), EMBED_BATCH):
                vectors += await embed(chunks[i:i + EMBED_BATCH])
        except Exception as exc:
            raise IngestError("The AI service could not index this material. Please retry.") from exc
        if len(vectors) != len(chunks):
            raise IngestError("The AI service returned an incomplete result. Please retry.")
        await asyncio.to_thread(_save, material_id, approver_id, chunked, paged, vectors)
        return len(chunks)
    except IngestError as exc:
        _log.warning("Indexing material %s failed: %s", material_id, exc, exc_info=exc.__cause__)
        message = str(exc)
    except Exception:
        _log.exception("Indexing material %s failed unexpectedly", material_id)
        message = "Indexing failed unexpectedly. Please retry."
    try:
        await asyncio.to_thread(_mark_failed, material_id, message)
    except Exception:  # the job stays 'processing' and becomes retryable once stale
        _log.exception("Could not record the indexing failure for material %s", material_id)
    return 0
