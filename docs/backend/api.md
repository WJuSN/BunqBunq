# Backend — API Routes

All routes are prefixed with `/api/`. The FastAPI app serves interactive documentation at `/docs`.

## Contents

- [Night Outs](#night-outs-apinightoutsrouter)
- [Participants](#participants-apiparticipantsrouter)
- [AI Agents / Plan](#ai-agents--plan-apiagentsrouter)
- [Receipts](#receipts-apireceiptsrouter)
- [Webhooks](#webhooks-apiwebhooksrouter)
- [Bunq OAuth & Account](#bunq-oauth--account-apibunqoauthrouter)

---

## Night Outs — `api/night_outs.router`

### `POST /api/night-outs`

Create a new night out in `COLLECTING` status.

**Request body (`NightOutCreate`):**
```json
{
  "title": "Alice's birthday night",
  "organiser_id": "<uuid>",
  "organiser_name": "Alice",
  "target_contribution_cents": 7000,
  "low_balance_threshold_cents": 5000,
  "min_join_balance_cents": 5000,
  "confirmation_quorum": 0.67,
  "date_window_start": null,
  "date_window_end": null
}
```

**Response `201`:** Full `NightOut` object.

---

### `GET /api/night-outs`

List all night outs, newest first.

**Response `200`:** Array of `NightOut` objects.

---

### `GET /api/night-outs/{id}`

Fetch a single night out with nested `participants`, `ledger_entries`, and `receipts`.

**Response `200`:** Full `NightOut` object.
**Response `404`:** Not found.

---

### `PATCH /api/night-outs/{id}`

Update mutable fields. Typically used to advance `status`.

**Request body (all optional):**
```json
{
  "title": "Updated title",
  "status": "LIVE",
  "bunq_pool_account_id": "12345"
}
```

**Response `200`:** Updated `NightOut`.

---

### `GET /api/night-outs/{id}/ledger`

Fetch all ledger entries for this night out, ordered by creation time.

**Response `200`:** Array of `LedgerEntry` objects.

---

### `POST /api/night-outs/{id}/spend`

Record a pool spend (e.g. bar tab, food, transport).

**Request body:**
```json
{
  "amount_cents": 5000,
  "description": "Bar tab at Golden Lion"
}
```

**Effect:**
- Inserts `POOL_SPEND` ledger entry.
- Decrements `night_out.pool_balance_cents`.

**Response `200`:** Updated `NightOut`.

---

### `GET /api/night-outs/{id}/settlement`

Compute a settlement snapshot without executing any payments.

**Response `200`:**
```json
{
  "pool_balance_cents": 21000,
  "total_spent_cents": 18000,
  "surplus_cents": 3000,
  "per_person_refund_cents": 1000,
  "participants": [
    {
      "id": "<uuid>",
      "name": "Alice",
      "contributed_cents": 7000,
      "own_share_cents": 6000,
      "pending_buffer_cents": 700,
      "refund_cents": 1000,
      "net_cents": 2000
    }
  ],
  "line_items": [
    { "description": "Bar tab", "amount_cents": 18000 }
  ]
}
```

---

### `GET /api/night-outs/{id}/topup-needed`

Check whether `pool_balance_cents < low_balance_threshold_cents`.

**Response `200`:**
```json
{ "needed": true, "balance_cents": 400, "threshold_cents": 500 }
```

---

### `POST /api/night-outs/{id}/settlement/execute`

Execute all Bunq refund payments for active participants and mark the night as `DONE`.

**Effect (per participant with net_cents > 0):**
1. Calls `bunq_client.make_payment()`.
2. Records `POOL_REFUND` ledger entry.
3. Collects result `{name, status, amount_cents, payment_id}`.
4. Sets `night_out.status = DONE`.

**Response `200`:**
```json
{
  "results": [
    { "name": "Alice", "status": "sent", "amount_cents": 1000, "payment_id": "bunq_123" },
    { "name": "Bob",   "status": "sent", "amount_cents": 1000, "payment_id": "bunq_124" }
  ]
}
```

---

## Participants — `api/participants.router`

### `POST /api/night-outs/{id}/join`

Join a night out. Triggers the balance gate.

**Request body (`ParticipantCreate`):**
```json
{
  "user_id": "<uuid>",
  "name": "Bob",
  "email": "bob@example.com",
  "bunq_monetary_account_id": "NL39BUNQ0123456789",
  "preferences": {
    "location": "De Pijp",
    "dietary": "vegetarian",
    "vibes": ["dinner", "cocktails", "dancing"]
  }
}
```

**Success `201`:**
```json
{
  "participant": { ... },
  "bunq_me_url": "https://bunq.me/nightout/...",
  "refund_iban": "NL39BUNQ0123456789"
}
```

**Balance gate `402`:**
```json
{
  "detail": "Balance too low",
  "balance_cents": 1500,
  "required_cents": 5000
}
```

**Logic:**
1. Call `bunq_client.get_balance_cents(account_id)`.
2. If balance < `min_join_balance_cents`: create participant with `BALANCE_BLOCKED`, return 402.
3. Else: create participant with `JOINED`, create Bunq.me link, set buffer.

---

### `GET /api/night-outs/{id}/participants`

List all participants for a night out.

**Response `200`:** Array of `Participant` objects.

---

### `PATCH /api/night-outs/{id}/participants/{participant_id}`

Update a participant's status or preferences.

**Request body (all optional):**
```json
{
  "status": "CONFIRMED",
  "preferences": { "vibes": ["chill"] }
}
```

**Response `200`:** Updated `Participant`.

---

### `POST /api/night-outs/{id}/participants/{participant_id}/confirm-balance`

Re-check the participant's Bunq balance. If now sufficient, promote status from `BALANCE_BLOCKED` to `JOINED`.

**Response `200`:**
```json
{
  "status": "JOINED",
  "balance_cents": 6000,
  "required_cents": 5000
}
```

---

## AI Agents / Plan — `api/agents.router`

### `POST /api/night-outs/{id}/plan`

Trigger AI itinerary generation via Claude.

**Request body:**
```json
{
  "city": "Amsterdam",
  "extra_notes": "avoid loud clubs, prefer cocktail bars",
  "budget_per_person_cents": 7000,
  "date": "2026-06-15"
}
```

**Effect:**
1. Collects confirmed participants' preferences.
2. Calls `agent_service.generate_plan()`.
3. Stores result in `night_out.plan_json`, increments `plan_version`.
4. Advances status to `AWAITING_CONFIRM`.

**Response `200`:**
```json
{
  "plan": {
    "title": "Alice's Birthday Crawl",
    "city": "Amsterdam",
    "date": "2026-06-15",
    "estimated_total_per_person_cents": 6500,
    "events": [
      {
        "time": "19:00",
        "venue_name": "Brasserie Amsterdam",
        "venue_type": "restaurant",
        "address": "Leidseplein 1, Amsterdam",
        "maps_url": "https://maps.google.com/?q=...",
        "estimated_spend_pp_cents": 3500,
        "notes": "Dinner reservation recommended"
      }
    ],
    "booking_links": [],
    "highlights": ["Great food", "Walking distance", "Late kitchen"]
  },
  "version": 2
}
```

**Error (missing API key):**
```json
{ "detail": "ANTHROPIC_API_KEY not configured" }
```

---

### `GET /api/night-outs/{id}/plan`

Fetch the cached plan from `night_out.plan_json`.

**Response `200`:** Same shape as above.
**Response `404`:** No plan generated yet.

---

## Receipts — `api/receipts.router`

### `POST /api/night-outs/{id}/receipts`

Upload a receipt file. Accepts `multipart/form-data`.

**Form fields:**
- `file` — image (JPEG/PNG) or text/PDF file
- `uploaded_by` — participant name
- `total_cents` — declared total (integer)

**Processing pipeline:**
1. Read file bytes.
2. Attempt upload to AWS S3 (`{bucket}/{night_id}/{uuid}_{filename}`).
3. Fallback to local `uploads/{uuid}_{filename}` if S3 fails.
4. If image: call AWS Textract → `ocr_text`. Fallback to mock OCR text.
5. If text file: decode UTF-8 → `ocr_text`.
6. Create `Receipt` record.

**Response `201`:** `Receipt` object.

---

### `GET /api/night-outs/{id}/receipts`

List all receipts for a night out.

**Response `200`:** Array of `Receipt` objects.

---

### `PATCH /api/night-outs/{id}/receipts/{receipt_id}`

Tag line items and associate participants.

**Request body:**
```json
{
  "line_items": [
    { "description": "Draft beer", "amount_cents": 800 },
    { "description": "Cocktail",   "amount_cents": 1200 }
  ],
  "tagged_participants": ["<participant_id_1>", "<participant_id_2>"]
}
```

**Response `200`:** Updated `Receipt`.

---

### `POST /api/night-outs/{id}/receipts/{receipt_id}/parse`

Trigger Claude AI to parse the receipt's `ocr_text` and propose splits.

**Effect:**
1. Calls `agent_service.parse_receipt_with_agent(ocr_text, participant_names)`.
2. Stores `line_items` back on the receipt.

**Response `200`:**
```json
{
  "line_items": [
    { "description": "2x Draft beer", "amount_cents": 1600 },
    { "description": "1x Cocktail",   "amount_cents": 1200 }
  ],
  "splits": {
    "Alice": 1400,
    "Bob": 1400
  },
  "total_cents": 2800
}
```

---

## Webhooks — `api/webhooks.router`

### `POST /api/webhooks/bunq`

Inbound payment notification from Bunq.

**Request body:** Bunq-formatted notification payload (signed).

**Processing:**
1. (MVP) Signature verification is stubbed — always passes in sandbox.
2. Parse payment description for pattern `nightout:([a-f0-9-]+)` → extract `night_out_id`.
3. Match participant by name from description.
4. Call `ledger_service.record_pool_inflow(amount_cents, bunq_payment_id, idempotency_key)`.
5. Increment `participant.contributed_cents` and `night_out.pool_balance_cents`.

**Response `200`:** `{"status": "processed"}` or `{"status": "ignored"}` (if no match).

---

## Bunq OAuth & Account — `api/bunq_oauth.router`

### `GET /api/bunq/status`

Returns the current state of Bunq credentials and connection.

**Response `200`:**
```json
{
  "has_token": true,
  "environment": "SANDBOX",
  "user_id": "12345",
  "account_id": "67890",
  "iban": "NL39BUNQ0123456789",
  "balance_cents": 100000
}
```

---

### `GET /api/bunq/auth-url`

Returns the full Bunq OAuth authorization URL for the frontend to redirect to.

**Response `200`:**
```json
{ "url": "https://oauth.sandbox.bunq.com/auth?client_id=...&redirect_uri=...&response_type=code" }
```

---

### `GET /api/bunq/connect`

Redirects the browser directly to the Bunq OAuth consent screen.

**Response `302`:** Redirect.

---

### `GET /api/bunq/callback`

OAuth2 redirect endpoint. Exchanges authorization code for access token.

**Query params:** `code`, `state`

**Effect:**
1. `bunq_client.exchange_code_for_token(code)`.
2. Calls `discover_account()` to fetch and cache user_id + account_id + IBAN.
3. Persists token to `.env` file.

**Response:** Redirect to frontend `/bunq` or JSON confirmation.

---

### `GET /api/bunq/test`

Probe current credentials by fetching account balance.

**Response `200`:** Balance + account info, or error detail.

---

### `POST /api/bunq/disconnect`

Clear the stored Bunq access token from memory and `.env`.

**Response `200`:** `{"status": "disconnected"}`.

---

### `GET /api/bunq/accounts`

Return discovered account details from the cached context.

**Response `200`:**
```json
{
  "user_id": "12345",
  "account_id": "67890",
  "iban": "NL39BUNQ0123456789",
  "balance_cents": 100000,
  "display_name": "Alice"
}
```

---

### `POST /api/bunq/sandbox-topup`

**Sandbox only.** Simulate a participant contributing to the pool by directly calling `record_pool_inflow()` without a real Bunq webhook.

**Request body:**
```json
{
  "night_id": "<uuid>",
  "participant_name": "Bob",
  "amount_cents": 7000
}
```

**Response `200`:** Updated pool balance.
