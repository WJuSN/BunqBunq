import logging
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from config import settings
from database import get_db
from services.agent_service import generate_reservation_request

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/night-outs", tags=["reservations"])


def _booking_links(venue_name: str, city: str) -> dict:
    name_q = quote(venue_name)
    combined_q = quote(f"{venue_name} {city}")
    reservation_q = quote(f"{venue_name} {city} reservation")
    return {
        "opentable": f"https://www.opentable.com/s/?query={name_q}",
        "thefork": f"https://www.thefork.com/search?q={name_q}",
        "google": f"https://www.google.com/search?q={reservation_q}",
        "maps": f"https://www.google.com/maps/search/{combined_q}",
    }


@router.get("/{night_id}/reservations", response_model=list[schemas.ReservationRead])
def list_reservations(night_id: str, db: Session = Depends(get_db)):
    return (
        db.query(models.Reservation)
        .filter_by(night_out_id=night_id)
        .order_by(models.Reservation.event_order)
        .all()
    )


@router.post("/{night_id}/reservations/sync", response_model=list[schemas.ReservationRead])
def sync_reservations(night_id: str, db: Session = Depends(get_db)):
    """
    Create a Reservation row for each event in the night's plan_json (idempotent).
    Call this once after the AI plan is generated.
    """
    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night not found")
    plan = night.plan_json
    if not plan or not plan.get("events"):
        raise HTTPException(400, "No plan available — generate a plan first")

    city = plan.get("city", "Amsterdam")
    existing_orders = {
        r.event_order
        for r in db.query(models.Reservation).filter_by(night_out_id=night_id).all()
    }

    for event in sorted(plan["events"], key=lambda e: e["order"]):
        if event["order"] in existing_orders:
            continue
        links = _booking_links(event["venue_name"], city)
        # Attach phone/website from plan if the agent included them
        if event.get("phone"):
            links["phone"] = event["phone"]
        if event.get("website"):
            links["website"] = event["website"]
        res = models.Reservation(
            night_out_id=night_id,
            event_order=event["order"],
            venue_name=event["venue_name"],
            venue_type=event.get("venue_type"),
            address=event.get("address"),
            reservation_time=event.get("time"),
            booking_links=links,
        )
        db.add(res)

    db.commit()
    return (
        db.query(models.Reservation)
        .filter_by(night_out_id=night_id)
        .order_by(models.Reservation.event_order)
        .all()
    )


@router.patch("/{night_id}/reservations/{res_id}", response_model=schemas.ReservationRead)
def update_reservation(
    night_id: str,
    res_id: str,
    body: schemas.ReservationPatch,
    db: Session = Depends(get_db),
):
    res = db.get(models.Reservation, res_id)
    if not res or res.night_out_id != night_id:
        raise HTTPException(404, "Reservation not found")

    if body.status is not None:
        res.status = body.status
    if body.confirmation_number is not None:
        res.confirmation_number = body.confirmation_number
    if body.booking_method is not None:
        res.booking_method = body.booking_method
    if body.party_size is not None:
        res.party_size = body.party_size
    if body.reservation_date is not None:
        res.reservation_date = body.reservation_date
    if body.notes is not None:
        res.notes = body.notes

    db.commit()
    db.refresh(res)
    return res


@router.post("/{night_id}/reservations/{res_id}/agent-message")
async def get_agent_message(
    night_id: str,
    res_id: str,
    db: Session = Depends(get_db),
):
    """Use Claude to draft a reservation request message for this venue."""
    if not settings.anthropic_api_key:
        raise HTTPException(503, "ANTHROPIC_API_KEY not configured")

    res = db.get(models.Reservation, res_id)
    if not res or res.night_out_id != night_id:
        raise HTTPException(404, "Reservation not found")

    night = db.get(models.NightOut, night_id)
    active_count = (
        db.query(models.Participant)
        .filter(
            models.Participant.night_out_id == night_id,
            models.Participant.status.in_([
                models.ParticipantStatus.JOINED,
                models.ParticipantStatus.CONFIRMED,
            ]),
        )
        .count()
    )
    party_size = res.party_size or max(active_count, 2)

    msg = await generate_reservation_request(
        venue_name=res.venue_name,
        venue_type=res.venue_type or "venue",
        address=res.address or "",
        party_size=party_size,
        date=res.reservation_date or "this Friday",
        time=res.reservation_time or "evening",
        organiser_name=night.organiser_name if night else "the group",
    )

    res.agent_message = msg
    if not res.booking_method:
        res.booking_method = "agent"
    db.commit()
    db.refresh(res)

    return {"message": msg, "reservation": schemas.ReservationRead.model_validate(res)}
