"""
Pool ledger math.

Pool balance reflects only money received into the organiser Bunq account.
Per-user anomaly buffers are NOT part of the pool — they are tracked as
pending_buffer_cents on the participant row and settled notionally only.
"""

from sqlalchemy.orm import Session
import models
from models import LedgerEntryType


def record_pool_inflow(
    db: Session,
    night_out: models.NightOut,
    participant: models.Participant,
    amount_cents: int,
    bunq_payment_id: str | None = None,
    idempotency_key: str | None = None,
) -> models.LedgerEntry:
    if idempotency_key:
        existing = (
            db.query(models.LedgerEntry)
            .filter_by(idempotency_key=idempotency_key)
            .first()
        )
        if existing:
            return existing

    entry = models.LedgerEntry(
        night_out_id=night_out.id,
        participant_id=participant.id,
        entry_type=LedgerEntryType.POOL_INFLOW,
        amount_cents=amount_cents,
        description=f"Pool contribution from {participant.name}",
        bunq_payment_id=bunq_payment_id,
        idempotency_key=idempotency_key,
    )
    db.add(entry)
    participant.contributed_cents += amount_cents
    night_out.pool_balance_cents += amount_cents
    db.commit()
    db.refresh(entry)
    return entry


def record_pool_spend(
    db: Session,
    night_out: models.NightOut,
    amount_cents: int,
    description: str,
    bunq_payment_id: str | None = None,
) -> models.LedgerEntry:
    entry = models.LedgerEntry(
        night_out_id=night_out.id,
        entry_type=LedgerEntryType.POOL_SPEND,
        amount_cents=amount_cents,
        description=description,
        bunq_payment_id=bunq_payment_id,
    )
    db.add(entry)
    night_out.pool_balance_cents -= amount_cents
    db.commit()
    db.refresh(entry)
    return entry


def set_participant_buffer(
    db: Session,
    participant: models.Participant,
    night_out: models.NightOut,
) -> int:
    """Compute and store Y% pending buffer for a participant (not pooled)."""
    target = night_out.target_contribution_cents
    buffer_cents = int(target * float(participant.buffer_pct) / 100)
    participant.pending_buffer_cents = buffer_cents
    db.commit()
    return buffer_cents


def compute_settlement(
    db: Session,
    night_out: models.NightOut,
) -> dict:
    active = [
        p for p in night_out.participants
        if p.status in (
            models.ParticipantStatus.JOINED,
            models.ParticipantStatus.CONFIRMED,
        )
    ]
    n = len(active) or 1

    spend_entries = (
        db.query(models.LedgerEntry)
        .filter_by(night_out_id=night_out.id, entry_type=LedgerEntryType.POOL_SPEND)
        .all()
    )
    total_spent = sum(e.amount_cents for e in spend_entries)
    surplus = max(0, night_out.pool_balance_cents)
    per_person_refund = surplus // n

    participant_summaries = []
    for p in active:
        own_share = total_spent // n
        paid = p.contributed_cents
        balance = paid - own_share
        participant_summaries.append(
            {
                "participant_id": p.id,
                "name": p.name,
                "contributed_cents": paid,
                "own_share_cents": own_share,
                "pending_buffer_cents": p.pending_buffer_cents,
                "refund_from_pool_cents": per_person_refund,
                "net_cents": balance + per_person_refund,
            }
        )

    return {
        "pool_balance_cents": night_out.pool_balance_cents,
        "total_spent_cents": total_spent,
        "surplus_cents": surplus,
        "per_person_refund_cents": per_person_refund,
        "participants": participant_summaries,
        "line_items": [
            {
                "description": e.description,
                "amount_cents": e.amount_cents,
                "created_at": e.created_at.isoformat(),
            }
            for e in spend_entries
        ],
    }


def needs_topup(night_out: models.NightOut) -> bool:
    return night_out.pool_balance_cents < night_out.low_balance_threshold_cents
