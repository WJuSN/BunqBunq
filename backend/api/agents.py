from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from config import settings
from database import get_db
from services import agent_service

router = APIRouter(prefix="/api/night-outs", tags=["agents"])


@router.post("/{night_id}/plan", status_code=200)
async def generate_plan(
    night_id: str,
    body: schemas.PlanRequest,
    db: Session = Depends(get_db),
):
    if not settings.anthropic_api_key:
        raise HTTPException(503, "ANTHROPIC_API_KEY not configured")

    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")

    participants = (
        db.query(models.Participant)
        .filter(
            models.Participant.night_out_id == night_id,
            models.Participant.status.in_(
                [models.ParticipantStatus.JOINED, models.ParticipantStatus.CONFIRMED]
            ),
        )
        .all()
    )

    prefs = [
        {"name": p.name, "preferences": p.preferences or {}}
        for p in participants
    ]

    plan = await agent_service.generate_plan(
        night_out_title=night.title,
        city=body.city,
        preferences=prefs,
        budget_per_person_cents=night.target_contribution_cents,
        date=body.date,
        extra_notes=body.extra_notes,
    )

    night.plan_json = plan
    night.plan_version += 1
    night.status = models.NightOutStatus.AWAITING_CONFIRM
    db.commit()

    return {"plan": plan, "version": night.plan_version}


@router.get("/{night_id}/plan")
def get_plan(night_id: str, db: Session = Depends(get_db)):
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")
    return {"plan": night.plan_json, "version": night.plan_version}
