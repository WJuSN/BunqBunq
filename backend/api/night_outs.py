import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db
from services import ledger_service
from services.bunq_client import bunq_client, _bunq_context

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/night-outs", tags=["night-outs"])


@router.post("", response_model=schemas.NightOutRead, status_code=201)
def create_night_out(body: schemas.NightOutCreate, db: Session = Depends(get_db)):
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
    return night


@router.get("", response_model=list[schemas.NightOutRead])
def list_night_outs(db: Session = Depends(get_db)):
    return db.query(models.NightOut).order_by(models.NightOut.created_at.desc()).all()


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
async def execute_settlement(night_id: str, db: Session = Depends(get_db)):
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
            payment_id = await bunq_client.make_payment(
                from_account_id=from_account,
                to_iban=participant.bunq_monetary_account_id or "",
                to_name=participant.name,
                amount_cents=refund_cents,
                description=f"Night out refund – {night.title}",
            )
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
                "status": "paid",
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

    return {
        "status": "settlement_executed",
        "night_status": "done",
        "results": results,
        "total_refunded_cents": sum(r["amount_cents"] for r in results if r["status"] == "paid"),
    }
