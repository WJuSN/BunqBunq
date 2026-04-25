#!/usr/bin/env python
"""
Afterglow demo data seed script.
Run from backend/ directory: python afterglow_seed.py [--force]

Creates 12 nights in 2025 with realistic participant, ledger, and receipt data
to demonstrate all Afterglow analytics cards.
"""

import sys
import uuid
from datetime import datetime

sys.path.insert(0, ".")

from database import SessionLocal, engine, Base
from models import (
    NightOut, NightOutStatus, Participant, ParticipantStatus,
    LedgerEntry, LedgerEntryType, Receipt,
)

Base.metadata.create_all(bind=engine)

SEED_NS = uuid.UUID("12345678-0000-0000-abcd-567812345678")

def sid(key: str) -> str:
    return str(uuid.uuid5(SEED_NS, key))


# ── Friends ────────────────────────────────────────────────────────────────────
DEMO_USER = "demo_arhan"
FRIENDS = {
    "sara":   ("friend_sara",   "Sara"),
    "noor":   ("friend_noor",   "Noor"),
    "emma":   ("friend_emma",   "Emma"),
    "daniel": ("friend_daniel", "Daniel"),
    "max":    ("friend_max",    "Max"),
    "lena":   ("friend_lena",   "Lena"),
    "tom":    ("friend_tom",    "Tom"),
    "yuki":   ("friend_yuki",   "Yuki"),
}

def fid(key: str) -> str: return FRIENDS[key][0]
def fname(key: str) -> str: return FRIENDS[key][1]


# ── Night out definitions ──────────────────────────────────────────────────────
def dt(month, day, hour=19, minute=0):
    return datetime(2025, month, day, hour, minute)

NIGHTS = [
    {
        "key": "night_01",
        "title": "Pre-NYE Drinks",
        "organiser": DEMO_USER,
        "date": dt(1, 15),
        "city": "Amsterdam",
        "target_cents": 2000,
        "plan_version": 1,
        "friends": ["sara", "noor", "emma"],
        "withdrawn": [],
        "venues": [
            ("Café de Spelonk", "bar", "Leidseplein 10, Amsterdam", 1200),
            ("Club Paradiso", "night_club", "Weteringschans 6, Amsterdam", 800),
        ],
        "spends": [(dt(1,15,21), 2500), (dt(1,15,23), 3000), (dt(1,16,1), 5000)],
        "topups": [],
        "refunds": [(dt(1,16,3), 800)],
    },
    {
        "key": "night_02",
        "title": "Valentine's Pre-game",
        "organiser": DEMO_USER,
        "date": dt(2, 7),
        "city": "Amsterdam",
        "target_cents": 2000,
        "plan_version": 1,
        "friends": ["sara", "noor"],
        "withdrawn": [],
        "venues": [
            ("Café de Spelonk", "bar", "Leidseplein 10, Amsterdam", 2000),
        ],
        "spends": [(dt(2,7,21), 2000), (dt(2,7,23), 2000)],
        "topups": [],
        "refunds": [(dt(2,8,0), 200)],
    },
    {
        "key": "night_03",
        "title": "Sara's Birthday",
        "organiser": fid("sara"),
        "date": dt(3, 22),
        "city": "Amsterdam",
        "target_cents": 2500,
        "plan_version": 2,
        "friends": ["sara", "emma", "daniel", "lena", "max"],
        "withdrawn": [],
        "venues": [
            ("Brasserie Oud-Zuid", "restaurant", "Van Baerlestraat 25, Amsterdam", 1500),
            ("Karaoke Palace", "karaoke", "Reguliersbreestraat 44, Amsterdam", 1000),
        ],
        "spends": [(dt(3,22,20), 4000), (dt(3,22,22), 5000), (dt(3,23,0), 3000)],
        "topups": [(dt(3,22,23), 2000)],
        "refunds": [(dt(3,23,2), 1000)],
    },
    {
        "key": "night_04",
        "title": "Rotterdam Trip",
        "organiser": DEMO_USER,
        "date": dt(4, 5),
        "city": "Rotterdam",
        "target_cents": 2000,
        "plan_version": 1,
        "friends": ["sara", "noor", "emma", "daniel"],
        "withdrawn": [],
        "venues": [
            ("Beach Bar Rooftop", "bar", "Boompjeskade 10, Rotterdam", 1200),
            ("De Luifel", "restaurant", "Oude Haven 8, Rotterdam", 800),
        ],
        "spends": [(dt(4,5,20), 3000), (dt(4,5,22), 3000), (dt(4,6,1), 2000)],
        "topups": [],
        "refunds": [(dt(4,6,2), 500)],
    },
    {
        "key": "night_05",
        "title": "Mayday Celebrations",
        "organiser": DEMO_USER,
        "date": dt(5, 10),
        "city": "Amsterdam",
        "target_cents": 2000,
        "plan_version": 1,
        "friends": ["sara", "noor", "lena", "tom"],
        "withdrawn": [],
        "venues": [
            ("Café de Spelonk", "bar", "Leidseplein 10, Amsterdam", 1000),
            ("Brasserie Oud-Zuid", "restaurant", "Van Baerlestraat 25, Amsterdam", 1000),
        ],
        "spends": [(dt(5,10,20), 2500), (dt(5,10,22), 3000)],
        "topups": [],
        "refunds": [(dt(5,11,0), 500)],
    },
    {
        "key": "night_06",
        "title": "Karaoke Friday",
        "organiser": DEMO_USER,
        "date": dt(6, 20),
        "city": "Amsterdam",
        "target_cents": 3000,
        "plan_version": 5,
        "friends": ["sara", "noor", "emma", "daniel", "max", "lena"],
        "withdrawn": ["max"],
        "venues": [
            ("Café de Spelonk", "bar", "Leidseplein 10, Amsterdam", 800),
            ("Karaoke Palace", "karaoke", "Reguliersbreestraat 44, Amsterdam", 1200),
            ("Club Paradiso", "night_club", "Weteringschans 6, Amsterdam", 600),
            ("Bar Alto", "bar", "Korte Leidsedwarsstraat 115, Amsterdam", 400),
        ],
        "spends": [
            (dt(6,20,20), 3000),
            (dt(6,20,22), 8000),
            (dt(6,21,0), 6000),
            (dt(6,21,1), 12000),
            (dt(6,21,2), 5000),
        ],
        "topups": [
            (dt(6,20,22), 2000),
            (dt(6,20,23), 2000),
            (dt(6,21,0,30), 2000),
            (dt(6,21,1,30), 3000),
        ],
        "refunds": [],
    },
    {
        "key": "night_07",
        "title": "Beach Bar Summer",
        "organiser": DEMO_USER,
        "date": dt(7, 19),
        "city": "Rotterdam",
        "target_cents": 1500,
        "plan_version": 1,
        "friends": ["noor"],
        "withdrawn": [],
        "venues": [
            ("Beach Bar Rooftop", "bar", "Boompjeskade 10, Rotterdam", 1500),
        ],
        "spends": [(dt(7,19,20), 1500), (dt(7,19,22), 1000)],
        "topups": [],
        "refunds": [(dt(7,19,23), 500)],
    },
    {
        "key": "night_08",
        "title": "Max's Leaving Party",
        "organiser": fid("max"),
        "date": dt(8, 30),
        "city": "Amsterdam",
        "target_cents": 2500,
        "plan_version": 2,
        "friends": ["sara", "emma", "daniel", "yuki"],
        "withdrawn": [],
        "venues": [
            ("Brasserie Oud-Zuid", "restaurant", "Van Baerlestraat 25, Amsterdam", 1500),
            ("Club Paradiso", "night_club", "Weteringschans 6, Amsterdam", 1000),
        ],
        "spends": [(dt(8,30,20), 5000), (dt(8,30,23), 5000), (dt(8,31,1), 4000)],
        "topups": [(dt(8,31,0), 3000)],
        "refunds": [(dt(8,31,2), 1000)],
    },
    {
        "key": "night_09",
        "title": "Antwerp Day Trip",
        "organiser": DEMO_USER,
        "date": dt(9, 13),
        "city": "Antwerp",
        "target_cents": 2000,
        "plan_version": 1,
        "friends": ["sara", "noor", "emma"],
        "withdrawn": [],
        "venues": [
            ("ZBar", "bar", "Groenplaats 14, Antwerp", 1000),
            ("Grand Café Opera", "restaurant", "Meir 4, Antwerp", 1000),
        ],
        "spends": [(dt(9,13,20), 3000), (dt(9,13,22), 3500)],
        "topups": [],
        "refunds": [(dt(9,13,23), 500)],
    },
    {
        "key": "night_10",
        "title": "Autumn Pub Crawl",
        "organiser": DEMO_USER,
        "date": dt(10, 11),
        "city": "Amsterdam",
        "target_cents": 2000,
        "plan_version": 2,
        "friends": ["sara", "daniel", "lena", "tom"],
        "withdrawn": [],
        "venues": [
            ("Café de Spelonk", "bar", "Leidseplein 10, Amsterdam", 800),
            ("Brasserie Oud-Zuid", "restaurant", "Van Baerlestraat 25, Amsterdam", 700),
            ("Karaoke Palace", "karaoke", "Reguliersbreestraat 44, Amsterdam", 500),
        ],
        "spends": [(dt(10,11,20), 3000), (dt(10,11,22), 3000), (dt(10,12,0), 2500)],
        "topups": [(dt(10,11,23), 2000)],
        "refunds": [(dt(10,12,1), 500)],
    },
    {
        "key": "night_11",
        "title": "Noor's Night",
        "organiser": fid("noor"),
        "date": dt(11, 8),
        "city": "Amsterdam",
        "target_cents": 2000,
        "plan_version": 1,
        "friends": ["noor"],
        "withdrawn": [],
        "venues": [
            ("Café de Spelonk", "bar", "Leidseplein 10, Amsterdam", 2000),
        ],
        "spends": [(dt(11,8,20), 1500), (dt(11,8,23), 1500)],
        "topups": [],
        "refunds": [(dt(11,9,0), 500)],
    },
    {
        "key": "night_12",
        "title": "Winter Wrap",
        "organiser": DEMO_USER,
        "date": dt(12, 14),
        "city": "Amsterdam",
        "target_cents": 2500,
        "plan_version": 2,
        "friends": ["sara", "noor", "emma", "daniel", "lena", "yuki"],
        "withdrawn": [],
        "venues": [
            ("Café de Spelonk", "bar", "Leidseplein 10, Amsterdam", 800),
            ("Brasserie Oud-Zuid", "restaurant", "Van Baerlestraat 25, Amsterdam", 900),
            ("Club Paradiso", "night_club", "Weteringschans 6, Amsterdam", 800),
        ],
        "spends": [(dt(12,14,20), 4000), (dt(12,14,22), 5000), (dt(12,15,1), 8000)],
        "topups": [(dt(12,14,23), 3000)],
        "refunds": [(dt(12,15,2), 1500)],
    },
]


# ── Receipt definitions ────────────────────────────────────────────────────────
RECEIPTS = [
    {
        "key": "receipt_01", "night_key": "night_01",
        "uploaded_by": DEMO_USER, "total_cents": 2200,
        "tagged": [DEMO_USER, fid("sara"), fid("noor"), fid("emma")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Nachos", "amount_cents": 600, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Beer x2", "amount_cents": 1000, "category": "drinks", "tagged_to": fid("sara")},
            {"description": "Wine", "amount_cents": 700, "category": "drinks", "tagged_to": fid("noor")},
        ],
    },
    {
        "key": "receipt_02", "night_key": "night_03",
        "uploaded_by": fid("sara"), "total_cents": 3800,
        "tagged": [DEMO_USER, fid("sara"), fid("emma"), fid("daniel"), fid("lena"), fid("max")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Chips & Dip", "amount_cents": 550, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Prosecco x3", "amount_cents": 2100, "category": "drinks", "tagged_to": fid("sara")},
            {"description": "Birthday cake", "amount_cents": 700, "category": "food", "tagged_to": fid("lena")},
        ],
    },
    {
        "key": "receipt_03", "night_key": "night_05",
        "uploaded_by": DEMO_USER, "total_cents": 2800,
        "tagged": [DEMO_USER, fid("sara"), fid("noor"), fid("lena"), fid("tom")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Nachos", "amount_cents": 600, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Cocktails x4", "amount_cents": 2400, "category": "drinks", "tagged_to": fid("noor")},
        ],
    },
    {
        "key": "receipt_04", "night_key": "night_06",
        "uploaded_by": DEMO_USER, "total_cents": 4200,
        "tagged": [DEMO_USER, fid("sara"), fid("noor"), fid("emma"), fid("daniel"), fid("lena")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Popcorn", "amount_cents": 350, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Beer x4", "amount_cents": 2000, "category": "drinks", "tagged_to": fid("sara")},
            {"description": "Shots x6", "amount_cents": 1800, "category": "drinks", "tagged_to": fid("daniel")},
        ],
    },
    {
        "key": "receipt_05", "night_key": "night_06",
        "uploaded_by": fid("emma"), "total_cents": 7800,
        "tagged": [DEMO_USER, fid("sara"), fid("noor"), fid("emma"), fid("daniel"), fid("lena")],
        "items": [
            {"description": "Karaoke room (2h)", "amount_cents": 6000, "category": "activity", "tagged_to": fid("emma")},
            {"description": "Fries large", "amount_cents": 650, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Snack platter", "amount_cents": 1150, "category": "food", "tagged_to": DEMO_USER},
        ],
    },
    {
        "key": "receipt_06", "night_key": "night_07",
        "uploaded_by": DEMO_USER, "total_cents": 1850,
        "tagged": [DEMO_USER, fid("noor")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Rosé x2", "amount_cents": 1600, "category": "drinks", "tagged_to": fid("noor")},
        ],
    },
    {
        "key": "receipt_07", "night_key": "night_08",
        "uploaded_by": fid("max"), "total_cents": 5500,
        "tagged": [DEMO_USER, fid("sara"), fid("emma"), fid("daniel"), fid("yuki")],
        "items": [
            {"description": "Pizza x4", "amount_cents": 3600, "category": "food", "tagged_to": fid("daniel")},
            {"description": "Nachos", "amount_cents": 700, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Cocktails x3", "amount_cents": 1800, "category": "drinks", "tagged_to": fid("sara")},
        ],
    },
    {
        "key": "receipt_08", "night_key": "night_09",
        "uploaded_by": DEMO_USER, "total_cents": 2600,
        "tagged": [DEMO_USER, fid("sara"), fid("noor"), fid("emma")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Local beer x3", "amount_cents": 1350, "category": "drinks", "tagged_to": fid("emma")},
            {"description": "Chips", "amount_cents": 400, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Gin & tonic", "amount_cents": 900, "category": "drinks", "tagged_to": fid("noor")},
        ],
    },
    {
        "key": "receipt_09", "night_key": "night_10",
        "uploaded_by": DEMO_USER, "total_cents": 4800,
        "tagged": [DEMO_USER, fid("sara"), fid("daniel"), fid("lena"), fid("tom")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Nachos", "amount_cents": 800, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Karaoke room (1h)", "amount_cents": 4500, "category": "activity", "tagged_to": fid("lena")},
        ],
    },
    {
        "key": "receipt_10", "night_key": "night_11",
        "uploaded_by": fid("noor"), "total_cents": 2200,
        "tagged": [DEMO_USER, fid("noor")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Wine x2", "amount_cents": 1800, "category": "drinks", "tagged_to": fid("noor")},
        ],
    },
    {
        "key": "receipt_11", "night_key": "night_12",
        "uploaded_by": DEMO_USER, "total_cents": 5200,
        "tagged": [DEMO_USER, fid("sara"), fid("noor"), fid("emma"), fid("daniel"), fid("lena"), fid("yuki")],
        "items": [
            {"description": "Fries", "amount_cents": 450, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Snack platter", "amount_cents": 1200, "category": "food", "tagged_to": DEMO_USER},
            {"description": "Champagne x2", "amount_cents": 4000, "category": "drinks", "tagged_to": fid("sara")},
        ],
    },
]


# ── Seed runner ────────────────────────────────────────────────────────────────

def seed(force: bool = False):
    db = SessionLocal()
    try:
        existing = db.query(Participant).filter_by(user_id=DEMO_USER).first()
        if existing and not force:
            print("Demo data already seeded. Run with --force to re-seed.")
            return

        if existing and force:
            print("Removing existing demo data...")
            night_ids = [p.night_out_id for p in db.query(Participant).filter_by(user_id=DEMO_USER).all()]
            for nid in night_ids:
                db.query(Receipt).filter_by(night_out_id=nid).delete()
                db.query(LedgerEntry).filter_by(night_out_id=nid).delete()
                db.query(Participant).filter_by(night_out_id=nid).delete()
            for nid in night_ids:
                night = db.get(NightOut, nid)
                if night:
                    db.delete(night)
            db.commit()

        print("Seeding Afterglow demo data...")

        night_id_map: dict[str, str] = {}

        for nd in NIGHTS:
            nid = sid(nd["key"])
            night_id_map[nd["key"]] = nid

            plan_json = {
                "title": f"Night plan for {nd['title']}",
                "date": nd["date"].strftime("%Y-%m-%d"),
                "city": nd["city"],
                "estimated_total_per_person_cents": nd["target_cents"],
                "events": [
                    {
                        "order": i + 1,
                        "time": f"{19 + i + i}:00",
                        "venue_name": v[0],
                        "venue_type": v[1],
                        "address": v[2],
                        "maps_url": f"https://maps.google.com/?q={v[2].replace(' ', '+')}",
                        "estimated_spend_pp_cents": v[3],
                        "notes": "",
                    }
                    for i, v in enumerate(nd["venues"])
                ],
                "booking_links": [],
                "highlights": f"A great night in {nd['city']}.",
            }

            all_participants = [DEMO_USER] + [fid(f) for f in nd["friends"]]
            total_inflow = len(all_participants) * nd["target_cents"]

            night = NightOut(
                id=nid,
                title=nd["title"],
                organiser_id=nd["organiser"],
                organiser_name="Arhan" if nd["organiser"] == DEMO_USER else fname(next(k for k, v in FRIENDS.items() if v[0] == nd["organiser"])),
                status=NightOutStatus.DONE,
                target_contribution_cents=nd["target_cents"],
                low_balance_threshold_cents=500,
                min_join_balance_cents=nd["target_cents"],
                date_window_start=nd["date"],
                date_window_end=nd["date"],
                pool_balance_cents=0,
                plan_json=plan_json,
                plan_version=nd["plan_version"],
                created_at=nd["date"],
            )
            db.add(night)
            db.flush()

            # Participants
            for friend_key in nd["friends"]:
                uid, uname = FRIENDS[friend_key]
                status = ParticipantStatus.WITHDRAWN if friend_key in nd["withdrawn"] else ParticipantStatus.CONFIRMED
                p = Participant(
                    id=sid(f"{nd['key']}_{uid}"),
                    night_out_id=nid,
                    user_id=uid,
                    name=uname,
                    status=status,
                    contributed_cents=nd["target_cents"] if status != ParticipantStatus.WITHDRAWN else 0,
                    buffer_pct=10.0,
                    pending_buffer_cents=0,
                    created_at=nd["date"],
                )
                db.add(p)

            # Organiser/demo user participant
            arhan_status = ParticipantStatus.CONFIRMED
            arhan_p = Participant(
                id=sid(f"{nd['key']}_{DEMO_USER}"),
                night_out_id=nid,
                user_id=DEMO_USER,
                name="Arhan",
                status=arhan_status,
                contributed_cents=nd["target_cents"],
                buffer_pct=10.0,
                pending_buffer_cents=0,
                created_at=nd["date"],
            )
            db.add(arhan_p)

            # Ledger: contributions (POOL_INFLOW)
            for friend_key in nd["friends"]:
                uid, uname = FRIENDS[friend_key]
                if friend_key in nd["withdrawn"]:
                    continue
                entry = LedgerEntry(
                    id=sid(f"inflow_{nd['key']}_{uid}"),
                    night_out_id=nid,
                    entry_type=LedgerEntryType.POOL_INFLOW,
                    amount_cents=nd["target_cents"],
                    description=f"{uname} contributed",
                    created_at=nd["date"],
                )
                db.add(entry)

            # Arhan's contribution
            db.add(LedgerEntry(
                id=sid(f"inflow_{nd['key']}_arhan"),
                night_out_id=nid,
                entry_type=LedgerEntryType.POOL_INFLOW,
                amount_cents=nd["target_cents"],
                description="Arhan contributed",
                created_at=nd["date"],
            ))

            # Spends
            for i, (ts, amount) in enumerate(nd["spends"]):
                db.add(LedgerEntry(
                    id=sid(f"spend_{nd['key']}_{i}"),
                    night_out_id=nid,
                    entry_type=LedgerEntryType.POOL_SPEND,
                    amount_cents=amount,
                    description=f"Pool spend #{i+1}",
                    created_at=ts,
                ))

            # Topups
            for i, (ts, amount) in enumerate(nd["topups"]):
                db.add(LedgerEntry(
                    id=sid(f"topup_{nd['key']}_{i}"),
                    night_out_id=nid,
                    entry_type=LedgerEntryType.POOL_TOPUP,
                    amount_cents=amount,
                    description=f"Pool top-up #{i+1}",
                    created_at=ts,
                ))

            # Refunds
            for i, (ts, amount) in enumerate(nd["refunds"]):
                db.add(LedgerEntry(
                    id=sid(f"refund_{nd['key']}_{i}"),
                    night_out_id=nid,
                    entry_type=LedgerEntryType.POOL_REFUND,
                    amount_cents=amount,
                    description=f"Settlement refund",
                    created_at=ts,
                ))

        db.flush()

        # Receipts
        for rd in RECEIPTS:
            nid = night_id_map[rd["night_key"]]
            r = Receipt(
                id=sid(rd["key"]),
                night_out_id=nid,
                uploaded_by=rd["uploaded_by"],
                filename=f"{rd['key']}.jpg",
                file_path=f"uploads/{rd['key']}.jpg",
                total_cents=rd["total_cents"],
                line_items=rd["items"],
                tagged_participants=rd["tagged"],
                created_at=datetime(2025, 1, 1),
            )
            db.add(r)

        db.commit()
        print(f"Seeded {len(NIGHTS)} nights, {len(RECEIPTS)} receipts. Demo user: '{DEMO_USER}'")
        print("Call GET /api/afterglow/2025?user_id=demo_arhan to see the Afterglow.")

    except Exception as exc:
        db.rollback()
        print(f"Seed failed: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed(force="--force" in sys.argv)
