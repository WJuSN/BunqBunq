from __future__ import annotations
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


# ── Night Out ─────────────────────────────────────────────────────────────────

class NightOutCreate(BaseModel):
    title: str
    organiser_name: str
    organiser_id: str = "anonymous"
    target_contribution_cents: int = 2000
    low_balance_threshold_cents: int = 500
    min_join_balance_cents: int = 2000
    confirmation_quorum: float = 0.67
    date_window_start: datetime | None = None
    date_window_end: datetime | None = None


class NightOutRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    organiser_id: str
    organiser_name: str
    status: str
    target_contribution_cents: int
    low_balance_threshold_cents: int
    min_join_balance_cents: int
    confirmation_quorum: float
    pool_balance_cents: int
    plan_json: Any | None
    plan_version: int
    date_window_start: datetime | None
    date_window_end: datetime | None
    created_at: datetime
    participants: list[ParticipantRead] = []


class NightOutPatch(BaseModel):
    status: str | None = None
    title: str | None = None


# ── Participant ───────────────────────────────────────────────────────────────

class ParticipantJoin(BaseModel):
    user_id: str
    name: str
    email: str | None = None
    bunq_monetary_account_id: str | None = None
    preferences: dict[str, Any] | None = None


class ParticipantRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    name: str
    email: str | None
    status: str
    bunq_me_url: str | None
    bunq_monetary_account_id: str | None  # IBAN or account ID for settlement
    contributed_cents: int
    buffer_pct: float
    pending_buffer_cents: int
    preferences: Any | None


class ParticipantPatch(BaseModel):
    status: str | None = None
    preferences: dict[str, Any] | None = None


# ── Ledger ────────────────────────────────────────────────────────────────────

class LedgerEntryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    entry_type: str
    amount_cents: int
    description: str
    participant_id: str | None
    created_at: datetime


# ── Receipt ───────────────────────────────────────────────────────────────────

class ReceiptRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    uploaded_by: str
    filename: str
    total_cents: int
    ocr_text: str | None
    line_items: Any | None
    tagged_participants: Any | None
    created_at: datetime


class ReceiptTag(BaseModel):
    line_items: list[dict[str, Any]]
    tagged_participants: list[str]
    total_cents: int


# ── Agent ─────────────────────────────────────────────────────────────────────

class PlanRequest(BaseModel):
    city: str = "Amsterdam"
    date: str | None = None
    extra_notes: str | None = None


class EventAudioRequest(BaseModel):
    event_order: int


class SettlementRead(BaseModel):
    pool_balance_cents: int
    total_spent_cents: int
    surplus_cents: int
    per_person_refund_cents: int
    participants: list[dict[str, Any]]
    line_items: list[dict[str, Any]]
