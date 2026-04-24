import os
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

import models
import schemas
from config import settings
from database import get_db
from services import agent_service

router = APIRouter(prefix="/api/night-outs", tags=["receipts"])

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


@router.post("/{night_id}/receipts", response_model=schemas.ReceiptRead, status_code=201)
async def upload_receipt(
    night_id: str,
    uploaded_by: str = Form(...),
    total_cents: int = Form(0),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")

    ext = Path(file.filename or "receipt.jpg").suffix
    filename = f"{uuid.uuid4()}{ext}"
    file_path = UPLOAD_DIR / filename

    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)

    # Simple OCR mock: use filename/size as placeholder text
    ocr_text = f"[Receipt image: {file.filename}, {len(content)} bytes]"

    receipt = models.Receipt(
        night_out_id=night_id,
        uploaded_by=uploaded_by,
        filename=file.filename or filename,
        file_path=str(file_path),
        total_cents=total_cents,
        ocr_text=ocr_text,
    )
    db.add(receipt)
    db.commit()
    db.refresh(receipt)
    return receipt


@router.get("/{night_id}/receipts", response_model=list[schemas.ReceiptRead])
def list_receipts(night_id: str, db: Session = Depends(get_db)):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    return (
        db.query(models.Receipt)
        .filter_by(night_out_id=night_id)
        .order_by(models.Receipt.created_at.desc())
        .all()
    )


@router.patch("/{night_id}/receipts/{receipt_id}", response_model=schemas.ReceiptRead)
async def tag_receipt(
    night_id: str,
    receipt_id: str,
    body: schemas.ReceiptTag,
    db: Session = Depends(get_db),
):
    receipt = db.get(models.Receipt, receipt_id)
    if not receipt or receipt.night_out_id != night_id:
        raise HTTPException(404, "Receipt not found")

    receipt.line_items = body.line_items
    receipt.tagged_participants = body.tagged_participants
    if body.total_cents:
        receipt.total_cents = body.total_cents

    db.commit()
    db.refresh(receipt)
    return receipt


@router.post("/{night_id}/receipts/{receipt_id}/parse")
async def parse_receipt_ai(
    night_id: str,
    receipt_id: str,
    db: Session = Depends(get_db),
):
    if not settings.anthropic_api_key:
        raise HTTPException(503, "ANTHROPIC_API_KEY not configured")

    receipt = db.get(models.Receipt, receipt_id)
    if not receipt or receipt.night_out_id != night_id:
        raise HTTPException(404, "Receipt not found")

    night = db.get(models.NightOut, night_id)
    participants = [p.name for p in night.participants if p.status != "withdrawn"]

    result = await agent_service.parse_receipt_with_agent(
        ocr_text=receipt.ocr_text or "",
        participant_names=participants,
    )

    receipt.line_items = result.get("line_items", [])
    db.commit()

    return result
