import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from config import settings
from database import get_db
from services import agent_service

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/night-outs", tags=["chat"])


@router.get("/{night_id}/messages", response_model=list[schemas.ChatMessageRead])
def list_messages(
    night_id: str,
    since_id: str | None = None,
    db: Session = Depends(get_db),
):
    """Return chat messages for a night out, optionally only those after `since_id`."""
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night not found")

    q = db.query(models.ChatMessage).filter_by(night_out_id=night_id)
    if since_id:
        # Return only messages after the given message id (by created_at order)
        anchor = db.get(models.ChatMessage, since_id)
        if anchor:
            q = q.filter(models.ChatMessage.created_at > anchor.created_at)
    return q.order_by(models.ChatMessage.created_at).all()


@router.post("/{night_id}/messages", response_model=schemas.ChatMessageRead, status_code=201)
async def post_message(
    night_id: str,
    body: schemas.ChatMessageCreate,
    db: Session = Depends(get_db),
):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night not found")

    msg = models.ChatMessage(
        night_out_id=night_id,
        sender_name=body.sender_name,
        sender_type="user",
        content=body.content,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    # Generate AI reply if Anthropic key is configured
    if settings.anthropic_api_key:
        try:
            reply_text = await agent_service.chat_reply(
                night=night,
                user_message=body.content,
                sender_name=body.sender_name,
            )
            ai_msg = models.ChatMessage(
                night_out_id=night_id,
                sender_name="Night Out AI",
                sender_type="agent",
                content=reply_text,
            )
            db.add(ai_msg)
            db.commit()
            log.info("AI chat reply generated for night %s", night_id)
        except Exception as exc:
            log.warning("AI chat reply failed: %s", exc)

    return msg
