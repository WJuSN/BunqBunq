from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from config import settings
from database import get_db
from services.bunq_client import bunq_client, sandbox_iban_for, confirm_funds
from services import ledger_service
from services import notification_service

router = APIRouter(prefix="/api/night-outs", tags=["participants"])


@router.post("/{night_id}/join", response_model=schemas.ParticipantRead, status_code=201)
async def join_night_out(
    night_id: str,
    body: schemas.ParticipantJoin,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")

    if night.status not in (
        models.NightOutStatus.COLLECTING, models.NightOutStatus.PLANNING
    ):
        raise HTTPException(400, "Night out is not accepting new participants")

    # Idempotent: check if already joined
    existing = (
        db.query(models.Participant)
        .filter_by(night_out_id=night_id, user_id=body.user_id)
        .first()
    )
    if existing:
        return existing

    # ── Balance gate ──────────────────────────────────────────────────────────
    # get_balance_cents() is used for display/storage only.
    # confirm_funds() is the PSD2-compliant authoritative check (doesn't expose exact balance).
    balance_cents = await bunq_client.get_balance_cents(
        body.bunq_monetary_account_id or ""
    )
    min_balance = night.min_join_balance_cents

    # If no account/IBAN provided, generate a deterministic sandbox IBAN for this participant.
    # This allows real Bunq sandbox settlement payments to a valid IBAN.
    account_or_iban = body.bunq_monetary_account_id or sandbox_iban_for(body.name)

    # PSD2 Confirmation of Funds: authoritative gate — doesn't expose exact balance.
    has_sufficient_funds = await confirm_funds(account_or_iban, min_balance)

    participant = models.Participant(
        night_out_id=night_id,
        user_id=body.user_id,
        name=body.name,
        email=body.email,
        bunq_monetary_account_id=account_or_iban,
        bunq_balance_cents=balance_cents,
        bunq_balance_checked_at=datetime.utcnow(),
        preferences=body.preferences,
    )

    if not has_sufficient_funds:
        participant.status = models.ParticipantStatus.BALANCE_BLOCKED
        db.add(participant)
        db.commit()
        db.refresh(participant)
        raise HTTPException(
            402,
            detail={
                "message": "Insufficient Bunq balance to join this night out",
                "balance_cents": balance_cents,
                "required_cents": min_balance,
                "participant_id": participant.id,
            },
        )

    # ── Create bunq.me link for pool contribution ─────────────────────────────
    description = f"Night out pool – {night.title} – {body.name}"
    bunq_me_url = await bunq_client.create_bunq_me_link(
        description=description,
        amount_cents=night.target_contribution_cents,
        redirect_url=f"{settings.frontend_url}/night/{night_id}",
    )

    participant.status = models.ParticipantStatus.JOINED
    participant.bunq_me_url = bunq_me_url

    db.add(participant)
    db.commit()

    # Set buffer (not pooled)
    ledger_service.set_participant_buffer(db, participant, night)

    db.refresh(participant)

    # Fire join notification to organiser (non-blocking)
    organiser_email = next(
        (p.email for p in night.participants if p.user_id == night.organiser_id),
        None,
    )
    night_url = f"{settings.frontend_url}/night/{night_id}"
    background_tasks.add_task(
        notification_service.notify_participant_joined,
        organiser_email,
        night.organiser_name,
        participant.name,
        night.title,
        night_url,
    )

    return participant


@router.get("/{night_id}/participants", response_model=list[schemas.ParticipantRead])
def list_participants(night_id: str, db: Session = Depends(get_db)):
    return (
        db.query(models.Participant)
        .filter_by(night_out_id=night_id)
        .all()
    )


@router.patch(
    "/{night_id}/participants/{participant_id}",
    response_model=schemas.ParticipantRead,
)
async def patch_participant(
    night_id: str,
    participant_id: str,
    body: schemas.ParticipantPatch,
    db: Session = Depends(get_db),
):
    participant = db.get(models.Participant, participant_id)
    if not participant or participant.night_out_id != night_id:
        raise HTTPException(404, "Participant not found")

    night = db.get(models.NightOut, night_id)

    if body.status:
        new_status = body.status

        if new_status == "withdrawn":
            # Compute refund: proportional share of unused pool balance
            active_count = (
                db.query(models.Participant)
                .filter(
                    models.Participant.night_out_id == night_id,
                    models.Participant.status.in_(
                        [models.ParticipantStatus.JOINED, models.ParticipantStatus.CONFIRMED]
                    ),
                )
                .count()
            )
            if active_count > 0 and participant.contributed_cents > 0:
                refund = min(participant.contributed_cents, night.pool_balance_cents // active_count)
                ledger_service.record_pool_spend(
                    db, night, refund,
                    f"Withdrawal refund to {participant.name}",
                )

        participant.status = new_status

    if body.preferences is not None:
        participant.preferences = body.preferences

    db.commit()
    db.refresh(participant)
    return participant


@router.post("/{night_id}/participants/{participant_id}/confirm-balance")
async def recheck_balance(
    night_id: str,
    participant_id: str,
    db: Session = Depends(get_db),
):
    """Re-check Bunq balance; unblock participant if now sufficient."""
    participant = db.get(models.Participant, participant_id)
    if not participant or participant.night_out_id != night_id:
        raise HTTPException(404, "Participant not found")

    night = db.get(models.NightOut, night_id)
    balance = await bunq_client.get_balance_cents(
        participant.bunq_monetary_account_id or ""
    )
    participant.bunq_balance_cents = balance
    participant.bunq_balance_checked_at = datetime.utcnow()

    # PSD2 Confirmation of Funds is authoritative; fall back to balance read if CoF fails open.
    account_or_iban = participant.bunq_monetary_account_id or sandbox_iban_for(participant.name)
    has_sufficient_funds = await confirm_funds(account_or_iban, night.min_join_balance_cents)

    if has_sufficient_funds and participant.status == models.ParticipantStatus.BALANCE_BLOCKED:
        bunq_me_url = await bunq_client.create_bunq_me_link(
            description=f"Night out pool – {night.title} – {participant.name}",
            amount_cents=night.target_contribution_cents,
        )
        participant.status = models.ParticipantStatus.JOINED
        participant.bunq_me_url = bunq_me_url
        ledger_service.set_participant_buffer(db, participant, night)

    db.commit()
    db.refresh(participant)
    return {"balance_cents": balance, "status": participant.status, "bunq_me_url": participant.bunq_me_url}
