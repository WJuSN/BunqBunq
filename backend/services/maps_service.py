"""
Venue discovery via AWS Location Service geo-places.

Uses two APIs:
  1. SearchText  – find venues in a city by free-text query
  2. GetPlace    – enrich each result with opening hours, contacts, time zone

Falls back to a rich mock dataset when AWS credentials are not configured.
"""

import logging
from typing import Any

from config import settings

log = logging.getLogger(__name__)

# ── Fallback mock venues ──────────────────────────────────────────────────────

MOCK_VENUES = [
    {
        "place_id": "mock_bar_01",
        "name": "The Golden Lion Pub",
        "type": "bar",
        "address": "Leidseplein 12, Amsterdam",
        "rating": 4.4,
        "price_level": 2,
        "opening_hours": "17:00 – 01:00",
        "lat": 52.3643,
        "lng": 4.8827,
        "maps_url": "https://maps.google.com/?q=Leidseplein+12+Amsterdam",
        "estimated_spend_pp_cents": 2500,
        "phone": None,
        "website": None,
        "time_zone": "Europe/Amsterdam",
    },
    {
        "place_id": "mock_restaurant_01",
        "name": "Brasserie Amsterdam",
        "type": "restaurant",
        "address": "Spuistraat 4, Amsterdam",
        "rating": 4.6,
        "price_level": 3,
        "opening_hours": "12:00 – 23:00",
        "lat": 52.3726,
        "lng": 4.8924,
        "maps_url": "https://maps.google.com/?q=Spuistraat+4+Amsterdam",
        "estimated_spend_pp_cents": 4500,
        "phone": None,
        "website": None,
        "time_zone": "Europe/Amsterdam",
    },
    {
        "place_id": "mock_club_01",
        "name": "Club Paradiso",
        "type": "night_club",
        "address": "Weteringschans 6, Amsterdam",
        "rating": 4.3,
        "price_level": 2,
        "opening_hours": "22:00 – 05:00",
        "lat": 52.3622,
        "lng": 4.8836,
        "maps_url": "https://maps.google.com/?q=Weteringschans+6+Amsterdam",
        "estimated_spend_pp_cents": 3000,
        "phone": None,
        "website": None,
        "time_zone": "Europe/Amsterdam",
    },
    {
        "place_id": "mock_cocktail_01",
        "name": "Skybar Rooftop Lounge",
        "type": "bar",
        "address": "Amstel 1, Amsterdam",
        "rating": 4.7,
        "price_level": 3,
        "opening_hours": "18:00 – 02:00",
        "lat": 52.3680,
        "lng": 4.9010,
        "maps_url": "https://maps.google.com/?q=Amstel+1+Amsterdam",
        "estimated_spend_pp_cents": 3500,
        "phone": None,
        "website": None,
        "time_zone": "Europe/Amsterdam",
    },
    {
        "place_id": "mock_jazz_01",
        "name": "Jazz Café Alto",
        "type": "music_venue",
        "address": "Korte Leidsedwarsstraat 115, Amsterdam",
        "rating": 4.5,
        "price_level": 2,
        "opening_hours": "21:00 – 03:00",
        "lat": 52.3636,
        "lng": 4.8826,
        "maps_url": "https://maps.google.com/?q=Korte+Leidsedwarsstraat+115+Amsterdam",
        "estimated_spend_pp_cents": 2000,
        "phone": None,
        "website": None,
        "time_zone": "Europe/Amsterdam",
    },
]


# ── AWS geo-places helpers ────────────────────────────────────────────────────

def _make_client():
    """Return a boto3 geo-places client, or None if credentials are missing."""
    if not settings.aws_location_enabled:
        return None
    try:
        import boto3  # type: ignore
        kwargs: dict[str, Any] = {"region_name": settings.aws_default_region}
        if settings.aws_access_key_id:
            kwargs["aws_access_key_id"] = settings.aws_access_key_id
            kwargs["aws_secret_access_key"] = settings.aws_secret_access_key
        return boto3.client("geo-places", **kwargs)
    except Exception as exc:
        log.warning("Could not create geo-places client: %s", exc)
        return None


def _extract_venue(item: dict, detail: dict | None = None) -> dict:
    """Normalise a SearchText ResultItem (+ optional GetPlace detail) into our venue schema."""
    pos = item.get("Position", [0.0, 0.0])  # [lng, lat]
    lng, lat = (pos[0], pos[1]) if len(pos) >= 2 else (0.0, 0.0)

    address_obj = item.get("Address", {})
    address_str = address_obj.get("Label", "")

    categories = item.get("Categories", [])
    category = categories[0].get("Name", "venue") if categories else "venue"

    # Enrich from GetPlace response if available
    phone = None
    website = None
    opening_hours_str = ""
    time_zone = ""

    if detail:
        contacts = detail.get("Contacts", {})
        phones = contacts.get("Phones", [])
        websites = contacts.get("Websites", [])
        phone = phones[0].get("Value") if phones else None
        website = websites[0].get("Value") if websites else None

        hours_list = detail.get("OpeningHours", [])
        if hours_list:
            # Flatten display hours into a readable string
            display = hours_list[0].get("Display", [])
            opening_hours_str = "; ".join(display) if display else ""

        tz_info = detail.get("TimeZone", {})
        time_zone = tz_info.get("Name", "")

    price_level = 2
    estimated_spend = (price_level + 1) * 1500

    maps_url = f"https://maps.google.com/?q={lat},{lng}"

    return {
        "place_id": item.get("PlaceId", ""),
        "name": item.get("Title", "Unknown"),
        "type": category.lower().replace(" ", "_"),
        "address": address_str,
        "rating": None,
        "price_level": price_level,
        "opening_hours": opening_hours_str,
        "lat": lat,
        "lng": lng,
        "maps_url": maps_url,
        "estimated_spend_pp_cents": estimated_spend,
        "phone": phone,
        "website": website,
        "time_zone": time_zone,
    }


async def _get_place_detail(client: Any, place_id: str) -> dict | None:
    """Call GetPlace for enriched detail (opening hours, contacts, time zone)."""
    try:
        resp = client.get_place(
            PlaceId=place_id,
            AdditionalFeatures=["Contact", "OpeningHours", "TimeZone"],
        )
        return resp
    except Exception as exc:
        log.warning("GetPlace(%s) failed: %s", place_id, exc)
        return None


# ── Public API ────────────────────────────────────────────────────────────────

async def search_venues(
    city: str,
    venue_types: list[str] | None = None,
    max_results: int = 5,
) -> list[dict]:
    """
    Search for nightlife venues in a city using AWS Location Service geo-places.
    Falls back to mock data if AWS credentials are not set.
    """
    client = _make_client()
    if client is None:
        log.info("AWS Location not configured — using mock venues")
        return MOCK_VENUES[:max_results]

    type_hint = " ".join(venue_types) if venue_types else "bars restaurants clubs nightlife"
    query = f"{type_hint} in {city}"

    try:
        search_resp = client.search_text(
            QueryText=query,
            MaxResults=max_results,
            AdditionalFeatures=["TimeZone"],
        )
    except Exception as exc:
        log.warning("SearchText failed: %s — falling back to mock", exc)
        return MOCK_VENUES[:max_results]

    results = []
    for item in search_resp.get("ResultItems", [])[:max_results]:
        place_id = item.get("PlaceId", "")

        # GetPlace for opening hours, contacts, time zone
        detail = await _get_place_detail(client, place_id) if place_id else None
        venue = _extract_venue(item, detail)
        results.append(venue)

    if not results:
        log.info("AWS Location returned 0 results for '%s' — using mock", query)
        return MOCK_VENUES[:max_results]

    return results
