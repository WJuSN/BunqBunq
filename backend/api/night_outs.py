from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db
from services import ledger_service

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
