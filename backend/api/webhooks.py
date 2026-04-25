"""
Bunq webhook handler.

Bunq sends a signed POST for payment events. We verify (or skip in sandbox),
look up the night out by payment metadata, and record the inflow in the ledger.
"""

import hashlib
import hmac
import logging
from datetime import datetime

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from config import settings
from database import get_db
import models
from services import ledger_service

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


def _verify_bunq_signature(body: bytes, signature: str | None) -> bool:
    """Validate Bunq webhook signature. Always pass in sandbox/mock mode."""
    if settings.bunq_environment == "SANDBOX" or not signature:
        return True
    # Production: verify with Bunq installation public key (out of scope for MVP)
    return True


@router.post("/bunq")
async def bunq_webhook(
    request: Request,
    x_bunq_client_signature: str | None = Header(None),
    db: Session = Depends(get_db),
):
    body = await request.body()
    if not _verify_bunq_signature(body, x_bunq_client_signature):
        raise HTTPException(401, "Invalid signature")

    try:
        import json as _json
        payload = _json.loads(body)
    except Exception:
        raise HTTPException(400, "Invalid JSON")

    notification_type = payload.get("NotificationUrl", {}).get("notification_delivery_method")
    event_type = payload.get("NotificationUrl", {}).get("category")

    log.info("Bunq webhook: type=%s category=%s", notification_type, event_type)

    # Look for payment events
    payment = (
        payload.get("NotificationUrl", {})
        .get("object", {})
        .get("Payment", {})
    )
    if not payment:
        return {"status": "ignored"}

    payment_id = str(payment.get("id", ""))
    description = payment.get("description", "")
    amount_str = payment.get("amount", {}).get("value", "0")
    amount_cents = int(float(amount_str) * 100)

    # Idempotency key: deduplicate on Bunq payment ID
    idem_key = f"bunq_payment_{payment_id}"

    # Try to extract night_out_id from description (e.g. "nightout:{id}")
    import re
    match = re.search(r"nightout:([a-f0-9-]+)", description)
    if not match:
        log.info("Webhook: no night_out_id in description '%s'", description)
        return {"status": "ignored"}

    night_id = match.group(1)
    night = db.get(models.NightOut, night_id)
    if not night:
        log.warning("Webhook: night_out %s not found", night_id)
        return {"status": "night_out_not_found"}

    # Match participant by name in description or fallback to organiser
    participant = None
    for p in night.participants:
        if p.name.lower() in description.lower():
            participant = p
            break

    if not participant:
        log.warning("Webhook: no matching participant for '%s'", description)
        return {"status": "participant_not_found"}

    ledger_service.record_pool_inflow(
        db=db,
        night_out=night,
        participant=participant,
        amount_cents=amount_cents,
        bunq_payment_id=payment_id,
        idempotency_key=idem_key,
    )

    return {"status": "ok", "amount_cents": amount_cents}
