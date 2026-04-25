#!/usr/bin/env python3
"""
Generate spending insights and patterns for ML/personalization.
This shows what data is available for buffer % personalization.
"""

import json
from collections import defaultdict
from database import SessionLocal
from models import NightOut, Participant, LedgerEntry, Receipt

db = SessionLocal()

print("=" * 70)
print("SPENDING INSIGHTS & PERSONALIZATION DATA")
print("=" * 70)

# ── Per-participant spending patterns ─────────────────────────────────────────
print("\n👤 PER-PARTICIPANT ANALYSIS")

participants = db.query(Participant).all()
participant_stats = {}

for p in participants:
    night = db.query(NightOut).filter(NightOut.id == p.night_out_id).first()
    if not night:
        continue
    
    # Get all spends for this night
    spends = db.query(LedgerEntry).filter(
        LedgerEntry.night_out_id == p.night_out_id,
        LedgerEntry.entry_type == "pool_spend"
    ).all()
    
    total_spent = sum(e.amount_cents for e in spends)
    active_count = len([x for x in night.participants if x.status in ["joined", "confirmed"]])
    
    if active_count > 0:
        expected_share = total_spent // active_count
        actual_contributed = p.contributed_cents
        variance = actual_contributed - expected_share
        
        participant_stats[p.name] = {
            "nights_joined": 1,
            "total_contributed_cents": actual_contributed,
            "expected_share_cents": expected_share,
            "variance_cents": variance,
            "buffer_pct": float(p.buffer_pct),
            "pending_buffer_cents": p.pending_buffer_cents,
            "status": p.status,
            "preferences": p.preferences or {},
        }

for name, stats in participant_stats.items():
    print(f"\n  {name}")
    print(f"    Contributed:     €{stats['total_contributed_cents'] / 100:.2f}")
    print(f"    Expected share:  €{stats['expected_share_cents'] / 100:.2f}")
    print(f"    Variance:        €{stats['variance_cents'] / 100:+.2f}")
    print(f"    Buffer %:        {stats['buffer_pct']:.1f}%")
    print(f"    Pending buffer:  €{stats['pending_buffer_cents'] / 100:.2f}")
    print(f"    Status:          {stats['status']}")
    if stats['preferences']:
        print(f"    Preferences:     {json.dumps(stats['preferences'], indent=20)}")

# ── Night-by-night breakdown ──────────────────────────────────────────────────
print("\n\n🌙 NIGHT-BY-NIGHT SPENDING BREAKDOWN")

nights = db.query(NightOut).all()
for night in nights:
    if night.pool_balance_cents == 0 and not night.participants:
        continue
    
    print(f"\n  📅 {night.title} ({night.status})")
    print(f"     Organizer: {night.organiser_name}")
    print(f"     Pool balance: €{night.pool_balance_cents / 100:.2f}")
    print(f"     Target pp: €{night.target_contribution_cents / 100:.2f}")
    
    # Participants
    active = [p for p in night.participants if p.status in ["joined", "confirmed"]]
    print(f"     Participants: {len(active)}")
    for p in active:
        print(f"       • {p.name}: €{p.contributed_cents / 100:.2f} contributed")
    
    # Spending
    spends = db.query(LedgerEntry).filter(
        LedgerEntry.night_out_id == night.id,
        LedgerEntry.entry_type == "pool_spend"
    ).all()
    
    if spends:
        total_spent = sum(e.amount_cents for e in spends)
        print(f"     Total spent: €{total_spent / 100:.2f}")
        print(f"     Spend entries:")
        for e in spends:
            print(f"       • €{e.amount_cents / 100:.2f} - {e.description}")
    
    # Receipts
    receipts = db.query(Receipt).filter(Receipt.night_out_id == night.id).all()
    if receipts:
        print(f"     Receipts: {len(receipts)}")
        for r in receipts:
            print(f"       • {r.filename}: €{r.total_cents / 100:.2f}")
            if r.line_items:
                print(f"         Line items: {len(r.line_items)}")

# ── Spending categories ───────────────────────────────────────────────────────
print("\n\n📊 SPENDING CATEGORIES (from descriptions)")

category_map = {
    "bar": ["bar", "drinks", "cocktail"],
    "restaurant": ["restaurant", "dinner", "food", "lunch"],
    "club": ["club", "entry", "cover"],
    "transport": ["taxi", "uber", "transport"],
    "refund": ["refund", "settlement"],
    "other": [],
}

categorized = defaultdict(lambda: {"count": 0, "total_cents": 0})

all_spends = db.query(LedgerEntry).filter(
    LedgerEntry.entry_type == "pool_spend"
).all()

for spend in all_spends:
    desc_lower = spend.description.lower()
    matched = False
    
    for category, keywords in category_map.items():
        if any(kw in desc_lower for kw in keywords):
            categorized[category]["count"] += 1
            categorized[category]["total_cents"] += spend.amount_cents
            matched = True
            break
    
    if not matched:
        categorized["other"]["count"] += 1
        categorized["other"]["total_cents"] += spend.amount_cents

for category, data in sorted(categorized.items(), key=lambda x: x[1]["total_cents"], reverse=True):
    if data["count"] > 0:
        avg = data["total_cents"] / data["count"]
        print(f"  {category.ljust(15)}: {data['count']} entries, €{data['total_cents'] / 100:.2f} total, €{avg / 100:.2f} avg")

# ── ML Features for buffer personalization ────────────────────────────────────
print("\n\n🤖 ML FEATURES FOR BUFFER PERSONALIZATION")
print("\nCurrent approach: Fixed 10% buffer for all users")
print("\nData available for personalization:")

features_available = []

if len(participant_stats) > 0:
    features_available.append("✅ Per-user contribution history")
    features_available.append("✅ Variance from expected share")
    features_available.append("✅ User preferences (activities, dietary)")

if len(all_spends) > 5:
    features_available.append("✅ Spending patterns by category")

completed = db.query(NightOut).filter(NightOut.status == "done").count()
if completed > 0:
    features_available.append(f"✅ {completed} completed night(s) for historical analysis")

if len(receipts) > 0:
    features_available.append(f"✅ {len(receipts)} receipts with line-item data")

for feature in features_available:
    print(f"  {feature}")

print("\n📈 RECOMMENDED BUFFER PERSONALIZATION APPROACH:")
print("""
  1. Calculate per-user spending variance across multiple nights
  2. Use standard deviation of (actual_spend - expected_share)
  3. Set buffer % = min(25%, max(5%, 1.5 * std_dev_pct))
  4. Factor in preferences (e.g., "cocktails" → higher buffer)
  5. Use Qdrant to find similar users and inherit their buffer patterns
  
  Example calculation:
    User A: 3 nights, variance = [+€5, -€2, +€8]
    Std dev = €5.29
    Avg spend = €50
    Variance % = 10.6%
    Suggested buffer = 1.5 * 10.6% = 15.9% → round to 16%
""")

print("\n⚠️  CURRENT LIMITATION:")
print("  Not enough historical data per user (need 3+ nights per person)")
print("  Currently using default 10% for all users")

print("\n💡 TO ENABLE PERSONALIZATION:")
print("  1. Run 5-10 complete night out cycles with different users")
print("  2. Implement Qdrant for user similarity matching")
print("  3. Build variance calculation in agent_service.compute_buffer_pct()")
print("  4. Store historical features in a separate analytics table")

db.close()
