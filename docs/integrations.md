# Third-Party Integrations

## Contents

- [Bunq API](#bunq-api)
- [Anthropic Claude](#anthropic-claude)
- [AWS S3 — File Storage](#aws-s3--file-storage)
- [AWS Textract — OCR](#aws-textract--ocr)
- [AWS Location Service — Venue Search](#aws-location-service--venue-search)
- [PostgreSQL](#postgresql)
- [Qdrant (Optional)](#qdrant-optional)

---

## Bunq API

**Service file:** `backend/services/bunq_client.py`

**Purpose:** Collect money from participants (Bunq.me links), check wallet balances, and send refunds at settlement.

### Environments

| Mode | Base URL | Use Case |
|------|----------|----------|
| `SANDBOX` | `https://public-api.sandbox.bunq.com/v1` | Development; fake money |
| `PRODUCTION` | `https://api.bunq.com/v1` | Real transactions |

Controlled by `BUNQ_ENVIRONMENT` in `.env`.

### OAuth2 Flow

```
1. User visits /api/bunq/connect
   └─► Redirect to Bunq OAuth consent screen

2. User approves
   └─► Bunq redirects to /api/bunq/callback?code=<auth_code>

3. Backend: exchange_code_for_token(code)
   └─► POST https://api.bunq.com/v1/token
       Body: grant_type=authorization_code, code, client_id, client_secret, redirect_uri
   └─► Receives access_token

4. Backend: discover_account()
   └─► GET /user → user_id, display_name
   └─► GET /user/{user_id}/monetary-account → account_id, IBAN, balance
   └─► Cached in _token_store (in-memory)
   └─► Persisted to backend/.env via _persist_token_to_env()
```

### Required Scopes / Permissions

The Bunq app registration (developer portal) must grant:
- Read: user profile, monetary account balance
- Write: payments (for refunds), Bunq.me tab creation

### Key API Calls

| Purpose | Bunq Endpoint | Notes |
|---------|--------------|-------|
| Get balance | `GET /user/{uid}/monetary-account/{aid}` | Checks participant wallet |
| Create payment link | `POST /user/{uid}/bunqme-tab` | Returns `bunq_me_url` |
| Send payment | `POST /user/{uid}/monetary-account/{aid}/payment` | Refund to participant IBAN |
| List accounts | `GET /user/{uid}/monetary-account` | Account discovery |

### Sandbox IBAN Generation

For sandbox testing, participants without real Bunq accounts get a deterministic NL IBAN generated from their name:

```
MD5(name.lower()) → 10-digit seed → NL{check}BUNQ0{seed}
```

This IBAN is accepted by the Bunq sandbox for routing but does not correspond to any real account.

### Webhook Integration

Bunq POSTs a signed notification to `/api/webhooks/bunq` whenever a payment arrives. The description format must be:
```
nightout:<uuid>  <participant_name>
```

The webhook handler extracts the night out ID and credits the pool. Idempotency is enforced via `bunq_payment_id`.

> **MVP Note:** Bunq webhook signature verification is stubbed. In production, you must verify the `X-Bunq-Client-Signature` header using the Bunq public key.

---

## Anthropic Claude

**Service file:** `backend/services/agent_service.py`

**Purpose:** AI planning agent (generates itineraries) and receipt parsing agent (extracts line items and proposes splits).

### Model

```python
MODEL = "claude-sonnet-4-6"
```

Claude Sonnet 4.6 is used for both agents. It supports tool use, extended context, and JSON output formatting.

### Tool Use Pattern

The backend implements a manual agentic loop using the Anthropic Python SDK:

```python
response = client.messages.create(
    model=MODEL,
    max_tokens=4096,
    system=system_prompt,
    messages=conversation,
    tools=tool_definitions,
)

while response.stop_reason == "tool_use":
    tool_calls = [b for b in response.content if b.type == "tool_use"]
    results = [execute_tool(tc.name, tc.input) for tc in tool_calls]
    # Append assistant message + tool results to conversation
    conversation += [assistant_msg, tool_results_msg]
    response = client.messages.create(...)  # next iteration
```

### Planner Agent

**System prompt excerpt:**
> "You are a Night Out Planner agent. Given a city, preferences, and budget, generate a detailed evening itinerary with 2–4 venues, realistic timings, travel-time estimates, and estimated spend per person. Return a JSON object..."

**Tools available:**
- `search_venues(city, venue_types, max_results)` → real venue data from AWS Location or mock
- `get_travel_time(origin_place_id, dest_place_id)` → walking minutes (Haversine)

**Output:** JSON itinerary fenced in ` ```json ``` `.

### Settlement Agent

**System prompt excerpt:**
> "You are a Receipt Settlement agent. Parse the OCR text from a restaurant/bar receipt into structured line items and propose a fair split between the listed participants."

**Tools available:**
- `parse_receipt(ocr_text, currency)` → mock parser for structured output

**Output:** JSON with `line_items`, `splits`, `total_cents`.

### Buffer Agent

A lightweight single-turn agent:
> "Given this user's spend history, determine an appropriate anomaly buffer percentage between 5% and 25%."

Returns a plain number (no tool use needed).

### Cost Considerations

- Input and output tokens are billed per the Anthropic pricing page.
- Plan generation: ~2–4 Claude iterations × ~2000 tokens each.
- Receipt parsing: 1–2 iterations × ~1000 tokens each.
- Consider adding prompt caching if plans are re-generated frequently.

---

## AWS S3 — File Storage

**Service file:** `backend/api/receipts.py` (upload logic inline)

**Purpose:** Durable storage for uploaded receipt images.

### Upload Path

```python
s3_key = f"{night_out_id}/{uuid4()}_{filename}"
s3_client.upload_fileobj(file_bytes, settings.aws_s3_bucket, s3_key)
receipt.file_path = s3_key
```

### Fallback

If `AWS_ACCESS_KEY_ID` is absent or the upload fails, the file is saved locally:
```python
local_path = f"uploads/{uuid4()}_{filename}"
with open(local_path, "wb") as f:
    f.write(file_bytes)
receipt.file_path = local_path
```

The `uploads/` directory is created at the repo root if it doesn't exist.

### Bucket Requirements

- Bucket name: `nightout-receipts` (configurable via `AWS_S3_BUCKET`)
- Region: `eu-west-1` (configurable via `AWS_DEFAULT_REGION`)
- IAM permissions needed: `s3:PutObject`, `s3:GetObject`

---

## AWS Textract — OCR

**Service file:** `backend/api/receipts.py`

**Purpose:** Extract text from receipt images (JPEG, PNG) to feed into the Claude parsing agent.

### Flow

```python
textract = boto3.client("textract", region_name=settings.aws_default_region)
response = textract.detect_document_text(
    Document={"Bytes": image_bytes}
)
ocr_text = "\n".join(
    block["Text"]
    for block in response["Blocks"]
    if block["BlockType"] == "LINE"
)
```

### Fallback

If Textract is unavailable (missing credentials or API error), the backend uses a mock OCR text string:
```
"GOLDEN LION PUB\n2x Draft beer 16.00\n1x Cocktail 12.00\nTotal: 28.00"
```

This allows the full receipt + AI parsing flow to be demoed without AWS.

---

## AWS Location Service — Venue Search

**Service file:** `backend/services/maps_service.py`

**Purpose:** Discover real venues in any city for AI itinerary generation.

### AWS API Used

The **Geo-Places** API (formerly AWS Location Service):
- `SearchText` — find venues by keyword + coordinates
- `GetPlace` — enrich a place with opening hours, contacts, time zone

### Client Initialisation

```python
client = boto3.client(
    "geo-places",
    region_name=settings.aws_default_region,
    aws_access_key_id=settings.aws_access_key_id,
    aws_secret_access_key=settings.aws_secret_access_key,
    aws_session_token=settings.aws_session_token or None,
)
```

If `aws_location_api_key` is set, it's passed as a query parameter instead of IAM credentials.

### IAM Permissions Required

- `geo-places:SearchText`
- `geo-places:GetPlace`

### Fallback

When `settings.aws_location_enabled` is `False` (missing access key), `search_venues()` returns 5 hardcoded Amsterdam mock venues instantly, without any network call. The AI agent receives these and constructs a valid itinerary.

---

## PostgreSQL

**Config:** `DATABASE_URL` in `.env`

**Default:** `postgresql+pg8000://nightout:nightout@localhost:5432/nightout`

**Driver:** `pg8000` — pure-Python PostgreSQL driver; no compiled C extensions, easier to install on all platforms.

**ORM:** SQLAlchemy 2.0 with declarative models.

**Startup:**
```bash
docker compose up -d postgres
cd backend && python init_db.py
```

`init_db.py` calls `Base.metadata.create_all(engine)` which creates all tables defined in `models.py`. Safe to re-run (uses `IF NOT EXISTS` semantics).

---

## Qdrant (Optional)

**Config:** `docker-compose.yml` (profile: `qdrant`)

**Purpose:** Vector database for semantic search or embedding-based features (not yet wired into the application logic as of the current codebase).

**Start:**
```bash
docker compose --profile qdrant up -d
```

Exposes the Qdrant REST API on port `6333` and the gRPC interface on port `6334`.

This is included in the infrastructure blueprint but not currently used by any service file.
