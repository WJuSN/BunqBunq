"""
Unit tests for services/ledger_service.py.

All tests use SimpleNamespace objects (no real DB connection required).
The mock_db fixture stubs out SQLAlchemy's query/commit/add/refresh calls.
"""

import pytest
from unittest.mock import MagicMock, call
from types import SimpleNamespace

from services import ledger_service
from models import LedgerEntryType, ParticipantStatus
from tests.conftest import make_night, make_participant, make_spend_entry


# ── record_pool_inflow ────────────────────────────────────────────────────────

class TestRecordPoolInflow:
    def test_increments_pool_balance_and_contribution(self, mock_db):
        night = make_night(pool_balance_cents=1000)
        participant = make_participant(contributed_cents=500)

        entry = ledger_service.record_pool_inflow(
            db=mock_db,
            night_out=night,
            participant=participant,
            amount_cents=300,
        )

        assert night.pool_balance_cents == 1300
        assert participant.contributed_cents == 800
        assert entry.amount_cents == 300
        assert entry.entry_type == LedgerEntryType.POOL_INFLOW

    def test_idempotent_returns_existing_without_mutating(self, mock_db):
        existing = SimpleNamespace(amount_cents=300, entry_type=LedgerEntryType.POOL_INFLOW)
        mock_db.query.return_value.filter_by.return_value.first.return_value = existing

        night = make_night(pool_balance_cents=1000)
        participant = make_participant(contributed_cents=500)

        result = ledger_service.record_pool_inflow(
            db=mock_db,
            night_out=night,
            participant=participant,
            amount_cents=300,
            idempotency_key="idem_123",
        )

        assert result is existing
        assert night.pool_balance_cents == 1000      # unchanged
        assert participant.contributed_cents == 500  # unchanged
        mock_db.add.assert_not_called()

    def test_no_idempotency_key_always_records(self, mock_db):
        night = make_night(pool_balance_cents=0)
        participant = make_participant(contributed_cents=0)

        ledger_service.record_pool_inflow(
            db=mock_db, night_out=night, participant=participant, amount_cents=100
        )
        ledger_service.record_pool_inflow(
            db=mock_db, night_out=night, participant=participant, amount_cents=100
        )

        assert night.pool_balance_cents == 200
        assert participant.contributed_cents == 200

    def test_idempotency_key_stored_on_entry(self, mock_db):
        night = make_night()
        participant = make_participant()

        entry = ledger_service.record_pool_inflow(
            db=mock_db,
            night_out=night,
            participant=participant,
            amount_cents=500,
            idempotency_key="unique_key_xyz",
        )

        assert entry.idempotency_key == "unique_key_xyz"

    def test_bunq_payment_id_stored_on_entry(self, mock_db):
        night = make_night()
        participant = make_participant()

        entry = ledger_service.record_pool_inflow(
            db=mock_db,
            night_out=night,
            participant=participant,
            amount_cents=1000,
            bunq_payment_id="bunq_pay_abc",
        )

        assert entry.bunq_payment_id == "bunq_pay_abc"


# ── record_pool_spend ─────────────────────────────────────────────────────────

class TestRecordPoolSpend:
    def test_decrements_pool_balance(self, mock_db):
        night = make_night(pool_balance_cents=5000)

        entry = ledger_service.record_pool_spend(
            db=mock_db,
            night_out=night,
            amount_cents=1500,
            description="Dinner at restaurant",
        )

        assert night.pool_balance_cents == 3500
        assert entry.amount_cents == 1500
        assert entry.entry_type == LedgerEntryType.POOL_SPEND
        assert entry.description == "Dinner at restaurant"

    def test_pool_can_go_negative(self, mock_db):
        night = make_night(pool_balance_cents=100)

        ledger_service.record_pool_spend(
            db=mock_db, night_out=night, amount_cents=200, description="Overspend"
        )

        assert night.pool_balance_cents == -100


# ── set_participant_buffer ────────────────────────────────────────────────────

class TestSetParticipantBuffer:
    def test_buffer_is_percentage_of_target(self, mock_db):
        night = make_night(target_contribution_cents=2000)
        participant = make_participant(buffer_pct=10.0)

        cents = ledger_service.set_participant_buffer(mock_db, participant, night)

        # 10% of 2000 = 200
        assert cents == 200
        assert participant.pending_buffer_cents == 200

    def test_zero_buffer_pct(self, mock_db):
        night = make_night(target_contribution_cents=2000)
        participant = make_participant(buffer_pct=0.0)

        cents = ledger_service.set_participant_buffer(mock_db, participant, night)

        assert cents == 0
        assert participant.pending_buffer_cents == 0

    def test_buffer_truncates_to_int(self, mock_db):
        night = make_night(target_contribution_cents=1000)
        participant = make_participant(buffer_pct=12.5)

        cents = ledger_service.set_participant_buffer(mock_db, participant, night)

        # 12.5% of 1000 = 125
        assert cents == 125


# ── compute_settlement ────────────────────────────────────────────────────────

class TestComputeSettlement:
    def _make_night_with_participants(self, pool_balance_cents, *participant_kwargs):
        participants = [
            make_participant(id=f"p-{i}", name=f"Person{i}", **kw)
            for i, kw in enumerate(participant_kwargs)
        ]
        return make_night(pool_balance_cents=pool_balance_cents, participants=participants)

    def test_equal_refund_split_among_active(self, mock_db):
        night = self._make_night_with_participants(
            2000,
            {"status": ParticipantStatus.JOINED, "contributed_cents": 2000},
            {"status": ParticipantStatus.JOINED, "contributed_cents": 2000},
        )
        mock_db.query.return_value.filter_by.return_value.all.return_value = []

        result = ledger_service.compute_settlement(mock_db, night)

        assert result["pool_balance_cents"] == 2000
        assert result["total_spent_cents"] == 0
        assert result["per_person_refund_cents"] == 1000  # 2000 // 2
        assert len(result["participants"]) == 2

    def test_spend_recorded_in_total(self, mock_db):
        night = self._make_night_with_participants(
            3000,
            {"status": ParticipantStatus.JOINED, "contributed_cents": 2000},
            {"status": ParticipantStatus.JOINED, "contributed_cents": 2000},
        )
        mock_db.query.return_value.filter_by.return_value.all.return_value = [
            make_spend_entry(amount_cents=1000),
        ]

        result = ledger_service.compute_settlement(mock_db, night)

        assert result["total_spent_cents"] == 1000
        assert result["per_person_refund_cents"] == 1500  # 3000 // 2

    def test_withdrawn_participants_excluded(self, mock_db):
        from models import ParticipantStatus
        night = self._make_night_with_participants(
            2000,
            {"status": ParticipantStatus.JOINED, "contributed_cents": 2000},
            {"status": ParticipantStatus.WITHDRAWN, "contributed_cents": 2000},
        )
        mock_db.query.return_value.filter_by.return_value.all.return_value = []

        result = ledger_service.compute_settlement(mock_db, night)

        # Only 1 active participant
        assert result["per_person_refund_cents"] == 2000  # 2000 // 1
        assert len(result["participants"]) == 1

    def test_no_active_participants_does_not_divide_by_zero(self, mock_db):
        night = make_night(pool_balance_cents=1000, participants=[])
        mock_db.query.return_value.filter_by.return_value.all.return_value = []

        result = ledger_service.compute_settlement(mock_db, night)

        # n defaults to 1 when no active participants
        assert result["per_person_refund_cents"] == 1000
        assert result["participants"] == []

    def test_line_items_included_from_spend_entries(self, mock_db):
        night = make_night(pool_balance_cents=0, participants=[])
        spend = make_spend_entry(amount_cents=500, description="Club entry")
        mock_db.query.return_value.filter_by.return_value.all.return_value = [spend]

        result = ledger_service.compute_settlement(mock_db, night)

        assert len(result["line_items"]) == 1
        assert result["line_items"][0]["description"] == "Club entry"
        assert result["line_items"][0]["amount_cents"] == 500

    def test_negative_pool_balance_surplus_clamped_to_zero(self, mock_db):
        night = make_night(pool_balance_cents=-100, participants=[])
        mock_db.query.return_value.filter_by.return_value.all.return_value = []

        result = ledger_service.compute_settlement(mock_db, night)

        assert result["surplus_cents"] == 0
        assert result["per_person_refund_cents"] == 0


# ── needs_topup ───────────────────────────────────────────────────────────────

class TestNeedsTopup:
    def test_true_when_balance_below_threshold(self):
        night = make_night(pool_balance_cents=400, low_balance_threshold_cents=500)
        assert ledger_service.needs_topup(night) is True

    def test_false_when_balance_equals_threshold(self):
        night = make_night(pool_balance_cents=500, low_balance_threshold_cents=500)
        assert ledger_service.needs_topup(night) is False

    def test_false_when_balance_above_threshold(self):
        night = make_night(pool_balance_cents=1000, low_balance_threshold_cents=500)
        assert ledger_service.needs_topup(night) is False

    def test_true_when_balance_is_zero(self):
        night = make_night(pool_balance_cents=0, low_balance_threshold_cents=500)
        assert ledger_service.needs_topup(night) is True
