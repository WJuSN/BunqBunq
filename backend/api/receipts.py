import logging
import os
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

import models
import schemas
from config import settings
from database import get_db
from services import agent_service, voice_service

router = APIRouter(prefix="/api/night-outs", tags=["receipts"])
log = logging.getLogger(__name__)

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


def _aws_kwargs() -> dict:
    kwargs: dict = {"region_name": settings.aws_default_region}
    if settings.aws_access_key_id:
        kwargs["aws_access_key_id"] = settings.aws_access_key_id
        kwargs["aws_secret_access_key"] = settings.aws_secret_access_key
    if settings.aws_session_token:
        kwargs["aws_session_token"] = settings.aws_session_token
    return kwargs


def _get_s3_client():
    """Return boto3 S3 client if credentials are configured, else None."""
    if not settings.aws_s3_enabled:
        return None
    try:
        import boto3
        return boto3.client("s3", **_aws_kwargs())
    except Exception as exc:
        log.warning("Could not create S3 client: %s", exc)
        return None


def _ocr_with_textract(content: bytes) -> str | None:
    """Extract text from image bytes using AWS Textract DetectDocumentText."""
    if not settings.aws_s3_enabled:
        return None
    try:
        import boto3
        textract = boto3.client("textract", **_aws_kwargs())
        resp = textract.detect_document_text(Document={"Bytes": content})
        lines = [
            b["Text"]
            for b in resp.get("Blocks", [])
            if b.get("BlockType") == "LINE"
        ]
        if lines:
            log.info("Textract extracted %d lines from receipt image", len(lines))
            return "\n".join(lines)
        return None
    except Exception as exc:
        log.warning("Textract OCR failed: %s", exc)
        return None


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
    content = await file.read()

    # Try S3 upload first, fall back to local storage
    s3_client = _get_s3_client()
    if s3_client:
        try:
            s3_key = f"receipts/{night_id}/{filename}"
            s3_client.put_object(
                Bucket=settings.aws_s3_bucket,
                Key=s3_key,
                Body=content,
                ContentType=file.content_type or "application/octet-stream",
            )
            file_path = f"s3://{settings.aws_s3_bucket}/{s3_key}"
            log.info("Uploaded receipt to S3: %s", file_path)
        except Exception as exc:
            log.warning("S3 upload failed: %s — falling back to local storage", exc)
            file_path = str(UPLOAD_DIR / filename)
            with open(file_path, "wb") as f:
                f.write(content)
    else:
        # Local storage fallback
        file_path = str(UPLOAD_DIR / filename)
        with open(file_path, "wb") as f:
            f.write(content)
        log.info("Saved receipt locally: %s", file_path)

    # For text files use content directly; for images try Textract then fall back to mock
    content_type = file.content_type or ""
    if content_type.startswith("text/") or (file.filename or "").endswith(".txt"):
        try:
            ocr_text = content.decode("utf-8")
        except Exception:
            ocr_text = content.decode("latin-1", errors="replace")
    else:
        ocr_text = _ocr_with_textract(content) or (
            f"Receipt: {file.filename}\n"
            "--------------------------------\n"
            "2x Draft beer          €8.00\n"
            "1x Cocktail            €12.00\n"
            "3x Soft drink          €9.00\n"
            "1x Bar snacks          €6.00\n"
            "--------------------------------\n"
            "SUBTOTAL               €35.00\n"
            "Service charge (10%)    €3.50\n"
            "TOTAL                  €38.50\n"
        )

    receipt = models.Receipt(
        night_out_id=night_id,
        uploaded_by=uploaded_by,
        filename=file.filename or filename,
        file_path=file_path,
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


@router.post("/{night_id}/receipts/{receipt_id}/audio")
async def get_receipt_audio(
    night_id: str,
    receipt_id: str,
    db: Session = Depends(get_db),
):
    receipt = db.get(models.Receipt, receipt_id)
    if not receipt or receipt.night_out_id != night_id:
        raise HTTPException(404, "Receipt not found")

    # Derive speakable text from parsed receipt data
    receipt_data = {
        "total_cents": receipt.total_cents,
        "line_items": receipt.line_items or [],
    }

    night = db.get(models.NightOut, night_id)
    participant_names: list[str] = []
    if night:
        participant_names = [
            p.name for p in night.participants
            if p.status not in ("withdrawn",)
        ]

    speakable = await agent_service.generate_receipt_speakable_text(receipt_data, participant_names)
    result = await voice_service.synthesize_speech(speakable)
    result["summary_text"] = result.get("summary_text", speakable)
    return result
