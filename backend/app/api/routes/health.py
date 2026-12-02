import asyncio

from fastapi import APIRouter
from fastapi.responses import JSONResponse

router = APIRouter(tags=["health"])


@router.get("/health")
def health():
    """Liveness: the process is up. Used by the hosting platform."""
    return {"status": "ok"}


def _readiness() -> tuple[int, dict]:
    from app import migrate
    from app.core.config import get_settings
    url = get_settings().database_url
    if not url:
        return 503, {"status": "not_ready", "database": "not_configured"}
    try:
        import psycopg
        with psycopg.connect(migrate.psycopg_url(url), connect_timeout=5) as conn:
            todo = [m.version for m in migrate.pending(conn, migrate.discover())]
    except Exception:
        return 503, {"status": "not_ready", "database": "unreachable"}
    if todo:
        return 503, {"status": "not_ready", "database": "ok", "pending_migrations": todo}
    return 200, {"status": "ok", "database": "ok", "pending_migrations": []}


@router.get("/health/ready")
async def ready():
    """Readiness: the database is reachable and every migration has been applied."""
    status, body = await asyncio.to_thread(_readiness)
    return JSONResponse(body, status_code=status)
