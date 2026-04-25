import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from config import settings
from database import get_db
from services import ledger_service, notification_service
from services.bunq_client import bunq_client, _bunq_context, create_draft_payment

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/night-outs", tags=["night-outs"])


@router.post("", response_model=schemas.NightOutRead, status_code=201)
async def create_night_out(body: schemas.NightOutCreate, db: Session = Depends(get_db)):
    night = models.NightOut(
        title=body.title,
        organiser_id=body.organiser_id,
        organiser_name=body.organiser_name,
        target_contribution_cents=body.target_contribution_cents,
        low_balance_threshold_cents=body.low_balance_threshold_cents,
        min_join_balance_cents=body.min_join_balance_cents,
        confirmation_quorum=body.confirmation_quorum,
        date_window_start=body.date_window_start,
        date_window_end=body.date_window_end,
        status=models.NightOutStatus.COLLECTING,
    )
    db.add(night)
    db.commit()
    db.refresh(night)

    # Create a night-level bunq.me Tab so the invite link is a real bunq.me URL
    try:
        redirect_url = f"{settings.frontend_url}/join/{night.id}"
        tab_url = await bunq_client.create_bunq_me_link(
            description=f"Join {night.title} – pay {night.target_contribution_cents / 100:.2f} EUR",
            amount_cents=night.target_contribution_cents,
            redirect_url=redirect_url,
        )
        if tab_url:
            night.bunq_me_tab_url = tab_url
            db.commit()
            db.refresh(night)
    except Exception as exc:
        log.warning("Failed to create bunq.me tab for night %s: %s", night.id, exc)

    return night


@router.get("", response_model=list[schemas.NightOutRead])
def list_night_outs(user_id: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.NightOut)
    if user_id:
        # Return night outs where the user is organiser OR a participant
        participant_night_ids = (
            db.query(models.Participant.night_out_id)
            .filter(models.Participant.user_id == user_id)
            .subquery()
        )
        from sqlalchemy import or_
        q = q.filter(
            or_(
                models.NightOut.organiser_id == user_id,
                models.NightOut.id.in_(participant_night_ids),
            )
        )
    return q.order_by(models.NightOut.created_at.desc()).all()


@router.get("/discover", response_model=list[schemas.NightOutDiscoverItem])
def discover_night_outs(db: Session = Depends(get_db)):
    """Return public (collecting/planning/confirmed/live) night outs for map discovery."""
    nights = (
        db.query(models.NightOut)
        .filter(
            models.NightOut.status.in_([
                models.NightOutStatus.COLLECTING,
                models.NightOutStatus.PLANNING,
                models.NightOutStatus.CONFIRMED,
                models.NightOutStatus.LIVE,
            ])
        )
        .order_by(models.NightOut.created_at.desc())
        .all()
    )

    result = []
    for night in nights:
        plan = night.plan_json
        plan_city = plan.get("city") if isinstance(plan, dict) else None
        plan_date = plan.get("date") if isinstance(plan, dict) else None

        active_count = sum(
            1
            for p in night.participants
            if p.status not in (
                models.ParticipantStatus.WITHDRAWN,
                models.ParticipantStatus.BALANCE_BLOCKED,
            )
        )

        result.append(
            schemas.NightOutDiscoverItem(
                id=night.id,
                title=night.title,
                organiser_name=night.organiser_name,
                status=night.status,
                target_contribution_cents=night.target_contribution_cents,
                pool_balance_cents=night.pool_balance_cents,
                participant_count=active_count,
                bunq_me_tab_url=night.bunq_me_tab_url,
                plan_city=plan_city,
                plan_date=plan_date,
                created_at=night.created_at,
            )
        )

    return result


@router.get("/{night_id}", response_model=schemas.NightOutRead)
def get_night_out(night_id: str, db: Session = Depends(get_db)):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    return night


@router.patch("/{night_id}", response_model=schemas.NightOutRead)
def patch_night_out(
    night_id: str, body: schemas.NightOutPatch, db: Session = Depends(get_db)
):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    if body.status:
        night.status = body.status
    if body.title:
        night.title = body.title
    db.commit()
    db.refresh(night)
    return night


@router.delete("/{night_id}", status_code=204)
def delete_night_out(night_id: str, db: Session = Depends(get_db)):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    db.query(models.LedgerEntry).filter_by(night_out_id=night_id).delete(synchronize_session=False)
    db.query(models.ChatMessage).filter_by(night_out_id=night_id).delete(synchronize_session=False)
    db.query(models.Reservation).filter_by(night_out_id=night_id).delete(synchronize_session=False)
    db.query(models.Receipt).filter_by(night_out_id=night_id).delete(synchronize_session=False)
    db.query(models.Participant).filter_by(night_out_id=night_id).delete(synchronize_session=False)
    db.delete(night)
    db.commit()


@router.get("/{night_id}/ledger", response_model=list[schemas.LedgerEntryRead])
def get_ledger(night_id: str, db: Session = Depends(get_db)):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    return (
        db.query(models.LedgerEntry)
        .filter_by(night_out_id=night_id)
        .order_by(models.LedgerEntry.created_at.desc())
        .all()
    )


@router.post("/{night_id}/spend", response_model=schemas.LedgerEntryRead, status_code=201)
async def record_spend(
    night_id: str,
    body: dict,
    db: Session = Depends(get_db),
):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    amount = body.get("amount_cents", 0)
    if amount <= 0:
        raise HTTPException(400, "amount_cents must be positive")
    desc = body.get("description", "Pool spend")
    entry = ledger_service.record_pool_spend(db, night, amount, desc)
    return entry


@router.get("/{night_id}/settlement", response_model=schemas.SettlementRead)
def get_settlement(night_id: str, db: Session = Depends(get_db)):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    return ledger_service.compute_settlement(db, night)


@router.get("/{night_id}/topup-needed")
def topup_needed(night_id: str, db: Session = Depends(get_db)):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    return {"needs_topup": ledger_service.needs_topup(night)}


@router.post("/{night_id}/settlement/execute")
async def execute_settlement(
    night_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """
    Execute the settlement: attempt a Bunq payment for each participant's refund,
    record POOL_REFUND ledger entries, and mark the night out as DONE.
    """
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")

    settlement = ledger_service.compute_settlement(db, night)
    results = []

    for pdata in settlement["participants"]:
        refund_cents = pdata["refund_from_pool_cents"]
        participant = db.get(models.Participant, pdata["participant_id"])
        if not participant:
            continue

        if refund_cents <= 0:
            results.append({"name": pdata["name"], "status": "no_refund", "amount_cents": 0})
            continue

        try:
            # Use discovered account if available, else night's stored pool account
            from_account = str(
                _bunq_context.get("account_id") or night.bunq_pool_account_id or ""
            )
            # PSP-compliant: attempt draft payment first; fall back to direct payment.
            try:
                payment_id = await create_draft_payment(
                    to_iban=participant.bunq_monetary_account_id or "",
                    to_name=participant.name,
                    amount_cents=refund_cents,
                    description=f"Night out refund – {night.title}",
                    from_account_id=from_account,
                )
                payment_type = "draft"
                status = "draft_pending"
            except Exception as draft_exc:
                log.warning(
                    "Draft payment failed for %s (%s) — falling back to direct payment",
                    participant.name, draft_exc,
                )
                payment_id = await bunq_client.make_payment(
                    from_account_id=from_account,
                    to_iban=participant.bunq_monetary_account_id or "",
                    to_name=participant.name,
                    amount_cents=refund_cents,
                    description=f"Night out refund – {night.title}",
                )
                payment_type = "direct"
                status = "paid"

            idem_key = f"settlement_refund_{night_id}_{participant.id}"
            existing = db.query(models.LedgerEntry).filter_by(idempotency_key=idem_key).first()
            if not existing:
                ledger_service.record_pool_spend(
                    db, night, refund_cents,
                    f"Settlement refund to {participant.name}",
                    bunq_payment_id=payment_id,
                )
            results.append({
                "name": pdata["name"],
                "status": status,
                "type": payment_type,
                "payment_id": payment_id,
                "amount_cents": refund_cents,
            })
        except Exception as exc:
            log.warning("Settlement payment failed for %s: %s", participant.name, exc)
            results.append({
                "name": pdata["name"],
                "status": "failed",
                "error": str(exc),
                "amount_cents": refund_cents,
            })

    night.status = models.NightOutStatus.DONE
    db.commit()

    # Notify participants of their settlement result
    paid_by_name = {
        r["name"]: r.get("amount_cents", 0)
        for r in results if r["status"] in ("paid", "draft_pending")
    }
    notify_list = [
        {
            "name": p.name,
            "email": p.email,
            "net_cents": paid_by_name.get(p.name, 0),
        }
        for p in night.participants
        if p.status != models.ParticipantStatus.WITHDRAWN
    ]
    night_url = f"{settings.frontend_url}/night/{night_id}"
    background_tasks.add_task(
        notification_service.notify_settlement_complete,
        notify_list,
        night.title,
        night_url,
    )

    return {
        "status": "settlement_executed",
        "night_status": "done",
        "results": results,
        "total_refunded_cents": sum(
            r["amount_cents"] for r in results if r["status"] in ("paid", "draft_pending")
        ),
    }
