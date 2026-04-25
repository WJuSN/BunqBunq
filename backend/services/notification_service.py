"""
In-app notification stubs.

SES is not available — all events are surfaced as in-app Sonner toasts
on the frontend. These server-side functions just log so nothing breaks.
"""

import logging

log = logging.getLogger(__name__)


async def notify_participant_joined(
    organiser_email: str | None,
    organiser_name: str,
    participant_name: str,
    night_title: str,
    night_url: str,
) -> None:
    log.info("notify_participant_joined: %s joined %s (organiser=%s)", participant_name, night_title, organiser_name)


async def notify_plan_ready(
    participants: list[dict],
    night_title: str,
    plan_city: str,
    night_url: str,
) -> None:
    names = [p.get("name", "?") for p in participants]
    log.info("notify_plan_ready: %s in %s — participants: %s", night_title, plan_city, names)


async def notify_pool_topup_needed(
    participants: list[dict],
    night_title: str,
    pool_balance_cents: int,
    threshold_cents: int,
    night_url: str,
) -> None:
    log.info(
        "notify_pool_topup_needed: %s — balance %d < threshold %d",
        night_title, pool_balance_cents, threshold_cents,
    )


async def notify_settlement_complete(
    participants: list[dict],
    night_title: str,
    night_url: str,
) -> None:
    names = [p.get("name", "?") for p in participants]
    log.info("notify_settlement_complete: %s — %s", night_title, names)
