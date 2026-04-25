"""
Tests for webhook processing logic in api/webhooks.py.

Tests cover:
- Correct inflow recording for valid payloads
- Graceful handling of missing night_out_id in description
- Graceful handling of unknown night out
- Idempotency key format (ensuring same payment → same key → DB-level dedup)
"""

import pytest
from unittest.mock import MagicMock, patch, call
from types import SimpleNamespace

from api.webhooks import _process_webhook_payload
from tests.conftest import make_night, make_participant


# ── Payload builders ──────────────────────────────────────────────────────────

# A valid hex UUID — must match the regex [a-f0-9-]+ used in _process_webhook_payload
NIGHT_ID = "aabb1122-aabb-aabb-aabb-aabbccddeeff"


def _payment_payload(
    payment_id: str = "pay_001",
    description: str | None = None,
    amount: str = "20.00",
) -> dict:
    if description is None:
        description = f"nightout:{NIGHT_ID} alice contribution"
    return {
        "NotificationUrl": {
            "object": {
                "Payment": {
                    "id": payment_id,
                    "description": description,
                    "amount": {"value": amount, "currency": "EUR"},
                }
            }
        }
    }


# ── Helper: build a mock DB that returns a night with one participant ─────────

def _mock_db_with_night(night_id: str = NIGHT_ID, participant_name: str = "alice"):
    participant = MagicMock()
    participant.id = "p-1"
    participant.name = participant_name

    night = MagicMock()
    night.id = night_id
    night.participants = [participant]

    db = MagicMock()
    db.get.return_value = night
    return db, night, participant


# ── Tests ─────────────────────────────────────────────────────────────────────

class TestProcessWebhookPayload:
    def test_valid_payload_calls_record_inflow(self):
        db, night, participant = _mock_db_with_night()

        with patch("api.webhooks.SessionLocal", return_value=db), \
             patch("api.webhooks.ledger_service.record_pool_inflow") as mock_inflow:
            _process_webhook_payload(_payment_payload(amount="20.00"))

        mock_inflow.assert_called_once()
        kwargs = mock_inflow.call_args.kwargs
        assert kwargs["amount_cents"] == 2000   # €20.00 → 2000 cents
        assert kwargs["night_out"] is night
        assert kwargs["participant"] is participant

    def test_idempotency_key_derived_from_payment_id(self):
        db, _, _ = _mock_db_with_night()

        with patch("api.webhooks.SessionLocal", return_value=db), \
             patch("api.webhooks.ledger_service.record_pool_inflow") as mock_inflow:
            _process_webhook_payload(_payment_payload(payment_id="pay_xyz"))

        key = mock_inflow.call_args.kwargs["idempotency_key"]
        assert key == "bunq_payment_pay_xyz"

    def test_same_payment_id_produces_same_idempotency_key(self):
        """Calling twice with the same payment produces the same key → DB deduplication fires."""
        db, _, _ = _mock_db_with_night()

        with patch("api.webhooks.SessionLocal", return_value=db), \
             patch("api.webhooks.ledger_service.record_pool_inflow") as mock_inflow:
            _process_webhook_payload(_payment_payload(payment_id="pay_dup"))
            _process_webhook_payload(_payment_payload(payment_id="pay_dup"))

        assert mock_inflow.call_count == 2
        key1 = mock_inflow.call_args_list[0].kwargs["idempotency_key"]
        key2 = mock_inflow.call_args_list[1].kwargs["idempotency_key"]
        assert key1 == key2  # same key → record_pool_inflow deduplicates at DB level

    def test_missing_night_id_in_description_does_nothing(self):
        db = MagicMock()

        with patch("api.webhooks.SessionLocal", return_value=db), \
             patch("api.webhooks.ledger_service.record_pool_inflow") as mock_inflow:
            _process_webhook_payload(
                _payment_payload(description="no identifier in here")
            )

        mock_inflow.assert_not_called()

    def test_unknown_night_out_does_nothing(self):
        db = MagicMock()
        db.get.return_value = None  # Night not found

        with patch("api.webhooks.SessionLocal", return_value=db), \
             patch("api.webhooks.ledger_service.record_pool_inflow") as mock_inflow:
            _process_webhook_payload(_payment_payload())

        mock_inflow.assert_not_called()

    def test_no_matching_participant_does_nothing(self):
        participant = MagicMock()
        participant.name = "bob"  # doesn't match "alice" in the description

        night = MagicMock()
        night.id = NIGHT_ID
        night.participants = [participant]

        db = MagicMock()
        db.get.return_value = night

        with patch("api.webhooks.SessionLocal", return_value=db), \
             patch("api.webhooks.ledger_service.record_pool_inflow") as mock_inflow:
            _process_webhook_payload(
                _payment_payload(description="nightout:night-1 Alice paid")
            )

        mock_inflow.assert_not_called()

    def test_missing_payment_block_does_nothing(self):
        db = MagicMock()

        with patch("api.webhooks.SessionLocal", return_value=db), \
             patch("api.webhooks.ledger_service.record_pool_inflow") as mock_inflow:
            _process_webhook_payload({"NotificationUrl": {"object": {}}})

        mock_inflow.assert_not_called()

    def test_fractional_euro_amounts_converted_to_cents(self):
        db, _, _ = _mock_db_with_night()

        with patch("api.webhooks.SessionLocal", return_value=db), \
             patch("api.webhooks.ledger_service.record_pool_inflow") as mock_inflow:
            _process_webhook_payload(_payment_payload(amount="15.50"))

        assert mock_inflow.call_args.kwargs["amount_cents"] == 1550

    def test_db_session_always_closed(self):
        db = MagicMock()

        with patch("api.webhooks.SessionLocal", return_value=db):
            _process_webhook_payload(_payment_payload(description="no night id"))

        db.close.assert_called_once()

    def test_db_closed_even_on_unexpected_error(self):
        db = MagicMock()
        db.get.side_effect = RuntimeError("DB exploded")

        with patch("api.webhooks.SessionLocal", return_value=db):
            # Should not raise — exceptions are swallowed
            _process_webhook_payload(_payment_payload())

        db.close.assert_called_once()
