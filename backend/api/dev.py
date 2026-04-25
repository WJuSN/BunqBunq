"""
Dev-only endpoints: reset, config read/write.
Only active when BUNQ_ENVIRONMENT=SANDBOX.
"""

import os
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import text

from config import settings
from database import get_db
import models
from services.bunq_client import _token_store, _bunq_context, _session_cache

router = APIRouter(prefix="/api/dev", tags=["dev"])

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"


def _write_env_key(key: str, value: str) -> None:
    """Upsert a single KEY=value line in .env."""
    lines = ENV_PATH.read_text(encoding="utf-8").splitlines() if ENV_PATH.exists() else []
    updated = False
    new_lines = []
    for line in lines:
        if line.startswith(f"{key}="):
            new_lines.append(f"{key}={value}")
            updated = True
        else:
            new_lines.append(line)
    if not updated:
        new_lines.append(f"{key}={value}")
    ENV_PATH.write_text("\n".join(new_lines) + "\n", encoding="utf-8")


@router.get("/config")
def get_config():
    """Return current runtime config values (API key masked, URL shown)."""
    key = settings.anthropic_api_key
    return {
        "anthropic_api_key_set": bool(key),
        "anthropic_api_key_hint": f"{key[:8]}…" if len(key) > 8 else ("set" if key else ""),
        "database_url": settings.database_url,
        "app_base_url": settings.app_base_url,
        "frontend_url": settings.frontend_url,
    }


class ConfigUpdate(BaseModel):
    anthropic_api_key: str = ""
    database_url: str = ""


@router.post("/update-config")
def update_config(body: ConfigUpdate):
    """Hot-update ANTHROPIC_API_KEY and/or DATABASE_URL at runtime and persist to .env.
    On App Runner the .env write is a no-op (read-only FS); the change lasts until restart."""
    updated: list[str] = []

    if body.anthropic_api_key:
        settings.anthropic_api_key = body.anthropic_api_key
        os.environ["ANTHROPIC_API_KEY"] = body.anthropic_api_key
        # Reset the lazy Anthropic client so the next call uses the new key
        import services.agent_service as _ag
        _ag._async_client = None
        try:
            _write_env_key("ANTHROPIC_API_KEY", body.anthropic_api_key)
        except Exception:
            pass  # read-only FS in containers — in-memory update is enough
        updated.append("anthropic_api_key")

    if body.database_url:
        settings.database_url = body.database_url
        os.environ["DATABASE_URL"] = body.database_url
        try:
            _write_env_key("DATABASE_URL", body.database_url)
        except Exception:
            pass
        updated.append("database_url")

    return {
        "updated": updated,
        "note": "DATABASE_URL change requires a service restart to reconnect the DB engine.",
    }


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
