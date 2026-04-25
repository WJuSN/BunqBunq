# Backend — Services

The service layer contains all business logic. Services are plain Python modules imported by route handlers — no HTTP context, no database session boilerplate, easy to unit-test.

## Contents

- [Bunq Client](#bunq-client-servicesbunq_clientpy)
- [Agent Service](#agent-service-servicesagent_servicepy)
- [Ledger Service](#ledger-service-servicesledger_servicepy)
- [Maps Service](#maps-service-servicesmaps_servicepy)

---

## Bunq Client — `services/bunq_client.py`

Encapsulates all communication with the Bunq API. Manages OAuth tokens, balance queries, payment creation, and Bunq.me links.

### Configuration

```python
BUNQ_SANDBOX_BASE = "https://public-api.sandbox.bunq.com/v1"
BUNQ_PROD_BASE    = "https://api.bunq.com/v1"

# Active base URL chosen by settings.bunq_environment
BASE_URL = BUNQ_SANDBOX_BASE if env == "SANDBOX" else BUNQ_PROD_BASE
```

All HTTP calls use `httpx.AsyncClient` with a short timeout.

---

### Token Store

Tokens and account context are held in two module-level dictionaries:

```python
_token_store: dict = {
    "access_token": "",
    "user_id": "",
    "account_id": "",
    "iban": "",
    "balance_cents": 0,
    "display_name": "",
}
_bunq_context: dict = {}
```

On startup, these are pre-populated from `settings.bunq_access_token` (if present). After OAuth callback, they are updated in memory and written back to `.env` via `_persist_token_to_env()`.

---

### OAuth Flow

#### `build_auth_url() → str`

Constructs the Bunq OAuth authorization URL:
```
{BUNQ_OAUTH_BASE}/auth?client_id={id}&redirect_uri={callback_url}&response_type=code
```

#### `exchange_code_for_token(code: str) → dict`

1. POSTs to Bunq token endpoint with `grant_type=authorization_code`.
2. Stores `access_token` in `_token_store`.
3. Calls `discover_account()`.
4. Calls `_persist_token_to_env()` to write token to `.env`.

#### `discover_account() → dict`

Uses the stored access token to:
1. `GET /user` → resolve `user_id` and `display_name`.
2. `GET /user/{user_id}/monetary-account` → first active account → `account_id`, `IBAN`, `balance_cents`.
3. Stores results in `_token_store` and `_bunq_context`.

---

### Balance Check

#### `get_balance_cents(account_id: str | None) → int`

```python
async def get_balance_cents(account_id):
    if not _token_store["access_token"]:
        return MOCK_BALANCE_CENTS  # fallback for sandbox without OAuth
    
    url = f"{BASE_URL}/user/{user_id}/monetary-account/{account_id}"
    resp = await client.get(url, headers=bunq_auth_header)
    return resp.json()["Response"][0]["MonetaryAccountBank"]["balance"]["value_cents"]
```

Returns a mock value (configurable) when no access token is present — allows the app to run in pure sandbox mode without OAuth.

---

### Payment Creation

#### `create_bunq_me_link(description, amount_cents, redirect_url) → str`

Creates a Bunq.me tab (public payment link) via:
```
POST /user/{user_id}/bunqme-tab
```

Returns the `bunq_me_url` string that participants can open on any device.

#### `make_payment(from_account_id, to_iban, amount_cents, description) → dict`

Sends a payment from the pool account to a participant:

```
POST /user/{user_id}/monetary-account/{from_account_id}/payment
```

Request body:
```json
{
  "amount": { "value": "10.00", "currency": "EUR" },
  "counterparty_alias": {
    "type": "IBAN",
    "value": "NL39BUNQ0123456789",
    "name": "Alice"
  },
  "description": "Night out refund – Alice's birthday"
}
```

Alias type detection:
- If `to_iban` starts with `NL`, `DE`, `GB`, etc. → `IBAN`
- If it contains `@` → `EMAIL`
- Otherwise → `PHONE_NUMBER`

Returns `{ "payment_id": "...", "status": "PENDING" }`.

---

### IBAN Helpers

These are used to generate deterministic IBANs for sandbox participants who don't have real Bunq accounts.

#### `sandbox_iban_for(name: str) → str`

```python
def sandbox_iban_for(name: str) -> str:
    seed = int(hashlib.md5(name.lower().encode()).hexdigest(), 16) % 10**10
    bban = f"{seed:010d}"
    check = _iban_check_digits("NL", bban)
    return f"NL{check}BUNQ0{bban}"
```

This produces a valid, reproducible NL IBAN from any participant name. In sandbox, Bunq accepts these for payment routing.

#### `_iban_check_digits(country_code, bban) → str`

Implements ISO 13616 MOD-97 validation:
1. Move country code + `"00"` to end.
2. Replace letters with digits (A=10, B=11, ...).
3. `check_digits = 98 - (number % 97)`.
4. Return zero-padded two-digit string.

---

## Agent Service — `services/agent_service.py`

Orchestrates Anthropic Claude for AI planning and receipt parsing using a tool-use agentic loop.

### Model

```python
MODEL = "claude-sonnet-4-6"
```

### Agentic Loop

```python
async def _run_agent_loop(system, messages, tools, max_iterations=5):
    for _ in range(max_iterations):
        response = await client.messages.create(
            model=MODEL,
            max_tokens=4096,
            system=system,
            messages=messages,
            tools=tools,
        )
        
        if response.stop_reason == "end_turn":
            return _extract_text(response)
        
        # Process tool_use blocks
        tool_results = []
        for block in response.content:
            if block.type == "tool_use":
                result = await _execute_tool(block.name, block.input)
                tool_results.append({
                    "type": "tool_result",
                    "tool_use_id": block.id,
                    "content": json.dumps(result),
                })
        
        # Append assistant response + tool results to conversation
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user",      "content": tool_results})
    
    return _extract_text(response)
```

The loop continues until Claude emits `stop_reason == "end_turn"` or the iteration cap is hit.

---

### Tools Available to the Planner Agent

```python
PLANNER_TOOLS = [
    {
        "name": "search_venues",
        "description": "Search for venues in a given city",
        "input_schema": {
            "type": "object",
            "properties": {
                "city":        { "type": "string" },
                "venue_types": { "type": "array", "items": { "type": "string" } },
                "max_results": { "type": "integer", "default": 5 }
            },
            "required": ["city"]
        }
    },
    {
        "name": "get_travel_time",
        "description": "Get walking time between two venues in minutes",
        "input_schema": {
            "type": "object",
            "properties": {
                "origin_place_id": { "type": "string" },
                "dest_place_id":   { "type": "string" }
            },
            "required": ["origin_place_id", "dest_place_id"]
        }
    }
]
```

### Tools Available to the Settlement Agent

```python
SETTLEMENT_TOOLS = [
    {
        "name": "parse_receipt",
        "description": "Parse OCR text into structured line items",
        "input_schema": {
            "type": "object",
            "properties": {
                "ocr_text": { "type": "string" },
                "currency": { "type": "string", "default": "EUR" }
            },
            "required": ["ocr_text"]
        }
    }
]
```

---

### Public Agent Functions

#### `generate_plan(night_out_title, city, preferences, budget_per_person_cents, date, extra_notes) → dict`

System prompt: "You are a Night Out Planner agent. Given a city, preferences, and budget, generate a detailed evening itinerary with 2–4 venues, realistic timings, travel-time estimates, and estimated spend per person."

Flow:
1. Build user message with city + prefs + budget + notes.
2. Call `_run_agent_loop(system, messages, PLANNER_TOOLS)`.
3. Claude calls `search_venues` → service executes → venues returned.
4. Claude calls `get_travel_time` for venue pairs.
5. Claude ends turn with JSON in a ` ```json ``` ` fence.
6. Extract and parse JSON.

**Return shape:**
```json
{
  "title": "...",
  "city": "Amsterdam",
  "date": "2026-06-15",
  "estimated_total_per_person_cents": 6500,
  "events": [
    {
      "time": "19:00",
      "venue_name": "Brasserie Amsterdam",
      "venue_type": "restaurant",
      "address": "Leidseplein 1",
      "maps_url": "https://maps.google.com/?q=...",
      "estimated_spend_pp_cents": 3500,
      "notes": "Dinner reservation recommended"
    }
  ],
  "booking_links": [],
  "highlights": ["Great food", "Walking distance"]
}
```

---

#### `parse_receipt_with_agent(ocr_text, participant_names) → dict`

System prompt: "You are a Receipt Settlement agent. Given OCR text from a receipt and a list of participant names, extract line items and propose fair splits."

Flow:
1. Build user message with OCR text + participant names.
2. Call `_run_agent_loop(system, messages, SETTLEMENT_TOOLS)`.
3. Claude calls `parse_receipt` tool if it wants to analyse structured items.
4. Claude returns JSON with `line_items`, `splits`, `total_cents`.

**Return shape:**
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

#### `compute_buffer_pct(user_id, historical_spend) → float`

System prompt: "Given a user's historical spend data, compute an appropriate anomaly buffer percentage between 5% and 25%."

Uses Claude to derive a personalised buffer. Returns a float parsed from the response with a regex `(\d+(?:\.\d+)?)`.

---

## Ledger Service — `services/ledger_service.py`

All pool accounting logic. No HTTP calls — pure database operations.

### `record_pool_inflow(db, night_out, participant, amount_cents, bunq_payment_id, idempotency_key)`

Called by the webhook handler when a Bunq payment arrives.

```python
# Idempotency guard
existing = db.query(LedgerEntry).filter_by(idempotency_key=idempotency_key).first()
if existing:
    return  # Already processed

entry = LedgerEntry(
    night_out_id   = night_out.id,
    participant_id = participant.id,
    entry_type     = LedgerEntryType.POOL_INFLOW,
    amount_cents   = amount_cents,
    description    = f"{participant.name} contributed",
    bunq_payment_id= bunq_payment_id,
    idempotency_key= idempotency_key,
)
db.add(entry)
participant.contributed_cents  += amount_cents
night_out.pool_balance_cents   += amount_cents
db.commit()
```

---

### `record_pool_spend(db, night_out, amount_cents, description, bunq_payment_id=None)`

Called by `POST /api/night-outs/{id}/spend`.

```python
entry = LedgerEntry(
    night_out_id = night_out.id,
    entry_type   = LedgerEntryType.POOL_SPEND,
    amount_cents = amount_cents,
    description  = description,
    bunq_payment_id = bunq_payment_id,
)
db.add(entry)
night_out.pool_balance_cents -= amount_cents
db.commit()
```

---

### `set_participant_buffer(db, participant, night_out)`

Sets the notional buffer reserve when a participant joins.

```python
participant.pending_buffer_cents = int(
    night_out.target_contribution_cents * participant.buffer_pct / 100
)
db.commit()
```

Buffer percentage defaults to 10 % but can be personalised by `compute_buffer_pct()`.

---

### `compute_settlement(db, night_out) → dict`

Computes the settlement snapshot without writing anything.

**Algorithm:**

```
active_participants = [p for p in participants if p.status not in (WITHDRAWN, BALANCE_BLOCKED)]
n = len(active_participants)

total_spent_cents   = Σ(amount_cents for e in ledger_entries if e.entry_type == POOL_SPEND)
surplus_cents       = pool_balance_cents - total_spent_cents        # should be ≥ 0
per_person_refund   = surplus_cents // n

for participant in active_participants:
    own_share = total_spent_cents // n
    balance   = participant.contributed_cents - own_share           # what they overpaid
    net       = balance + per_person_refund                        # total to refund
```

Returns the full breakdown as a dict (see [API Routes](api.md#get-apinight-outsidsettlement)).

---

### `needs_topup(night_out) → bool`

```python
return night_out.pool_balance_cents < night_out.low_balance_threshold_cents
```

---

## Maps Service — `services/maps_service.py`

Venue discovery and travel-time calculation. Uses AWS Location Service (Geo-Places API). Falls back to a hardcoded Amsterdam mock dataset when AWS credentials are absent.

### Mock Venue Dataset

Five hardcoded Amsterdam venues used when `settings.aws_location_enabled` is `False`:

| Name | Type | Estimated Spend pp |
|------|------|-------------------|
| The Golden Lion Pub | bar | €25 |
| Brasserie Amsterdam | restaurant | €45 |
| Club Paradiso | night_club | €20 |
| Skybar Rooftop Lounge | bar | €30 |
| Jazz Café Alto | music_venue | €15 |

---

### `search_venues(city, venue_types=None, max_results=5) → list[dict]`

```python
async def search_venues(city, venue_types=None, max_results=5):
    if not settings.aws_location_enabled:
        return MOCK_VENUES[:max_results]
    
    async with boto3_client("geo-places") as client:
        [lng, lat] = await _geocode_city(client, city)
        
        results = await client.search_text(
            QueryText = "bars restaurants clubs nightlife",
            BiasPosition = [lng, lat],
            MaxResults = max_results,
        )
        
        venues = []
        for item in results["ResultItems"]:
            detail = await client.get_place(PlaceId=item["PlaceId"])
            venue = _extract_venue(item, detail)
            venues.append(venue)
            _place_coords[venue["place_id"]] = (venue["lat"], venue["lng"])
        
        return venues
```

---

### `get_travel_time_minutes(origin_place_id, dest_place_id) → int`

Uses the Haversine formula to calculate straight-line distance, then assumes 5 km/h walking speed.

```python
def get_travel_time_minutes(origin_place_id, dest_place_id):
    origin = _place_coords.get(origin_place_id)
    dest   = _place_coords.get(dest_place_id)
    
    if not origin or not dest:
        return 12  # default fallback
    
    R = 6371  # Earth radius km
    lat1, lon1 = radians(origin[0]), radians(origin[1])
    lat2, lon2 = radians(dest[0]),   radians(dest[1])
    
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    
    a = sin(dlat/2)**2 + cos(lat1)*cos(lat2)*sin(dlon/2)**2
    c = 2 * asin(sqrt(a))
    distance_km = R * c
    
    minutes = (distance_km / 5.0) * 60  # 5 km/h walking
    return max(5, int(minutes))
```

---

### Venue Schema

Every venue returned by `search_venues` conforms to this shape:

```json
{
  "place_id": "string",
  "name": "string",
  "type": "bar | restaurant | night_club | music_venue",
  "address": "string",
  "rating": null,
  "price_level": 2,
  "opening_hours": "Mo-Su 17:00-03:00",
  "lat": 52.3676,
  "lng": 4.9041,
  "maps_url": "https://maps.google.com/?q=52.3676,4.9041",
  "estimated_spend_pp_cents": 2500,
  "phone": "+31 20 123 4567",
  "website": "https://example.com",
  "time_zone": "Europe/Amsterdam"
}
```

### `_geocode_city(client, city) → [lng, lat]`

Calls `SearchText` with the city name and returns the coordinates of the first result. Defaults to Amsterdam (`[4.9041, 52.3676]`) on any error.

### `_extract_venue(item, detail=None) → dict`

Normalises an AWS Location result and optional place detail into the venue schema above. Computes `estimated_spend_pp_cents` based on AWS `PriceLevel` (1–4 scale mapped to 1500–5000 cents).
