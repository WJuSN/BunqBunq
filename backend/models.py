import uuid
from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import (
    BigInteger, Boolean, DateTime, Enum, ForeignKey,
    Integer, Numeric, String, Text, func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


def _uuid():
    return str(uuid.uuid4())


class NightOutStatus(str, PyEnum):
    DRAFT = "draft"
    COLLECTING = "collecting"
    PLANNING = "planning"
    AWAITING_CONFIRM = "awaiting_confirm"
    CONFIRMED = "confirmed"
    LIVE = "live"
    SETTLING = "settling"
    DONE = "done"


class ParticipantStatus(str, PyEnum):
    INVITED = "invited"
    BALANCE_BLOCKED = "balance_blocked"
    JOINED = "joined"
    CONFIRMED = "confirmed"
    WITHDRAWN = "withdrawn"


class LedgerEntryType(str, PyEnum):
    POOL_INFLOW = "pool_inflow"
    POOL_SPEND = "pool_spend"
    POOL_TOPUP = "pool_topup"
    POOL_REFUND = "pool_refund"
    BUFFER_HOLD = "buffer_hold"
    BUFFER_RELEASE = "buffer_release"
    BUFFER_ABSORB = "buffer_absorb"


class NightOut(Base):
    __tablename__ = "night_outs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    title: Mapped[str] = mapped_column(String(200))
    organiser_id: Mapped[str] = mapped_column(String(100))
    organiser_name: Mapped[str] = mapped_column(String(200))

    status: Mapped[NightOutStatus] = mapped_column(
        Enum(NightOutStatus), default=NightOutStatus.DRAFT
    )

    target_contribution_cents: Mapped[int] = mapped_column(Integer, default=2000)
    low_balance_threshold_cents: Mapped[int] = mapped_column(Integer, default=500)
    min_join_balance_cents: Mapped[int] = mapped_column(Integer, default=2000)
    confirmation_quorum: Mapped[float] = mapped_column(Numeric(3, 2), default=0.67)

    date_window_start: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    date_window_end: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    pool_balance_cents: Mapped[int] = mapped_column(Integer, default=0)
    bunq_pool_account_id: Mapped[str | None] = mapped_column(String, nullable=True)
    bunq_me_tab_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    plan_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    plan_version: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )

    participants: Mapped[list["Participant"]] = relationship(
        back_populates="night_out", cascade="all, delete-orphan"
    )
    ledger_entries: Mapped[list["LedgerEntry"]] = relationship(
        back_populates="night_out", cascade="all, delete-orphan"
    )
    receipts: Mapped[list["Receipt"]] = relationship(
        back_populates="night_out", cascade="all, delete-orphan"
    )
    reservations: Mapped[list["Reservation"]] = relationship(
        back_populates="night_out", cascade="all, delete-orphan"
    )
    chat_messages: Mapped[list["ChatMessage"]] = relationship(
        back_populates="night_out", cascade="all, delete-orphan"
    )


class Participant(Base):
    __tablename__ = "participants"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    night_out_id: Mapped[str] = mapped_column(ForeignKey("night_outs.id"))
    user_id: Mapped[str] = mapped_column(String(100))
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(String(200), nullable=True)

    status: Mapped[ParticipantStatus] = mapped_column(
        Enum(ParticipantStatus), default=ParticipantStatus.INVITED
    )

    bunq_me_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    bunq_monetary_account_id: Mapped[str | None] = mapped_column(String, nullable=True)
    bunq_balance_cents: Mapped[int | None] = mapped_column(Integer, nullable=True)
    bunq_balance_checked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    contributed_cents: Mapped[int] = mapped_column(Integer, default=0)

    buffer_pct: Mapped[float] = mapped_column(Numeric(5, 2), default=10.0)
    pending_buffer_cents: Mapped[int] = mapped_column(Integer, default=0)

    preferences: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    night_out: Mapped["NightOut"] = relationship(back_populates="participants")


class LedgerEntry(Base):
    __tablename__ = "ledger_entries"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    night_out_id: Mapped[str] = mapped_column(ForeignKey("night_outs.id"))
    participant_id: Mapped[str | None] = mapped_column(
        ForeignKey("participants.id"), nullable=True
    )

    entry_type: Mapped[LedgerEntryType] = mapped_column(Enum(LedgerEntryType))
    amount_cents: Mapped[int] = mapped_column(Integer)
    description: Mapped[str] = mapped_column(String(500), default="")

    bunq_payment_id: Mapped[str | None] = mapped_column(String, nullable=True)
    idempotency_key: Mapped[str | None] = mapped_column(
        String, nullable=True, unique=True
    )

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    night_out: Mapped["NightOut"] = relationship(back_populates="ledger_entries")


class ReservationStatus(str, PyEnum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class Reservation(Base):
    __tablename__ = "reservations"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    night_out_id: Mapped[str] = mapped_column(ForeignKey("night_outs.id"))

    event_order: Mapped[int] = mapped_column(Integer)
    venue_name: Mapped[str] = mapped_column(String(200))
    venue_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    address: Mapped[str | None] = mapped_column(String(500), nullable=True)

    status: Mapped[ReservationStatus] = mapped_column(
        Enum(ReservationStatus), default=ReservationStatus.PENDING
    )

    confirmation_number: Mapped[str | None] = mapped_column(String(200), nullable=True)
    booking_method: Mapped[str | None] = mapped_column(String(100), nullable=True)
    agent_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    booking_links: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    party_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reservation_time: Mapped[str | None] = mapped_column(String(50), nullable=True)
    reservation_date: Mapped[str | None] = mapped_column(String(50), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    night_out: Mapped["NightOut"] = relationship(back_populates="reservations")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    night_out_id: Mapped[str] = mapped_column(ForeignKey("night_outs.id"))
    sender_name: Mapped[str] = mapped_column(String(200))
    sender_type: Mapped[str] = mapped_column(String(20), default="user")  # "user" | "agent"
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    night_out: Mapped["NightOut"] = relationship(back_populates="chat_messages")


class Receipt(Base):
    __tablename__ = "receipts"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    night_out_id: Mapped[str] = mapped_column(ForeignKey("night_outs.id"))
    uploaded_by: Mapped[str] = mapped_column(String(100))

    filename: Mapped[str] = mapped_column(String(500))
    file_path: Mapped[str] = mapped_column(String(1000))
    total_cents: Mapped[int] = mapped_column(Integer, default=0)

    ocr_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    line_items: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    tagged_participants: Mapped[list | None] = mapped_column(JSONB, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    night_out: Mapped["NightOut"] = relationship(back_populates="receipts")
