"""
Dev-only reset endpoint. Wipes all app data and clears in-memory Bunq state
so the sandbox can be tested from scratch.
Only active when BUNQ_ENVIRONMENT=SANDBOX.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text

from config import settings
from database import get_db
import models
from services.bunq_client import _token_store, _bunq_context, _session_cache

router = APIRouter(prefix="/api/dev", tags=["dev"])


@router.post("/reset")
def dev_reset(db: Session = Depends(get_db)):
    if settings.bunq_environment != "SANDBOX":
        raise HTTPException(403, "Reset only available in SANDBOX mode")

    # Count before deletion for the response
    night_out_count = db.query(models.NightOut).count()

    # Delete in FK dependency order (children before parents)
    db.query(models.LedgerEntry).delete(synchronize_session=False)
    db.query(models.ChatMessage).delete(synchronize_session=False)
    db.query(models.Reservation).delete(synchronize_session=False)
    db.query(models.Receipt).delete(synchronize_session=False)
    db.query(models.Participant).delete(synchronize_session=False)
    db.query(models.NightOut).delete(synchronize_session=False)
    db.commit()

    # Clear in-memory Bunq state so next page load re-discovers the account.
    _token_store.clear()
    _bunq_context.clear()
    _session_cache.clear()

    return {
        "status": "reset",
        "night_outs_deleted": night_out_count,
        "bunq_state": "cleared",
    }
