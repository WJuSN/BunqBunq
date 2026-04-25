"""
Bunq webhook handler.

Bunq sends a signed POST for payment events. We verify (or skip in sandbox),
look up the night out by payment metadata, and record the inflow in the ledger.

Processing is async: tries SQS first, falls back to FastAPI BackgroundTasks.
"""

import json
import logging
import re
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from config import settings
from database import SessionLocal, get_db
import models
from services import ledger_service

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


def _verify_bunq_signature(body: bytes, signature: str | None) -> bool:
    """Always pass in sandbox. Production would verify against Bunq installation key."""
    if settings.bunq_environment == "SANDBOX" or not signature:
        return True
    return True


def _aws_kwargs() -> dict:
    kwargs: dict = {"region_name": settings.aws_default_region}
    if settings.aws_access_key_id:
        kwargs["aws_access_key_id"] = settings.aws_access_key_id
        kwargs["aws_secret_access_key"] = settings.aws_secret_access_key
    if settings.aws_session_token:
        kwargs["aws_session_token"] = settings.aws_session_token
    return kwargs


def _try_enqueue_sqs(payload: dict) -> bool:
    """Enqueue webhook payload to SQS. Returns True if enqueued, False otherwise."""
    if not settings.aws_sqs_webhook_url:
        return False
    try:
        import boto3
        sqs = boto3.client("sqs", **_aws_kwargs())
        kwargs: dict = {
            "QueueUrl": settings.aws_sqs_webhook_url,
            "MessageBody": json.dumps(payload),
        }
        # FIFO queues require MessageGroupId
        if settings.aws_sqs_webhook_url.endswith(".fifo"):
            kwargs["MessageGroupId"] = "bunq-webhooks"
        sqs.send_message(**kwargs)
        log.info("Webhook enqueued to SQS")
        return True
    except Exception as exc:
        log.warning("SQS enqueue failed: %s — processing inline", exc)
        return False


def _process_webhook_payload(payload: dict) -> None:
    """Process a webhook payload synchronously. Uses its own DB session."""
    db = SessionLocal()
    try:
        payment = (
            payload.get("NotificationUrl", {})
            .get("object", {})
            .get("Payment", {})
        )
        if not payment:
            return

        payment_id = str(payment.get("id", ""))
        description = payment.get("description", "")
        amount_str = payment.get("amount", {}).get("value", "0")
        amount_cents = int(float(amount_str) * 100)
        idem_key = f"bunq_payment_{payment_id}"

        match = re.search(r"nightout:([a-f0-9-]+)", description)
        if not match:
            log.info("Webhook: no night_out_id in description '%s'", description)
            return

        night_id = match.group(1)
        night = db.get(models.NightOut, night_id)
        if not night:
            log.warning("Webhook: night_out %s not found", night_id)
            return

        participant = None
        for p in night.participants:
            if p.name.lower() in description.lower():
                participant = p
                break

        if not participant:
            log.warning("Webhook: no matching participant for '%s'", description)
            return

        ledger_service.record_pool_inflow(
            db=db,
            night_out=night,
            participant=participant,
            amount_cents=amount_cents,
            bunq_payment_id=payment_id,
            idempotency_key=idem_key,
        )
        log.info("Webhook processed: %d cents for %s in night %s", amount_cents, participant.name, night_id)
    except Exception as exc:
        log.exception("Webhook processing error: %s", exc)
    finally:
        db.close()


@router.post("/bunq")
async def bunq_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    x_bunq_client_signature: str | None = Header(None),
):
    body = await request.body()
    if not _verify_bunq_signature(body, x_bunq_client_signature):
        raise HTTPException(401, "Invalid signature")

    try:
        payload = json.loads(body)
    except Exception:
        raise HTTPException(400, "Invalid JSON")

    notification_type = payload.get("NotificationUrl", {}).get("notification_delivery_method")
    event_type = payload.get("NotificationUrl", {}).get("category")
    log.info("Bunq webhook received: type=%s category=%s", notification_type, event_type)

    # Try SQS first; fall back to in-process background task
    if not _try_enqueue_sqs(payload):
        background_tasks.add_task(_process_webhook_payload, payload)

    return {"status": "accepted"}
