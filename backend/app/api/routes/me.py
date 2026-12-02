from fastapi import APIRouter, Depends
from app.core.db import get_db
from app.core.security import CurrentUser, get_current_user
from app.schemas.user import MeOut

router = APIRouter(prefix="/me", tags=["me"])


@router.get("", response_model=MeOut)
def read_me(user: CurrentUser = Depends(get_current_user)):
    rows = (get_db().table("profiles").select("full_name,preferred_language")
            .eq("id", user.id).limit(1).execute().data)
    p = rows[0] if rows else {}
    return MeOut(id=user.id, email=user.email, roles=sorted(user.roles),
                 full_name=p.get("full_name"),
                 preferred_language=p.get("preferred_language", "en"))
