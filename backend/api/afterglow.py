import logging

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_db
from services import data_analysis_agent as daa

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/afterglow", tags=["afterglow"])


def _privacy_from_query(
    hide_money: bool = Query(False),
    hide_names: bool = Query(False),
    private_mode: bool = Query(False),
    allow_duo: bool = Query(True),
) -> dict:
    return {
        "hide_money_amounts": hide_money,
        "hide_friend_names": hide_names,
        "private_mode": private_mode,
        "allow_relationship_style_cards": allow_duo,
    }


@router.get("/group/{night_id}/{year}")
async def group_afterglow(
    night_id: str,
    year: int,
    privacy: dict = Depends(_privacy_from_query),
    db: Session = Depends(get_db),
):
    return await daa.get_group_afterglow(db, night_id, year, privacy)


@router.get("/{year}")
async def personal_afterglow(
    year: int,
    user_id: str = Query("demo_arhan"),
    privacy: dict = Depends(_privacy_from_query),
    db: Session = Depends(get_db),
):
    return await daa.get_personal_afterglow(db, user_id, year, privacy)


@router.post("/{year}/generate")
async def generate_afterglow(
    year: int,
    user_id: str = Query("demo_arhan"),
    privacy: dict = Depends(_privacy_from_query),
    db: Session = Depends(get_db),
):
    """Force-regenerate Afterglow (refreshes AI captions)."""
    return await daa.get_personal_afterglow(db, user_id, year, privacy)
