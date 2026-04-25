#!/usr/bin/env python3
"""Analyze current database state for spending patterns."""

from database import SessionLocal
from models import NightOut, Participant, LedgerEntry, Receipt
from sqlalchemy import func

db = SessionLocal()

print("=" * 70)
print("DATABASE ANALYSIS - Night Out Pool")
print("=" * 70)

# ── Summary counts ────────────────────────────────────────────────────────────
print("\n📊 RECORD COUNTS")
print(f"  Night Outs:      {db.query(NightOut).count()}")
print(f"  Participants:    {db.query(Participant).count()}")
print(f"  Ledger Entries:  {db.query(LedgerEntry).count()}")
print(f"  Receipts:        {db.query(Receipt).count()}")

# ── Night Outs breakdown ──────────────────────────────────────────────────────
print("\n🌙 NIGHT OUTS BY STATUS")
status_counts = db.query(
    NightOut.status, func.count(NightOut.id)
).group_by(NightOut.status).all()
for status, count in status_counts:
    print(f"  {status.ljust(20)}: {count}")

# ── Pool balances ─────────────────────────────────────────────────────────────
print("\n💰 POOL BALANCES")
total_pooled = db.query(func.sum(NightOut.pool_balance_cents)).scalar() or 0
print(f"  Total across all pools: €{total_pooled / 100:.2f}")

nights_with_balance = db.query(NightOut).filter(NightOut.pool_balance_cents > 0).all()
if nights_with_balance:
    print(f"\n  Active pools:")
    for n in nights_with_balance:
        print(f"    • {n.title[:40]}: €{n.pool_balance_cents / 100:.2f} ({n.status})")

# ── Participant stats ─────────────────────────────────────────────────────────
print("\n👥 PARTICIPANT STATS")
participant_status = db.query(
    Participant.status, func.count(Participant.id)
).group_by(Participant.status).all()
for status, count in participant_status:
    print(f"  {status.ljust(20)}: {count}")

total_contributed = db.query(func.sum(Participant.contributed_cents)).scalar() or 0
print(f"\n  Total contributed:  €{total_contributed / 100:.2f}")

avg_buffer = db.query(func.avg(Participant.buffer_pct)).scalar() or 0
print(f"  Avg buffer %:       {avg_buffer:.1f}%")

total_buffer = db.query(func.sum(Participant.pending_buffer_cents)).scalar() or 0
print(f"  Total pending buffers: €{total_buffer / 100:.2f} (not pooled)")

# ── Ledger analysis ───────────────────────────────────────────────────────────
print("\n📒 LEDGER ENTRIES BY TYPE")
ledger_types = db.query(
    LedgerEntry.entry_type, 
    func.count(LedgerEntry.id),
    func.sum(LedgerEntry.amount_cents)
).group_by(LedgerEntry.entry_type).all()

for entry_type, count, total_cents in ledger_types:
    total_cents = total_cents or 0
    print(f"  {entry_type.ljust(20)}: {count} entries, €{total_cents / 100:.2f}")

# ── Spending patterns ─────────────────────────────────────────────────────────
print("\n💸 SPENDING ANALYSIS")
spend_entries = db.query(LedgerEntry).filter(
    LedgerEntry.entry_type == "pool_spend"
).all()

if spend_entries:
    total_spent = sum(e.amount_cents for e in spend_entries)
    avg_spend = total_spent / len(spend_entries)
    print(f"  Total spent:        €{total_spent / 100:.2f}")
    print(f"  Avg spend per entry: €{avg_spend / 100:.2f}")
    print(f"  Number of spends:    {len(spend_entries)}")
    
    print(f"\n  Recent spends:")
    for e in sorted(spend_entries, key=lambda x: x.created_at, reverse=True)[:5]:
        print(f"    • €{e.amount_cents / 100:.2f} - {e.description[:50]}")
else:
    print("  No spending recorded yet")

# ── Receipts ──────────────────────────────────────────────────────────────────
print("\n🧾 RECEIPTS")
receipts = db.query(Receipt).all()
if receipts:
    total_receipt_value = sum(r.total_cents for r in receipts)
    print(f"  Total receipt value: €{total_receipt_value / 100:.2f}")
    print(f"  Avg per receipt:     €{total_receipt_value / len(receipts) / 100:.2f}")
    
    with_ocr = sum(1 for r in receipts if r.ocr_text)
    with_items = sum(1 for r in receipts if r.line_items)
    print(f"  With OCR text:       {with_ocr}/{len(receipts)}")
    print(f"  With line items:     {with_items}/{len(receipts)}")
else:
    print("  No receipts uploaded yet")

# ── Data quality for ML/analysis ──────────────────────────────────────────────
print("\n🔬 DATA QUALITY FOR SPENDING ANALYSIS")

# Check if we have enough data for personalization
participants_with_history = db.query(Participant).filter(
    Participant.contributed_cents > 0
).count()
print(f"  Participants with contributions: {participants_with_history}")

nights_with_spends = db.query(NightOut).join(LedgerEntry).filter(
    LedgerEntry.entry_type == "pool_spend"
).distinct().count()
print(f"  Nights with recorded spends:     {nights_with_spends}")

# Check for complete night outs (done status with settlement data)
completed_nights = db.query(NightOut).filter(
    NightOut.status == "done"
).count()
print(f"  Completed nights (done):         {completed_nights}")

# Participants with preferences
with_prefs = db.query(Participant).filter(
    Participant.preferences.isnot(None)
).count()
print(f"  Participants with preferences:   {with_prefs}")

print("\n" + "=" * 70)
print("RECOMMENDATIONS FOR SPENDING ANALYSIS")
print("=" * 70)

if completed_nights == 0:
    print("⚠️  No completed nights yet - need full lifecycle data for analysis")
else:
    print(f"✅ {completed_nights} completed night(s) available for historical analysis")

if participants_with_history < 10:
    print(f"⚠️  Only {participants_with_history} participants with contribution history")
    print("   Need more users for robust personalization")
else:
    print(f"✅ {participants_with_history} participants with history - good for analysis")

if len(spend_entries) < 5:
    print(f"⚠️  Only {len(spend_entries)} spending records - need more for pattern analysis")
else:
    print(f"✅ {len(spend_entries)} spending records - sufficient for basic analysis")

print("\n💡 NEXT STEPS:")
print("  1. Complete at least 2-3 full night out cycles (create → spend → settle)")
print("  2. Record detailed spending with descriptions for categorization")
print("  3. Collect receipt data with line items for granular analysis")
print("  4. Implement Qdrant for vector-based similarity search on spending patterns")
print("  5. Build ML model for buffer % personalization based on variance")

db.close()
