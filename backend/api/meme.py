import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from services.meme_service import get_meme_for_event

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/meme", tags=["meme"])


class MemeRequest(BaseModel):
    event_type: str
    context: dict = {}


@router.post("/suggest")
async def suggest_meme(body: MemeRequest):
    """Ask the meme agent for a GIPHY GIF that matches the financial event."""
    result = await get_meme_for_event(body.event_type, body.context)
    if not result:
        raise HTTPException(status_code=404, detail="No meme found for this event")
    return result


@router.get("/test")
async def test_meme(event: str = "cash_in"):
    """Test the meme agent with a specific event type.
    event options: cash_in, cash_out, low_balance, night_out, pool_inflow, settlement
    """
    result = await get_meme_for_event(event, {})
    if not result:
        raise HTTPException(status_code=404, detail=f"No meme found for event: {event}")
    return result
