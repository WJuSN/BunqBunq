"""
data_analysis_agent — Afterglow yearly recap analytics engine.

Reads Postgres via existing ORM, computes deterministic metrics,
builds typed insight cards, calls Anthropic only for copy generation.
"""

import json
import logging
from collections import Counter, defaultdict
from typing import Any

from sqlalchemy.orm import Session

from models import LedgerEntry, LedgerEntryType, NightOut, Participant, Receipt
from services.agent_service import generate_afterglow_copy as _orchestrate_copy

log = logging.getLogger(__name__)

SNACK_KEYWORDS = {"fries", "chips", "nachos", "snack", "popcorn", "toast", "nuts", "fry"}
DRINK_KEYWORDS = {"beer", "wine", "cocktail", "drink", "shot", "gin", "vodka", "rum", "prosecco", "whiskey", "spirits"}
TAXI_KEYWORDS = {"taxi", "uber", "lyft", "cab", "ride"}

MONTH_NAMES = {1: "January", 2: "February", 3: "March", 4: "April", 5: "May",
               6: "June", 7: "July", 8: "August", 9: "September",
               10: "October", 11: "November", 12: "December"}
DOW_NAMES = {0: "Monday", 1: "Tuesday", 2: "Wednesday", 3: "Thursday",
             4: "Friday", 5: "Saturday", 6: "Sunday"}

CARD_GRADIENTS = {
    "intro":       "linear-gradient(135deg, #1a0033 0%, #0a0015 100%)",
    "activity":    "linear-gradient(135deg, #0a1a0f 0%, #041008 100%)",
    "money":       "linear-gradient(135deg, #040d1a 0%, #020610 100%)",
    "friend":      "linear-gradient(135deg, #1a0d00 0%, #0d0600 100%)",
    "personality": "linear-gradient(135deg, #100a1a 0%, #08051a 100%)",
    "time":        "linear-gradient(135deg, #1a0000 0%, #0d0000 100%)",
    "venue":       "linear-gradient(135deg, #001a0a 0%, #000d05 100%)",
    "chaos":       "linear-gradient(135deg, #1a0a00 0%, #0d0500 100%)",
    "prediction":  "linear-gradient(135deg, #001a1a 0%, #000d0d 100%)",
    "share":       "linear-gradient(135deg, #0a0a1a 0%, #050510 100%)",
}

CARD_ACCENTS = {
    "intro": "#a78bfa", "activity": "#2CC263", "money": "#4A8FF5",
    "friend": "#f97316", "personality": "#c084fc", "time": "#ef4444",
    "venue": "#10b981", "chaos": "#f59e0b", "prediction": "#06b6d4",
    "share": "#8b5cf6",
}


# ── Data loading ───────────────────────────────────────────────────────────────

def load_source_data(db: Session, user_id: str, year: int) -> dict:
    user_parts = db.query(Participant).filter(Participant.user_id == user_id).all()
    all_night_ids = [p.night_out_id for p in user_parts]
    if not all_night_ids:
        return {"nights": [], "user_parts": [], "all_parts": [], "entries": [], "receipts": []}

    year_nights = []
    for n in db.query(NightOut).filter(NightOut.id.in_(all_night_ids)).all():
        ref = n.date_window_start or n.created_at
        if ref and ref.year == year:
            year_nights.append(n)

    year_ids = [n.id for n in year_nights]
    year_user_parts = [p for p in user_parts if p.night_out_id in set(year_ids)]

    all_parts = db.query(Participant).filter(Participant.night_out_id.in_(year_ids)).all() if year_ids else []
    entries = db.query(LedgerEntry).filter(LedgerEntry.night_out_id.in_(year_ids)).all() if year_ids else []
    receipts = db.query(Receipt).filter(Receipt.night_out_id.in_(year_ids)).all() if year_ids else []

    return {
        "nights": year_nights,
        "user_parts": year_user_parts,
        "all_parts": all_parts,
        "entries": entries,
        "receipts": receipts,
    }


# ── Metric computation ─────────────────────────────────────────────────────────

def compute_metrics(source: dict, user_id: str) -> dict:
    nights = source["nights"]
    user_parts = source["user_parts"]
    all_parts = source["all_parts"]
    entries = source["entries"]
    receipts = source["receipts"]

    if not nights:
        return _empty_metrics()

    # Indexes
    parts_by_night: dict[str, list[Participant]] = defaultdict(list)
    for p in all_parts:
        parts_by_night[p.night_out_id].append(p)

    entries_by_night: dict[str, list[LedgerEntry]] = defaultdict(list)
    for e in entries:
        entries_by_night[e.night_out_id].append(e)

    receipts_by_night: dict[str, list[Receipt]] = defaultdict(list)
    for r in receipts:
        receipts_by_night[r.night_out_id].append(r)

    user_part_by_night = {p.night_out_id: p for p in user_parts}

    # ── Summary ────────────────────────────────────────────────────────────────
    total_nights = len(nights)
    confirmed_nights = sum(1 for p in user_parts if p.status == "confirmed")
    withdrawn_nights = sum(1 for p in user_parts if p.status == "withdrawn")
    total_pooled_cents = sum(p.contributed_cents for p in user_parts)

    pool_spends = [e for e in entries if e.entry_type == LedgerEntryType.POOL_SPEND]
    pool_topups = [e for e in entries if e.entry_type == LedgerEntryType.POOL_TOPUP]
    pool_refunds = [e for e in entries if e.entry_type == LedgerEntryType.POOL_REFUND]

    total_topups_count = len(pool_topups)
    total_refunded_cents = sum(e.amount_cents for e in pool_refunds)
    total_spent_cents = sum(e.amount_cents for e in pool_spends)

    # ── Friend metrics ─────────────────────────────────────────────────────────
    friend_nights: dict[str, int] = defaultdict(int)
    friend_names: dict[str, str] = {}
    friend_spend: dict[str, int] = defaultdict(int)
    friend_items: dict[str, int] = defaultdict(int)
    friend_one_on_one: dict[str, int] = defaultdict(int)

    for night in nights:
        nid = night.id
        up = user_part_by_night.get(nid)
        if not up or up.status == "withdrawn":
            continue

        active = [p for p in parts_by_night[nid] if p.status != "withdrawn"]
        active_ids = {p.user_id for p in active}

        for p in active:
            if p.user_id == user_id:
                continue
            friend_nights[p.user_id] += 1
            friend_names[p.user_id] = p.name
            if len(active_ids) == 2:
                friend_one_on_one[p.user_id] += 1

        n_active = len(active)
        night_spend = sum(e.amount_cents for e in entries_by_night[nid] if e.entry_type == LedgerEntryType.POOL_SPEND)
        per_person = night_spend // n_active if n_active else 0
        for p in active:
            if p.user_id != user_id:
                friend_spend[p.user_id] += per_person

        for r in receipts_by_night[nid]:
            tagged = r.tagged_participants or []
            if user_id not in tagged:
                continue
            for p in active:
                if p.user_id != user_id and p.user_id in tagged:
                    friend_items[p.user_id] += 1

    def _duo_score(fid: str) -> float:
        return (friend_nights[fid] * 3 + friend_one_on_one[fid] * 2
                + friend_items[fid] * 0.3 + friend_spend[fid] / 10000)

    best_friend_id = max(friend_nights, key=lambda f: (friend_nights[f], friend_items[f], friend_spend[f]), default=None)
    duo_id = max(friend_nights, key=_duo_score, default=None)

    bf = {
        "user_id": best_friend_id,
        "name": friend_names.get(best_friend_id, "Unknown") if best_friend_id else "Unknown",
        "shared_nights": friend_nights.get(best_friend_id, 0) if best_friend_id else 0,
        "shared_items": friend_items.get(best_friend_id, 0) if best_friend_id else 0,
        "shared_spend_cents": friend_spend.get(best_friend_id, 0) if best_friend_id else 0,
    }

    oo = friend_one_on_one.get(duo_id, 0) if duo_id else 0
    duo_style = "No Labels, Just Receipts" if oo >= 2 else ("Plus-One Energy" if oo >= 1 else "Duo of the Year")
    duo = {
        "user_id": duo_id,
        "name": friend_names.get(duo_id, "Unknown") if duo_id else "Unknown",
        "duo_score": round(_duo_score(duo_id), 1) if duo_id else 0,
        "one_on_one_nights": oo,
        "shared_nights": friend_nights.get(duo_id, 0) if duo_id else 0,
        "card_style": duo_style,
    }

    # ── Venue metrics ─────────────────────────────────────────────────────────
    venue_visits: Counter = Counter()
    venue_spend: dict[str, int] = defaultdict(int)
    for night in nights:
        up = user_part_by_night.get(night.id)
        if not up or up.status == "withdrawn" or not night.plan_json:
            continue
        events = night.plan_json.get("events", [])
        nspend = sum(e.amount_cents for e in entries_by_night[night.id] if e.entry_type == LedgerEntryType.POOL_SPEND)
        per_ev = nspend // max(len(events), 1)
        for ev in events:
            vname = ev.get("venue_name", "").strip()
            if vname:
                venue_visits[vname] += 1
                venue_spend[vname] += per_ev

    top_venue_pair = venue_visits.most_common(1)[0] if venue_visits else ("Unknown", 0)

    # ── Danger hour ───────────────────────────────────────────────────────────
    hour_spend: dict[int, int] = defaultdict(int)
    for e in pool_spends:
        hour_spend[e.created_at.hour] += e.amount_cents
    danger_hour = max(hour_spend, key=lambda h: hour_spend[h], default=22)
    danger_hour_spend_cents = hour_spend.get(danger_hour, 0)

    # ── Time metrics ──────────────────────────────────────────────────────────
    month_counts: Counter = Counter()
    dow_counts: Counter = Counter()
    for night in nights:
        ref = night.date_window_start or night.created_at
        if ref:
            month_counts[ref.month] += 1
            dow_counts[ref.weekday()] += 1
    most_active_month = month_counts.most_common(1)[0][0] if month_counts else 6
    fav_dow = dow_counts.most_common(1)[0][0] if dow_counts else 4

    # ── Chaos scores ─────────────────────────────────────────────────────────
    chaos_scores: dict[str, Any] = {}
    for night in nights:
        nentries = entries_by_night[night.id]
        topups = sum(1 for e in nentries if e.entry_type == LedgerEntryType.POOL_TOPUP)
        withdrawals = sum(1 for p in parts_by_night[night.id] if p.status == "withdrawn")
        r_count = len(receipts_by_night[night.id])
        inflows = sum(e.amount_cents for e in nentries if e.entry_type == LedgerEntryType.POOL_INFLOW)
        spends = sum(e.amount_cents for e in nentries if e.entry_type == LedgerEntryType.POOL_SPEND)
        over_pct = max(0.0, (spends - inflows) / max(inflows, 1))
        plan_changes = night.plan_version or 0
        score = plan_changes * 2 + topups * 3 + withdrawals * 3 + r_count + int(over_pct * 5)
        chaos_scores[night.id] = {
            "score": score,
            "title": night.title,
            "topups": topups,
            "withdrawals": withdrawals,
            "receipt_count": r_count,
            "plan_changes": plan_changes,
            "over_budget_pct": round(over_pct * 100),
            "total_spent_cents": spends,
        }

    most_chaotic_id = max(chaos_scores, key=lambda nid: chaos_scores[nid]["score"], default=None)
    most_chaotic = chaos_scores.get(most_chaotic_id, {}) if most_chaotic_id else {}

    # ── Receipt / item metrics ────────────────────────────────────────────────
    user_items: list[dict] = []
    snack_count = 0
    organiser_count = sum(1 for n in nights if n.organiser_id == user_id)
    receipt_uploads = sum(1 for r in receipts if r.uploaded_by == user_id)

    for receipt in receipts:
        tagged = receipt.tagged_participants or []
        if user_id not in tagged:
            continue
        for item in (receipt.line_items or []):
            tagged_to = item.get("tagged_to", user_id)
            if tagged_to == user_id:
                user_items.append(item)
                desc = item.get("description", "").lower()
                if any(k in desc for k in SNACK_KEYWORDS):
                    snack_count += 1

    item_counts: Counter = Counter(i.get("description", "").lower() for i in user_items)
    top_item = item_counts.most_common(1)[0] if item_counts else ("various items", 1)

    # ── Personality ───────────────────────────────────────────────────────────
    personalities = []
    if snack_count >= 3:
        personalities.append({
            "archetype": "Snack Goblin",
            "score": round(min(1.0, snack_count / 10), 2),
            "evidence": {"snack_items": snack_count, "top_item": top_item[0]},
            "caption": "Fries fear you.",
        })
    if organiser_count >= 3 or receipt_uploads >= 3:
        personalities.append({
            "archetype": "Group CFO",
            "score": round(min(1.0, (organiser_count * 0.5 + receipt_uploads * 0.3) / max(total_nights, 1)), 2),
            "evidence": {"nights_organised": organiser_count, "receipts_uploaded": receipt_uploads},
            "caption": "You handled the money, the receipts, and everyone's excuses.",
        })
    if withdrawn_nights == 0 and confirmed_nights >= 4:
        personalities.append({
            "archetype": "The Reliable One",
            "score": round(confirmed_nights / max(total_nights, 1), 2),
            "evidence": {"confirmed_nights": confirmed_nights, "withdrawals": 0},
            "caption": "You paid fast, confirmed early, and kept the group emotionally stable.",
        })
    top_chaos_ids = sorted(chaos_scores, key=lambda nid: chaos_scores[nid]["score"], reverse=True)[:3]
    user_at_chaos = sum(1 for nid in top_chaos_ids if nid in user_part_by_night and user_part_by_night[nid].status != "withdrawn")
    if user_at_chaos >= 2:
        personalities.append({
            "archetype": "Chaos Coordinator",
            "score": round(user_at_chaos / 3, 2),
            "evidence": {"chaotic_nights_attended": user_at_chaos},
            "caption": "If the plan changed three times, you were probably there.",
        })

    primary_personality = personalities[0] if personalities else {
        "archetype": "Night Out Regular",
        "score": 0.5,
        "evidence": {},
        "caption": "You showed up. That counts for everything.",
    }

    # ── Cities ────────────────────────────────────────────────────────────────
    cities = list({n.plan_json.get("city", "") for n in nights if n.plan_json and n.plan_json.get("city")})

    summary = {
        "total_nights": total_nights,
        "total_confirmed_nights": confirmed_nights,
        "total_withdrawn_nights": withdrawn_nights,
        "total_pooled": round(total_pooled_cents / 100, 2),
        "total_spent": round(total_spent_cents / 100, 2),
        "total_refunded": round(total_refunded_cents / 100, 2),
        "total_topups": total_topups_count,
        "total_receipts_uploaded": receipt_uploads,
        "total_receipt_items_tagged": len(user_items),
        "unique_friends": len(friend_nights),
        "unique_venues": len(venue_visits),
        "cities": cities,
        "most_active_month": MONTH_NAMES.get(most_active_month, "June"),
        "favorite_day": DOW_NAMES.get(fav_dow, "Friday"),
    }

    return {
        "summary": summary,
        "best_friend": bf,
        "duo": duo,
        "top_venue": {"name": top_venue_pair[0], "visit_count": top_venue_pair[1]},
        "danger_hour": danger_hour,
        "danger_hour_spend_cents": danger_hour_spend_cents,
        "chaos": most_chaotic,
        "personalities": personalities,
        "primary_personality": primary_personality,
        "friend_details": {
            fid: {
                "name": friend_names.get(fid, ""),
                "shared_nights": friend_nights[fid],
                "shared_items": friend_items[fid],
                "shared_spend_cents": friend_spend[fid],
                "one_on_one_nights": friend_one_on_one[fid],
            }
            for fid in friend_nights
        },
    }


def _empty_metrics() -> dict:
    return {
        "summary": {
            "total_nights": 0, "total_confirmed_nights": 0, "total_withdrawn_nights": 0,
            "total_pooled": 0, "total_spent": 0, "total_refunded": 0, "total_topups": 0,
            "total_receipts_uploaded": 0, "total_receipt_items_tagged": 0,
            "unique_friends": 0, "unique_venues": 0, "cities": [],
            "most_active_month": "—", "favorite_day": "—",
        },
        "best_friend": {"user_id": None, "name": None, "shared_nights": 0, "shared_items": 0, "shared_spend_cents": 0},
        "duo": {"user_id": None, "name": None, "duo_score": 0, "one_on_one_nights": 0, "shared_nights": 0, "card_style": "Duo of the Year"},
        "top_venue": {"name": None, "visit_count": 0},
        "danger_hour": None, "danger_hour_spend_cents": 0,
        "chaos": {}, "personalities": [], "primary_personality": None, "friend_details": {},
    }


# ── Card builder ───────────────────────────────────────────────────────────────

def build_cards(metrics: dict, privacy: dict, year: int) -> list[dict]:
    s = metrics["summary"]
    bf = metrics["best_friend"]
    duo = metrics["duo"]
    venue = metrics["top_venue"]
    chaos = metrics["chaos"]
    pp = metrics["primary_personality"]
    dh = metrics["danger_hour"]
    dhs = metrics["danger_hour_spend_cents"]
    hide_money = privacy.get("hide_money_amounts", False)
    hide_names = privacy.get("hide_friend_names", False)
    allow_duo = privacy.get("allow_relationship_style_cards", True)

    def _money(cents: int) -> str:
        if hide_money:
            if cents < 5000: return "under €50"
            if cents < 10000: return "€50–€100"
            return "over €100"
        return f"€{cents / 100:.0f}"

    def _eur(amount: float) -> str:
        if hide_money:
            if amount < 50: return "under €50"
            if amount < 100: return "€50–€100"
            return "over €100"
        return f"€{amount:.0f}"

    def _name(n: str | None) -> str:
        return "your top friend" if hide_names else (n or "Unknown")

    cards = []

    # Card 1: Intro
    cards.append({
        "id": "intro", "type": "intro",
        "title": f"Your {year} Afterglow",
        "primary_value": None,
        "secondary_value": None,
        "caption": "Friends, funds, and questionable decisions.",
        "confidence": 1.0,
        "gradient": CARD_GRADIENTS["intro"],
        "accent": CARD_ACCENTS["intro"],
        "source_metrics": {"year": year, "user_id": metrics.get("user_id", "")},
    })

    # Card 2: Total nights
    cards.append({
        "id": "total_nights", "type": "activity",
        "title": f"You went out {s['total_nights']} times",
        "primary_value": str(s["total_nights"]),
        "secondary_value": f"{s['total_confirmed_nights']} confirmed · {s['total_withdrawn_nights']} bailed",
        "caption": f"That's {s['total_nights']} chances to say 'I'm only staying for one drink.'",
        "confidence": 1.0,
        "gradient": CARD_GRADIENTS["activity"],
        "accent": CARD_ACCENTS["activity"],
        "source_metrics": {
            "total_nights": s["total_nights"],
            "confirmed": s["total_confirmed_nights"],
            "withdrawn": s["total_withdrawn_nights"],
            "cities": s["cities"],
        },
    })

    # Card 3: Money
    cards.append({
        "id": "total_pooled", "type": "money",
        "title": f"You pooled {_eur(s['total_pooled'])}",
        "primary_value": _eur(s["total_pooled"]),
        "secondary_value": f"avg {_eur(s['total_pooled'] / max(s['total_nights'], 1))} per night",
        "caption": "Friendship, now with receipts.",
        "confidence": 1.0,
        "gradient": CARD_GRADIENTS["money"],
        "accent": CARD_ACCENTS["money"],
        "source_metrics": {
            "total_pooled": s["total_pooled"],
            "total_spent": s["total_spent"],
            "total_refunded": s["total_refunded"],
            "total_topups": s["total_topups"],
        },
    })

    # Card 4: Best friend
    if bf["name"]:
        cards.append({
            "id": "best_friend", "type": "friend",
            "title": "Your Night-Out Bestie",
            "primary_value": _name(bf["name"]),
            "secondary_value": f"{bf['shared_nights']} nights together",
            "caption": f"{bf['shared_nights']} nights together. At this point, you're basically a subscription.",
            "confidence": 0.95,
            "gradient": CARD_GRADIENTS["friend"],
            "accent": CARD_ACCENTS["friend"],
            "source_metrics": {
                "shared_nights_count": bf["shared_nights"],
                "shared_receipt_items": bf["shared_items"],
                "shared_spend": _money(bf["shared_spend_cents"]),
            },
        })

    # Card 5: Duo (relationship-style or plain)
    if duo["name"] and duo["user_id"] != bf.get("user_id"):
        duo_title = duo["card_style"] if allow_duo else "Duo of the Year"
        cards.append({
            "id": "duo", "type": "friend",
            "title": duo_title,
            "primary_value": _name(duo["name"]),
            "secondary_value": f"{duo['shared_nights']} nights · {duo['one_on_one_nights']} just the two of you",
            "caption": (
                "You two were each other's most common plus-one. The ledger has questions."
                if allow_duo and duo["card_style"] == "No Labels, Just Receipts"
                else "The data noticed a pattern. We're not saying anything."
            ),
            "confidence": 0.88,
            "gradient": CARD_GRADIENTS["friend"],
            "accent": CARD_ACCENTS["friend"],
            "source_metrics": {
                "shared_nights": duo["shared_nights"],
                "one_on_one_nights": duo["one_on_one_nights"],
                "duo_score": duo["duo_score"],
            },
        })

    # Card 6: Personality
    if pp:
        cards.append({
            "id": "personality", "type": "personality",
            "title": "Your Night-Out Personality",
            "primary_value": pp["archetype"],
            "secondary_value": None,
            "caption": pp["caption"],
            "confidence": pp["score"],
            "gradient": CARD_GRADIENTS["personality"],
            "accent": CARD_ACCENTS["personality"],
            "source_metrics": pp["evidence"],
        })

    # Card 7: Danger hour
    if dh is not None:
        cards.append({
            "id": "danger_hour", "type": "time",
            "title": "Your Danger Hour",
            "primary_value": f"{dh:02d}:00",
            "secondary_value": f"{_money(dhs)} spent around this time",
            "caption": f"You spent {_money(dhs)} around this hour. Your wallet deserves a bedtime.",
            "confidence": 0.9,
            "gradient": CARD_GRADIENTS["time"],
            "accent": CARD_ACCENTS["time"],
            "source_metrics": {
                "danger_hour": dh,
                "danger_hour_spend": _money(dhs),
                "most_active_month": s["most_active_month"],
                "favorite_day": s["favorite_day"],
            },
        })

    # Card 8: Most chaotic night
    if chaos.get("title"):
        cards.append({
            "id": "chaos_night", "type": "chaos",
            "title": "Most Chaotic Night",
            "primary_value": chaos["title"],
            "secondary_value": f"chaos score: {chaos['score']}",
            "caption": (
                f"{chaos.get('topups', 0)} top-ups. {chaos.get('withdrawals', 0)} walked out. "
                f"{chaos.get('plan_changes', 0)} plan changes. Somehow, everyone survived."
            ),
            "confidence": 0.92,
            "gradient": CARD_GRADIENTS["chaos"],
            "accent": CARD_ACCENTS["chaos"],
            "source_metrics": {
                "chaos_score": chaos["score"],
                "topups": chaos.get("topups", 0),
                "withdrawals": chaos.get("withdrawals", 0),
                "plan_changes": chaos.get("plan_changes", 0),
                "over_budget_pct": chaos.get("over_budget_pct", 0),
            },
        })

    # Card 9: Top venue
    if venue["name"] and venue["name"] != "Unknown":
        cards.append({
            "id": "top_venue", "type": "venue",
            "title": "Your Top Venue",
            "primary_value": venue["name"],
            "secondary_value": f"{venue['visit_count']} visits",
            "caption": f"You ended up here {venue['visit_count']} times. Coincidence? The data says no.",
            "confidence": 0.96,
            "gradient": CARD_GRADIENTS["venue"],
            "accent": CARD_ACCENTS["venue"],
            "source_metrics": {
                "venue_name": venue["name"],
                "visit_count": venue["visit_count"],
                "unique_venues_total": s["unique_venues"],
            },
        })

    # Card 10: Prediction
    cards.append({
        "id": "prediction", "type": "prediction",
        "title": f"{year + 1} Prediction",
        "primary_value": None,
        "secondary_value": None,
        "caption": f"Based on {s['total_nights']} nights and {s['total_topups']} top-ups, the data predicts you'll do it all again.",
        "confidence": 0.42,
        "gradient": CARD_GRADIENTS["prediction"],
        "accent": CARD_ACCENTS["prediction"],
        "source_metrics": {"total_nights": s["total_nights"], "total_pooled": s["total_pooled"]},
    })

    # Card 11: Share
    cards.append({
        "id": "share", "type": "share",
        "title": "Share Your Afterglow",
        "primary_value": None,
        "secondary_value": None,
        "caption": "Made from real nights, real receipts, and real financial chaos.",
        "confidence": 1.0,
        "gradient": CARD_GRADIENTS["share"],
        "accent": CARD_ACCENTS["share"],
        "source_metrics": {},
    })

    return cards


# ── AI copy generation — delegates to the orchestrator in agent_service ────────

async def generate_ai_copy(metrics: dict, privacy: dict, year: int) -> dict:
    """
    Build a privacy-safe metrics payload and delegate to the orchestrator
    (agent_service.generate_afterglow_copy → _run_agent_loop).
    Data computation stays here; all AI calls go through the orchestrator.
    """
    s = metrics["summary"]
    bf = metrics["best_friend"]
    chaos = metrics["chaos"]
    pp = metrics["primary_personality"]

    safe_metrics: dict = {
        "year": year,
        "total_nights": s["total_nights"],
        "total_pooled": s["total_pooled"],
        "total_topups": s["total_topups"],
        "unique_friends": s["unique_friends"],
        "most_active_month": s["most_active_month"],
        "favorite_day": s["favorite_day"],
        "best_friend_nights": bf["shared_nights"],
        "chaos_night_title": chaos.get("title"),
        "chaos_night_score": chaos.get("score", 0),
        "personality": pp["archetype"] if pp else "Night Out Regular",
        "danger_hour": metrics.get("danger_hour"),
        "top_venue": metrics.get("top_venue", {}).get("name"),
    }

    if not privacy.get("hide_friend_names"):
        safe_metrics["best_friend_name"] = bf.get("name")
        safe_metrics["duo_name"] = metrics.get("duo", {}).get("name")

    if not privacy.get("hide_money_amounts"):
        safe_metrics["total_refunded"] = s["total_refunded"]

    try:
        return await _orchestrate_copy(safe_metrics, privacy, year)
    except Exception as exc:
        log.warning("Afterglow AI copy failed: %s", exc)
        return {}


# ── Public interface ───────────────────────────────────────────────────────────

def apply_privacy(data: dict, privacy: dict) -> dict:
    if not privacy.get("private_mode"):
        return data
    # In full private mode, mask names and money in summary
    s = data.get("summary", {})
    s["total_pooled"] = "hidden"
    s["total_spent"] = "hidden"
    return data


async def get_personal_afterglow(
    db: Session,
    user_id: str,
    year: int,
    privacy: dict | None = None,
) -> dict:
    privacy = privacy or {}
    source = load_source_data(db, user_id, year)
    metrics = compute_metrics(source, user_id)
    metrics["user_id"] = user_id
    cards = build_cards(metrics, privacy, year)
    ai = await generate_ai_copy(metrics, privacy, year)

    # Enrich card captions from AI where available
    ai_captions = ai.get("card_captions", {})
    for card in cards:
        if card["id"] in ai_captions:
            card["caption"] = ai_captions[card["id"]]

    return {
        "year": year,
        "user_id": user_id,
        "mode": "personal",
        "headline": ai.get("headline", f"Your {year} Afterglow"),
        "subtitle": ai.get("subtitle", "Friends, funds, and questionable decisions."),
        "summary": metrics["summary"],
        "cards": cards,
        "personalities": metrics["personalities"],
        "awards": [],
        "friend_insights": list(metrics["friend_details"].values())[:5],
        "ai_captions": ai,
        "privacy": privacy,
    }


async def get_group_afterglow(
    db: Session,
    night_id: str,
    year: int,
    privacy: dict | None = None,
) -> dict:
    """Group Afterglow for a specific NightOut's attendees."""
    privacy = privacy or {}
    night = db.get(NightOut, night_id)
    if not night:
        return {"error": "Night out not found"}

    participants = db.query(Participant).filter(Participant.night_out_id == night_id).all()
    entries = db.query(LedgerEntry).filter(LedgerEntry.night_out_id == night_id).all()
    receipts = db.query(Receipt).filter(Receipt.night_out_id == night_id).all()

    active = [p for p in participants if p.status not in ("withdrawn", "balance_blocked")]
    n_active = len(active)

    total_pooled = sum(p.contributed_cents for p in active)
    total_spent = sum(e.amount_cents for e in entries if e.entry_type == LedgerEntryType.POOL_SPEND)
    topups = sum(1 for e in entries if e.entry_type == LedgerEntryType.POOL_TOPUP)
    refunds = sum(e.amount_cents for e in entries if e.entry_type == LedgerEntryType.POOL_REFUND)

    # Group awards
    organiser = next((p for p in active if p.user_id == night.organiser_id), None)
    most_items_participant = None
    max_items = 0
    for p in active:
        items_count = sum(
            1 for r in receipts
            for item in (r.line_items or [])
            if item.get("tagged_to") == p.user_id
        )
        if items_count > max_items:
            max_items = items_count
            most_items_participant = p

    awards = []
    if organiser:
        awards.append({"award": "Group CFO", "winner": organiser.name, "reason": "Organised the night and handled the pool"})
    if most_items_participant and most_items_participant.user_id != (organiser.user_id if organiser else None):
        awards.append({"award": "Snack Captain", "winner": most_items_participant.name, "reason": f"Tagged on the most receipt items ({max_items})"})
    ghost = max(
        (p for p in participants if p.status == "withdrawn"),
        key=lambda p: p.created_at,
        default=None,
    )
    if ghost:
        awards.append({"award": "The Ghost", "winner": ghost.name, "reason": "Withdrew from the night"})

    return {
        "year": year,
        "night_id": night_id,
        "mode": "group",
        "headline": f"Group Afterglow — {night.title}",
        "subtitle": "Friends, funds, and questionable decisions.",
        "summary": {
            "night_title": night.title,
            "total_participants": len(participants),
            "active_participants": n_active,
            "total_pooled": round(total_pooled / 100, 2),
            "total_spent": round(total_spent / 100, 2),
            "total_refunded": round(refunds / 100, 2),
            "total_topups": topups,
            "avg_per_person": round(total_pooled / max(n_active, 1) / 100, 2),
            "total_receipts": len(receipts),
        },
        "awards": awards,
        "participants": [{"name": p.name, "contributed": round(p.contributed_cents / 100, 2), "status": p.status} for p in participants],
        "privacy": privacy,
    }
