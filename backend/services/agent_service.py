"""
Anthropic multi-agent orchestrator.

Agents are implemented as prompted roles behind a single Anthropic client.
Tool use lets agents call internal backend tools (Maps, Ledger queries, etc.)
without exposing provider keys to the browser.
"""

import json
import logging
import re
from typing import Any

import anthropic

from config import settings
from services.maps_service import search_venues, get_travel_time_minutes

log = logging.getLogger(__name__)

_async_client: anthropic.AsyncAnthropic | None = None


def get_client() -> anthropic.AsyncAnthropic:
    global _async_client
    if _async_client is None:
        _async_client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    return _async_client


# ── Tool definitions ──────────────────────────────────────────────────────────

PLANNER_TOOLS = [
    {
        "name": "search_venues",
        "description": (
            "Search for venues (bars, restaurants, clubs) in a given city. "
            "Returns place name, address, type, rating, estimated spend per person."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "city": {"type": "string", "description": "City to search in"},
                "venue_types": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Types: bar, restaurant, night_club, music_venue",
                },
                "max_results": {"type": "integer", "default": 5},
            },
            "required": ["city"],
        },
    },
    {
        "name": "get_travel_time",
        "description": "Get estimated travel time in minutes between two venues by walking.",
        "input_schema": {
            "type": "object",
            "properties": {
                "origin_place_id": {"type": "string"},
                "destination_place_id": {"type": "string"},
            },
            "required": ["origin_place_id", "destination_place_id"],
        },
    },
]

SETTLEMENT_TOOLS = [
    {
        "name": "parse_receipt",
        "description": (
            "Parse receipt OCR text into structured line items with amounts. "
            "Return a list of {description, amount_cents} objects."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "ocr_text": {"type": "string", "description": "Raw OCR text from receipt"},
                "currency": {"type": "string", "default": "EUR"},
            },
            "required": ["ocr_text"],
        },
    }
]


# ── Tool handlers ─────────────────────────────────────────────────────────────

async def _handle_tool(tool_name: str, tool_input: dict) -> Any:
    if tool_name == "search_venues":
        return await search_venues(
            city=tool_input.get("city", "Amsterdam"),
            venue_types=tool_input.get("venue_types"),
            max_results=tool_input.get("max_results", 5),
        )
    if tool_name == "get_travel_time":
        minutes = get_travel_time_minutes(
            tool_input.get("origin_place_id", ""),
            tool_input.get("destination_place_id", ""),
        )
        return {"minutes": minutes, "mode": "walking"}
    if tool_name == "parse_receipt":
        return _mock_parse_receipt(tool_input.get("ocr_text", ""))
    return {}


def _mock_parse_receipt(text: str) -> list[dict]:
    """Very simple line-item parser for demo receipts."""
    lines = []
    for line in text.split("\n"):
        line = line.strip()
        if not line:
            continue
        # Look for a number that looks like a price
        m = re.search(r"(\d+[.,]\d{2})", line)
        if m:
            amount_str = m.group(1).replace(",", ".")
            desc = line[: m.start()].strip() or "Item"
            lines.append({"description": desc, "amount_cents": int(float(amount_str) * 100)})
    return lines if lines else [{"description": "Total", "amount_cents": 0}]


# ── Agentic loop helper ───────────────────────────────────────────────────────

async def _run_agent_loop(
    system: str,
    messages: list[dict],
    tools: list[dict],
    max_iterations: int = 5,
) -> str:
    client = get_client()
    conversation = list(messages)

    # Wrap system prompt as a content block with prompt caching enabled.
    # Repeated calls with the same system text hit the cache after the first call.
    system_block = [{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}]

    for _ in range(max_iterations):
        create_kwargs: dict = {
            "model": "claude-sonnet-4-6",
            "max_tokens": 4096,
            "system": system_block,
            "messages": conversation,
        }
        if tools:
            create_kwargs["tools"] = tools
        resp = await client.messages.create(**create_kwargs)

        # Collect text and tool use blocks
        text_blocks = []
        tool_uses = []
        for block in resp.content:
            if block.type == "text":
                text_blocks.append(block.text)
            elif block.type == "tool_use":
                tool_uses.append(block)

        if resp.stop_reason == "end_turn" or not tool_uses:
            return "\n".join(text_blocks)

        # Add assistant turn
        conversation.append({"role": "assistant", "content": resp.content})

        # Execute tools and add results
        tool_results = []
        for tu in tool_uses:
            result = await _handle_tool(tu.name, tu.input)
            tool_results.append(
                {
                    "type": "tool_result",
                    "tool_use_id": tu.id,
                    "content": json.dumps(result),
                }
            )
        conversation.append({"role": "user", "content": tool_results})

    return "Agent reached iteration limit."


# ── Speakable text enrichment (via orchestrator) ──────────────────────────────

async def _enrich_with_speakable(plan: dict) -> dict:
    """
    Ask Claude to generate clean speakable_text for the plan summary and each
    event. Uses the existing _run_agent_loop so all AI calls flow through the
    same orchestrator. Gracefully falls back to deterministic text on failure.
    """
    events = plan.get("events", [])
    city = plan.get("city", "")
    total_eur = plan.get("estimated_total_per_person_cents", 0) / 100
    highlights = plan.get("highlights", "")

    events_lines = "\n".join(
        f"event_{i}: {e.get('venue_name', '')} at {e.get('time', '')}, "
        f"about {e.get('estimated_spend_pp_cents', 0) // 100} euros pp. "
        f"Notes: {e.get('notes', '') or 'none'}"
        for i, e in enumerate(events)
    )

    system = (
        "You write short natural-sounding spoken lines for a TTS voice assistant inside a "
        "night-out planning app. Rules: no emojis, no markdown, no bullet symbols, no labels "
        "like 'Event 1:' or venue-type prefixes, no UI jargon. Fluent conversational English "
        "only. Keep each item under 25 words. Return strict JSON only — no fences, no extra keys."
    )
    user_msg = (
        f"City: {city}. Estimated total: about {total_eur:.0f} euros per person.\n"
        f"Highlights: {highlights}\n"
        f"Events:\n{events_lines}\n\n"
        'Return JSON: {"plan_speakable": "2 sentence natural overview of the whole evening", '
        '"event_speakables": ["one spoken sentence per event, in the same order as listed"]}'
    )

    raw = await _run_agent_loop(
        system=system,
        messages=[{"role": "user", "content": user_msg}],
        tools=[],
        max_iterations=2,
    )

    try:
        m = re.search(r"\{.*\}", raw, re.DOTALL)
        if m:
            data = json.loads(m.group(0))
            plan["speakable_text"] = data.get("plan_speakable", "")
            speakables = data.get("event_speakables", [])
            for i, ev in enumerate(events):
                ev["speakable_text"] = speakables[i] if i < len(speakables) else _event_fallback(ev)
            return plan
    except (json.JSONDecodeError, KeyError, IndexError):
        pass

    # Deterministic fallback — no extra Claude call
    plan.setdefault("speakable_text", f"Tonight in {city}, estimated {total_eur:.0f} euros per person.")
    for ev in events:
        ev.setdefault("speakable_text", _event_fallback(ev))
    return plan


def _event_fallback(ev: dict) -> str:
    return f"Head to {ev.get('venue_name', 'the venue')} at {ev.get('time', 'the scheduled time')}."


async def generate_receipt_speakable_text(receipt_data: dict, participant_names: list[str]) -> str:
    """
    Generate a clean spoken summary for a parsed receipt via the orchestrator.
    Returns a plain-English string ready to send to TTS.
    """
    total_eur = receipt_data.get("total_cents", 0) / 100
    n = len(participant_names) or 1
    per_person = total_eur / n
    items = receipt_data.get("line_items", [])[:3]
    items_desc = ", ".join(
        f"{it.get('description', 'item')} at {it.get('amount_cents', 0) / 100:.2f} euros"
        for it in items
    )

    system = (
        "You write brief 2-3 sentence spoken summaries of receipt analyses for a group spending app. "
        "Plain conversational English only - no emojis, no markdown, no labels. "
        "Return only the spoken text, nothing else."
    )
    user_msg = (
        f"Receipt total: {total_eur:.2f} euros split among {n} people "
        f"(about {per_person:.2f} euros each).\n"
        f"Key items: {items_desc or 'various items'}.\n\n"
        "Write a natural spoken summary of what the receipt contained and how it splits per person."
    )

    raw = await _run_agent_loop(
        system=system,
        messages=[{"role": "user", "content": user_msg}],
        tools=[],
        max_iterations=1,
    )
    return raw.strip()


async def generate_afterglow_copy(safe_metrics: dict, privacy: dict, year: int) -> dict:
    """
    data_analysis_agent — copy generation step.

    Called after deterministic metrics are computed. Receives only pre-verified
    numbers and turns them into funny captions. Never invents facts.
    """
    system = (
        "You are the copywriter for Afterglow, a playful yearly social-financial recap "
        "inside a group night-out banking app. Turn verified metrics into funny, concise, "
        "shareable captions. Never invent facts, amounts, people, or venues. "
        "Keep captions under 20 words each. Do not assert romantic relationships. "
        "Return strict JSON only — no markdown fences."
    )
    user_msg = (
        f"Verified metrics for {year}:\n{json.dumps(safe_metrics, indent=2)}\n\n"
        "Return JSON with keys:\n"
        "- headline: one punchy string (e.g. 'Your 2025 Afterglow')\n"
        "- subtitle: one string\n"
        "- card_captions: object mapping card_id to a short caption. "
        "IDs: intro, total_nights, total_pooled, best_friend, duo, personality, "
        "danger_hour, chaos_night, top_venue, prediction\n"
        "- prediction: one playful sentence about next year\n"
        "- roast_summary: two-sentence roast\n"
        "- wholesome_summary: two-sentence wholesome version"
    )

    raw = await _run_agent_loop(
        system=system,
        messages=[{"role": "user", "content": user_msg}],
        tools=[],
    )

    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass
    # Strip accidental markdown fences
    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            pass
    return {}


# ── Public agent functions ────────────────────────────────────────────────────

async def generate_plan(
    night_out_title: str,
    city: str,
    preferences: list[dict],
    budget_per_person_cents: int,
    date: str | None,
    extra_notes: str | None,
) -> dict:
    """Planner agent: produce a structured itinerary JSON."""
    pref_summary = json.dumps(preferences, indent=2) if preferences else "No preferences collected yet."
    budget_eur = f"€{budget_per_person_cents / 100:.0f}"

    system = (
        "You are the Night Out Planner agent for a group spending app. "
        "Your job is to propose an optimised evening itinerary as structured JSON. "
        "Use the search_venues tool to find real venue options in the target city, "
        "then use get_travel_time to check logistics. "
        "Return ONLY valid JSON wrapped in ```json ... ``` fences with this schema:\n"
        "{\n"
        '  "title": "string",\n'
        '  "date": "string or null",\n'
        '  "city": "string",\n'
        '  "estimated_total_per_person_cents": int,\n'
        '  "events": [\n'
        "    {\n"
        '      "order": int,\n'
        '      "time": "HH:MM",\n'
        '      "venue_name": "string",\n'
        '      "venue_type": "string",\n'
        '      "address": "string",\n'
        '      "maps_url": "string",\n'
        '      "estimated_spend_pp_cents": int,\n'
        '      "website": "string or null (venue official website URL if known)",\n'
        '      "phone": "string or null (venue phone number if known)",\n'
        '      "notes": "string"\n'
        "    }\n"
        "  ],\n"
        '  "highlights": "string"\n'
        "}"
    )

    user_msg = (
        f"Night out: **{night_out_title}**\n"
        f"City: {city}\n"
        f"Budget per person: {budget_eur}\n"
        f"Date/window: {date or 'flexible'}\n"
        f"Group preferences:\n{pref_summary}\n"
        f"Extra notes: {extra_notes or 'none'}\n\n"
        "Search for suitable venues, check travel times, and propose a 3-event evening itinerary."
    )

    raw = await _run_agent_loop(
        system=system,
        messages=[{"role": "user", "content": user_msg}],
        tools=PLANNER_TOOLS,
    )

    match = re.search(r"```json\s*(.*?)```", raw, re.DOTALL)
    if match:
        try:
            plan_dict = json.loads(match.group(1))
            return await _enrich_with_speakable(plan_dict)
        except json.JSONDecodeError:
            pass

    # Fallback: return raw as plan with deterministic speakable text
    fallback = {
        "title": night_out_title,
        "city": city,
        "date": date,
        "estimated_total_per_person_cents": budget_per_person_cents,
        "events": [],
        "highlights": raw,
    }
    return await _enrich_with_speakable(fallback)


async def parse_receipt_with_vision(
    image_bytes: bytes,
    image_media_type: str,
    participant_names: list[str],
) -> dict:
    """Parse a receipt image with Claude Vision and propose a fair split in one call."""
    import base64

    client = get_client()
    # Clamp to Anthropic-supported image types
    if image_media_type not in ("image/jpeg", "image/png", "image/gif", "image/webp"):
        image_media_type = "image/jpeg"

    image_data = base64.standard_b64encode(image_bytes).decode("utf-8")
    participants_str = ", ".join(participant_names) if participant_names else "all participants equally"

    prompt = (
        f"This is a receipt photo. Extract every line item and propose a fair equal split "
        f"among these participants: {participants_str}.\n\n"
        "Return ONLY valid JSON (no markdown fences) matching this schema exactly:\n"
        '{"line_items": [{"description": "string", "amount_cents": <integer cents>}], '
        '"splits": {"<name>": <integer cents>}, "total_cents": <integer cents>}'
    )

    resp = await client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=1024,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": image_media_type,
                            "data": image_data,
                        },
                    },
                    {"type": "text", "text": prompt},
                ],
            }
        ],
    )

    raw = resp.content[0].text if resp.content else ""
    log.info("Claude Vision receipt response: %s", raw[:200])

    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            pass

    return {"line_items": [], "splits": {}, "total_cents": 0, "raw": raw}


async def parse_receipt_with_agent(ocr_text: str, participant_names: list[str]) -> dict:
    """Receipt & settlement agent: parse receipt and propose line-item splits."""
    system = (
        "You are the Receipt Settlement agent. "
        "Use the parse_receipt tool to extract line items from OCR text, "
        "then propose a fair split among the participants. "
        "Return JSON: {\"line_items\": [...], \"splits\": {name: amount_cents}, \"total_cents\": int}"
    )
    user_msg = (
        f"Receipt OCR text:\n{ocr_text}\n\n"
        f"Participants: {', '.join(participant_names)}\n"
        "Parse the receipt and propose a fair split."
    )

    raw = await _run_agent_loop(
        system=system,
        messages=[{"role": "user", "content": user_msg}],
        tools=SETTLEMENT_TOOLS,
    )

    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if match:
        try:
            result = json.loads(match.group(0))
            # Generate speakable summary through the orchestrator
            try:
                result["speakable_text"] = await generate_receipt_speakable_text(result, participant_names)
            except Exception:
                total_eur = result.get("total_cents", 0) / 100
                result["speakable_text"] = (
                    f"The receipt totals {total_eur:.2f} euros, "
                    f"split among {len(participant_names) or 1} people."
                )
            return result
        except json.JSONDecodeError:
            pass

    return {"line_items": [], "splits": {}, "total_cents": 0, "raw": raw, "speakable_text": ""}


async def chat_reply(night, user_message: str, sender_name: str) -> str:
    """Generate a concise AI reply in the context of the night out group chat."""
    plan_summary = ""
    if night.plan_json:
        plan = night.plan_json
        venues = [e.get("venue_name", "") for e in plan.get("events", [])]
        plan_summary = f"Plan: {', '.join(venues)} in {plan.get('city', '')}"

    active_names = [
        p.name for p in night.participants
        if p.status not in ("withdrawn", "balance_blocked")
    ]

    system = (
        "You are the Night Out AI assistant embedded in a group chat for a night out planning app. "
        "Be helpful, friendly, and concise (max 2 sentences). "
        "You know about the night's plan, pool balance, and participants. "
        "If asked about payments or money, refer to the pool balance. "
        "Don't repeat the user's question."
    )
    context = (
        f"Night: {night.title} | Status: {night.status} | "
        f"Pool: €{night.pool_balance_cents / 100:.2f} | "
        f"People: {', '.join(active_names) or 'none yet'}"
        + (f" | {plan_summary}" if plan_summary else "")
    )
    user_msg = f"[{context}]\n{sender_name}: {user_message}"

    return await _run_agent_loop(
        system=system,
        messages=[{"role": "user", "content": user_msg}],
        tools=[],
        max_iterations=1,
    )


async def generate_reservation_request(
    venue_name: str,
    venue_type: str,
    address: str,
    party_size: int,
    date: str,
    time: str,
    organiser_name: str,
) -> str:
    """Draft a polite reservation request message for a venue."""
    system = (
        "You are a helpful assistant that composes polite, professional reservation "
        "request messages. Write a concise message (3-4 sentences) suitable for email "
        "or phone that requests a table/booking. Be friendly, include party size, "
        "preferred time, and the organiser's name. Return ONLY the message text — "
        "no subject line, no extra formatting."
    )
    user_msg = (
        f"Venue: {venue_name} ({venue_type})\n"
        f"Address: {address}\n"
        f"Party size: {party_size} people\n"
        f"Date: {date}\n"
        f"Preferred time: {time}\n"
        f"Organiser name: {organiser_name}\n"
    )
    return await _run_agent_loop(
        system=system,
        messages=[{"role": "user", "content": user_msg}],
        tools=[],
        max_iterations=1,
    )


async def compute_buffer_pct(user_id: str, historical_spend: list[dict]) -> float:
    """Buffer personalisation agent: derive anomaly buffer % from spend history."""
    if not historical_spend:
        return 10.0

    system = (
        "You are the Buffer Personalisation agent. "
        "Given a user's historical spend records, compute a personalised anomaly buffer "
        "percentage (5–25%) that covers spend variance. "
        "Reply with ONLY a single number like '12.5'."
    )
    user_msg = f"Spend history for user {user_id}:\n{json.dumps(historical_spend, indent=2)}"

    raw = await _run_agent_loop(
        system=system,
        messages=[{"role": "user", "content": user_msg}],
        tools=[],
    )

    m = re.search(r"(\d+\.?\d*)", raw)
    if m:
        pct = float(m.group(1))
        return max(5.0, min(25.0, pct))
    return 10.0
