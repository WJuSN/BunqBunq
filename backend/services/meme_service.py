"""
Meme Agent — orchestrated through the Anthropic client.

Claude Haiku picks the best GIPHY search phrase for a financial event,
then we fetch a random matching GIF and return it.
"""
import logging
import random

import httpx

from config import settings
from services.agent_service import get_client

log = logging.getLogger(__name__)

GIPHY_SEARCH = "https://api.giphy.com/v1/gifs/search"

EVENT_DESCRIPTIONS: dict[str, str] = {
    "cash_in":     "Money was just received / credited into a bank account",
    "cash_out":    "Money was just spent / debited from a bank account",
    "low_balance": "Bank account balance is critically low — almost empty",
    "night_out":   "It is time to go out for the night with friends",
    "pool_inflow": "A friend just paid into the shared night-out money pool",
    "settlement":  "The night-out expenses have all been settled and paid back",
}


async def get_meme_for_event(
    event_type: str,
    context: dict | None = None,
) -> dict | None:
    """
    1. Ask Claude Haiku for a short GIPHY search phrase.
    2. Search GIPHY for matching GIFs.
    3. Return a randomly-chosen result.
    """
    context = context or {}
    event_desc = EVENT_DESCRIPTIONS.get(event_type, event_type.replace("_", " "))
    ctx_str = (
        ", ".join(f"{k}: {v}" for k, v in context.items()) if context else "none"
    )

    client = get_client()
    response = await client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=60,
        system=(
            "You are a meme curator. Given a financial event and optional context, "
            "reply with ONLY a 2–5 word GIPHY search phrase that will surface a "
            "funny, highly-relatable reaction GIF. "
            "No explanation, punctuation, or quotes — just the phrase."
        ),
        messages=[
            {
                "role": "user",
                "content": (
                    f"Financial event: {event_desc}.\n"
                    f"Context: {ctx_str}.\n"
                    "GIPHY search phrase:"
                ),
            }
        ],
    )

    query = response.content[0].text.strip().strip('"').strip("'")
    log.info("meme-agent | event=%s query=%r", event_type, query)

    async with httpx.AsyncClient() as http:
        r = await http.get(
            GIPHY_SEARCH,
            params={
                "api_key": settings.giphy_api_key,
                "q": query,
                "limit": 15,
                "rating": "pg-13",
                "lang": "en",
            },
            timeout=10,
        )
        r.raise_for_status()
        data = r.json()

    gifs = data.get("data", [])
    if not gifs:
        log.warning("meme-agent | no GIPHY results for query=%r", query)
        return None

    gif = random.choice(gifs[:10])
    images = gif.get("images", {})

    # Prefer a mid-size variant so the popup loads quickly
    gif_url = (
        images.get("fixed_height_downsampled", {}).get("url")
        or images.get("fixed_height", {}).get("url")
        or images.get("downsized", {}).get("url")
        or images.get("original", {}).get("url")
    )
    if not gif_url:
        return None

    return {
        "gif_url": gif_url,
        "title": gif.get("title", ""),
        "query": query,
        "event_type": event_type,
    }
