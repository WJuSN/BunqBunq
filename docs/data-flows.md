# Data Flows

End-to-end walkthroughs of the four core user journeys.

## Contents

- [Flow 1: Create & Invite](#flow-1-create--invite)
- [Flow 2: Join & Balance Gate](#flow-2-join--balance-gate)
- [Flow 3: Money Collection & AI Planning](#flow-3-money-collection--ai-planning)
- [Flow 4: Receipt Upload & Settlement](#flow-4-receipt-upload--settlement)

---

## Flow 1: Create & Invite

**Actor:** Organiser (e.g., Alice)

```
Alice opens /create
  │
  ├─ Fills: title="Birthday Night", organiser_name="Alice"
  │         target_contribution=€70, min_join_balance=€50
  │         quorum=2/3
  │
  └─► POST /api/night-outs
        Body: NightOutCreate schema
        │
        └─► DB INSERT night_outs (status=COLLECTING, pool_balance=0)
              │
              └─► Response: NightOut { id, title, status="COLLECTING", ... }
                    │
                    └─► Frontend: router.push(/night/{id})

Alice sees dashboard (/night/{id})
  │
  └─► GET /api/night-outs/{id}
        Returns full NightOut with empty participants[]
        │
        └─► Frontend: renders invite link
              "https://app.example.com/join/{id}"
              [Copy] button

Alice shares the link with friends
```

**Database state after this flow:**

| Table | New rows |
|-------|---------|
| `night_outs` | 1 row — status=COLLECTING |
| `participants` | 0 |
| `ledger_entries` | 0 |

---

## Flow 2: Join & Balance Gate

**Actor:** Participant (e.g., Bob)

```
Bob opens /join/{id}
  │
  └─► GET /api/night-outs/{id}    (load night details for display)

Bob fills: name="Bob", vibes=[dinner, cocktails], location="Jordaan"
           bunq_monetary_account_id="NL39BUNQ012345" (optional)
  │
  └─► POST /api/night-outs/{id}/join
        Body: { user_id, name, email, bunq_monetary_account_id, preferences }
        │
        ├─── bunq_client.get_balance_cents("NL39BUNQ012345")
        │     → GET /user/{uid}/monetary-account/{aid}
        │     → returns balance_cents=1500
        │
        ├─── balance_cents (1500) < min_join_balance_cents (5000)?
        │     YES →
        │       DB INSERT participants (status=BALANCE_BLOCKED)
        │       ledger_service.set_participant_buffer()
        │       Return HTTP 402 { detail, balance_cents=1500, required_cents=5000 }
        │
        └─── NO → (happy path, see below)

Frontend: catches 402
  └─► Renders balance gate UI:
        "Your balance: €15.00 | Required: €50.00"
        [Retry] button

Bob tops up Bunq wallet, taps [Retry]
  │
  └─► POST /api/night-outs/{id}/participants/{pid}/confirm-balance
        │
        ├─── bunq_client.get_balance_cents() → 6000
        ├─── 6000 >= 5000 ✓
        ├─── DB UPDATE participants SET status=JOINED
        └─── Return { status="JOINED", balance_cents=6000, required_cents=5000 }

Happy path (balance sufficient on first attempt):
  │
  ├─── DB INSERT participants (status=JOINED)
  ├─── bunq_client.create_bunq_me_link("Night out contribution – Birthday Night", 7000)
  │     → POST /user/{uid}/bunqme-tab
  │     → Returns bunq_me_url
  ├─── ledger_service.set_participant_buffer() → pending_buffer_cents=700
  └─── Return { participant, bunq_me_url, refund_iban }

Frontend: success state
  └─► Shows bunq_me_url as a clickable button
      Shows refund IBAN
      Shows link to /night/{id}
```

**Database state after this flow (happy path):**

| Table | New rows |
|-------|---------|
| `participants` | 1 row — status=JOINED, pending_buffer_cents=700 |
| `ledger_entries` | 0 (contribution not yet made) |

---

## Flow 3: Money Collection & AI Planning

**Actor:** Participants pay via Bunq, organiser generates plan

### 3a. Money Collection via Bunq Webhook

```
Bob taps the Bunq.me link → Bunq payment UI in browser
  │
  └─► Bob sends €70 to the night-out pool account
        Bunq processes payment

Bunq sends webhook notification
  └─► POST /api/webhooks/bunq
        Body (Bunq format):
        {
          "NotificationUrl": { "category": "PAYMENT", ... },
          "Payment": {
            "id": "bunq_payment_001",
            "amount": { "value": "70.00", "currency": "EUR" },
            "description": "nightout:a1b2c3d4 Bob",
            "alias": { "name": "Bob" }
          }
        }
        │
        ├─── Extract night_out_id from description regex: nightout:([a-f0-9-]+)
        ├─── DB SELECT night_out WHERE id=a1b2c3d4
        ├─── Match participant: find participant WHERE name ILIKE "Bob"
        │
        ├─── ledger_service.record_pool_inflow():
        │     ├─── Check: LedgerEntry WHERE idempotency_key="bunq_payment_001" → none
        │     ├─── DB INSERT ledger_entries (type=POOL_INFLOW, amount=7000, participant_id=Bob)
        │     ├─── DB UPDATE participants SET contributed_cents=7000
        │     └─── DB UPDATE night_outs SET pool_balance_cents += 7000
        │
        └─── Return HTTP 200 { status: "processed" }

Frontend (next time Alice loads /night/{id}):
  └─► GET /api/night-outs/{id}
        night.pool_balance_cents=7000
        participants[Bob].contributed_cents=7000
```

### 3b. AI Plan Generation

```
All 3 participants joined. Alice opens /night/{id}/plan

Alice fills: city="Amsterdam", extra_notes="avoid loud clubs"
  │
  └─► POST /api/night-outs/{id}/plan
        Body: { city="Amsterdam", extra_notes, budget_per_person_cents=7000 }
        │
        └─► agent_service.generate_plan(...)
              │
              ├─── Build Claude messages:
              │     System: "You are Night Out Planner..."
              │     User:   "Plan a night out in Amsterdam for 3 people, budget €70/pp..."
              │
              ├─── ITERATION 1: Call claude-sonnet-4-6
              │     Response: tool_use { search_venues("Amsterdam", ["bar","restaurant"]) }
              │
              ├─── Execute: maps_service.search_venues("Amsterdam", [...])
              │     → [if AWS creds] boto3 geo-places SearchText → 5 venues + GetPlace enrichment
              │     → [fallback] MOCK_VENUES[:5]
              │     Returns: [Brasserie Amsterdam, Golden Lion Pub, Jazz Café Alto, ...]
              │
              ├─── ITERATION 2: Feed tool result back to Claude
              │     Response: tool_use { get_travel_time("place_id_1", "place_id_2") }
              │
              ├─── Execute: maps_service.get_travel_time(...)
              │     → Haversine(52.366, 4.891, 52.374, 4.901) → ~12 min walk
              │
              ├─── ITERATION 3: Feed travel time back
              │     Response: stop_reason="end_turn"
              │     Content: ```json { "title": "...", "events": [...] } ```
              │
              ├─── Parse JSON from response
              ├─── DB UPDATE night_outs SET plan_json=<plan>, plan_version=1, status=AWAITING_CONFIRM
              └─── Return { plan, version: 1 }

Frontend:
  └─► Renders itinerary:
        19:00 Brasserie Amsterdam — dinner — ~€35/pp
        21:30 Golden Lion Pub    — cocktails — ~€25/pp
        23:00 Jazz Café Alto     — music — ~€15/pp
```

---

## Flow 4: Receipt Upload & Settlement

### 4a. Receipt Upload & Parsing

```
Night is over. Alice uploads a receipt.

Alice opens /night/{id}/receipts
  │
  └─► Alice selects bar_receipt.jpg, enters "Alice", total=€28

POST /api/night-outs/{id}/receipts (multipart/form-data)
  │
  ├─── Read file bytes
  │
  ├─── Attempt S3 upload:
  │     boto3.upload_fileobj(bytes, "nightout-receipts", "{night_id}/{uuid}_bar_receipt.jpg")
  │     [fallback if fails: save to uploads/{uuid}_bar_receipt.jpg]
  │
  ├─── Attempt Textract OCR:
  │     textract.detect_document_text(Document={"Bytes": bytes})
  │     → Lines: ["GOLDEN LION PUB", "2x Draft beer  16.00", "1x Cocktail  12.00", "Total: 28.00"]
  │     [fallback: mock text]
  │
  ├─── DB INSERT receipts (total_cents=2800, ocr_text="GOLDEN LION PUB\n2x Draft beer...")
  └─── Return Receipt object

Frontend: Shows receipt card with "Parse with AI" button

Alice taps "Parse with AI"
  │
  └─► POST /api/night-outs/{id}/receipts/{rid}/parse
        │
        └─► agent_service.parse_receipt_with_agent(ocr_text, participant_names=["Alice","Bob","Carol"])
              │
              ├─── Build Claude messages:
              │     System: "You are Receipt Settlement agent..."
              │     User:   "Parse: 'GOLDEN LION PUB\n2x Draft beer 16.00\n...'"
              │
              ├─── Claude responds with structured JSON (1-2 iterations)
              │
              └─── Returns:
                    {
                      "line_items": [
                        { "description": "2x Draft beer", "amount_cents": 1600 },
                        { "description": "1x Cocktail",   "amount_cents": 1200 }
                      ],
                      "splits": { "Alice": 933, "Bob": 933, "Carol": 934 },
                      "total_cents": 2800
                    }

DB UPDATE receipts SET line_items=[...]
Frontend: Renders line items below receipt card
```

### 4b. Settlement Calculation & Execution

```
Alice opens /night/{id}/settle

GET /api/night-outs/{id}/settlement
  │
  └─► ledger_service.compute_settlement(db, night_out):
        active_participants = [Alice(70), Bob(70), Carol(70)]  # 3 people
        n = 3
        total_spent = ledger POOL_SPEND entries: 2800 + 18000 = 20800  (bar tab + dinner)
        pool_balance = 21000  (3 × 7000)
        surplus = 21000 − 20800 = 200
        per_person_refund = 200 // 3 = 66  (cents)

        per participant:
          own_share = 20800 // 3 = 6933
          balance = 7000 − 6933 = 67
          pending_buffer = 700
          net = 67 + 66 = 133

        Return Settlement object

Frontend:
  Surplus: €2.00  Refund/person: €0.66
  Alice  Paid €70  Share €69.33  Net +€0.67
  Bob    Paid €70  Share €69.33  Net +€0.67
  Carol  Paid €70  Share €69.34  Net +€0.66

  [Refund all via Bunq Payment]

Alice taps "Refund all"
  │
  └─► POST /api/night-outs/{id}/settlement/execute
        │
        For each active participant:
        ├─── bunq_client.make_payment(
        │      from_account=night.bunq_pool_account_id,
        │      to_iban=participant.bunq_monetary_account_id,   ← or sandbox_iban_for(name)
        │      amount_cents=133,
        │      description="Night out refund – Birthday Night"
        │    )
        │    → POST /user/{uid}/monetary-account/{aid}/payment
        │    → Returns { payment_id: "bunq_999" }
        │
        ├─── DB INSERT ledger_entries (type=POOL_REFUND, amount=133, participant_id=Alice)
        ├─── DB UPDATE night_outs SET status=DONE
        │
        └─── Return { results: [
               { name:"Alice", status:"sent", amount_cents:133, payment_id:"bunq_997" },
               { name:"Bob",   status:"sent", amount_cents:133, payment_id:"bunq_998" },
               { name:"Carol", status:"sent", amount_cents:133, payment_id:"bunq_999" },
             ]}

Frontend: Shows ✅ "Payments sent!" with per-person check marks
```

**Final database state:**

| Table | State |
|-------|-------|
| `night_outs` | status=DONE, pool_balance_cents reflects refunds |
| `participants` | Alice/Bob/Carol status=CONFIRMED, contributed_cents=7000 each |
| `ledger_entries` | 3× POOL_INFLOW + 2× POOL_SPEND + 3× POOL_REFUND |
| `receipts` | 1 row with line_items parsed |
