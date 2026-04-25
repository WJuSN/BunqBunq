"""
Shared test fixtures. Adds backend/ to sys.path so that modules like
`models`, `services`, etc. can be imported without installation.
"""

import os
import sys
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

# Make the backend package importable from tests/
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import models  # noqa: E402 — must come after sys.path manipulation


@pytest.fixture
def mock_db():
    """Mock SQLAlchemy session with sensible query chain defaults."""
    db = MagicMock()
    db.query.return_value.filter_by.return_value.first.return_value = None
    db.query.return_value.filter_by.return_value.all.return_value = []
    db.query.return_value.filter.return_value.count.return_value = 0
    return db


# ── Factory helpers ───────────────────────────────────────────────────────────

def make_night(**kwargs) -> SimpleNamespace:
    defaults = dict(
        id="night-1",
        title="Test Night",
        pool_balance_cents=0,
        target_contribution_cents=2000,
        low_balance_threshold_cents=500,
        participants=[],
    )
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)


def make_participant(**kwargs) -> SimpleNamespace:
    defaults = dict(
        id="p-1",
        name="Alice",
        contributed_cents=0,
        buffer_pct=10.0,
        pending_buffer_cents=0,
        status=models.ParticipantStatus.JOINED,
    )
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)


def make_spend_entry(**kwargs) -> SimpleNamespace:
    defaults = dict(
        amount_cents=1000,
        description="Bar spend",
        created_at=datetime(2026, 1, 1),
    )
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)
