# Night Out Pool

> **Bunq + Anthropic + AWS Hackathon 2026**  
> A mobile-first group night-out pooling app — collect money, plan with AI, settle automatically.

Friends create a shared pool, contribute via Bunq payment links, and an AI agent (Claude Sonnet 4.6) plans the evening itinerary. After the night, receipts are uploaded, parsed by Claude, and surplus pool funds are automatically refunded to every participant via Bunq.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Setup](#setup)
- [Key Flows](#key-flows)
- [API Reference](#api-reference)
- [Integrations](#integrations)
- [Security Notes](#security-notes)

---

## Features

| Feature | Description |
|---------|-------------|
| **Pool Money** | Each participant gets a Bunq.me payment link to contribute their share |
| **Balance Gate** | Bunq account balance is checked server-side before a user can join |
| **AI Planning** | Claude Sonnet 4.6 generates a venue itinerary using real AWS Location data |
| **Voice Input** | Dictate plan notes via browser SpeechRecognition or MediaRecorder fallback |
| **Voice Output** | AI reads back the plan summary and per-venue details (TTS) |
| **OCR Receipts** | Upload receipt photos → AWS Textract extracts text → Claude parses line items |
| **Fair Settlement** | Surplus pool balance is split equally and refunded via Bunq payments |
| **Discover & Join** | OpenStreetMap map shows nearby Night Outs; tap to join with a demo Bunq payment |
| **Afterglow** | Post-event analytics: spend breakdown, meme reaction GIFs, activity feed |
| **Anomaly Buffers** | Per-user personalised buffer % tracked as a notional ledger obligation (not pooled) |

---

## Architecture

### System Overview

```mermaid
graph TB
    subgraph Frontend["Frontend — Next.js 16 + React 19"]
        UI["Mobile UI\n/pool /create /join /plan"]
    end

    subgraph Backend["Backend — FastAPI (Python 3.11)"]
        REST["REST Routes"]
        ORCH["Agent Orchestrator"]
        LED["Ledger Service"]
        BUNQ_SVC["Bunq Client"]
        MAPS["Maps Service"]
    end

    subgraph AI["Anthropic Claude Sonnet 4.6"]
        PL["Planner Agent\nsearch_venues + get_travel_time"]
        RC["Receipt Agent\nparse_receipt"]
        BF["Buffer Agent\npersonalised % from history"]
    end

    subgraph Data["Data Layer"]
        PG[("PostgreSQL 16")]
        S3[("AWS S3\nreceipts")]
        QD[("Qdrant\noptional")]
    end

    subgraph External["External APIs"]
        BUNQ_API["Bunq API\nbunq.me · Payments · Webhooks"]
        TEXTRACT["AWS Textract\nOCR"]
        LOCATION["AWS Location\nGeo-Places"]
    end

    UI -->|REST JSON| REST
    REST --> LED
    REST --> ORCH
    REST --> BUNQ_SVC
    ORCH --> PL
    ORCH --> RC
    ORCH --> BF
    PL --> MAPS
    MAPS --> LOCATION
    RC --> S3
    RC --> TEXTRACT
    BF --> QD
    LED --> PG
    ORCH --> PG
    BUNQ_SVC --> BUNQ_API
    BUNQ_API -->|Webhook| REST
```

### Night Out State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT : organiser creates
    DRAFT --> COLLECTING : publish
    COLLECTING --> PLANNING : generate plan
    PLANNING --> AWAITING_CONFIRM : plan ready
    AWAITING_CONFIRM --> CONFIRMED : quorum reached
    CONFIRMED --> LIVE : night begins
    LIVE --> SETTLING : execute settlement
    SETTLING --> DONE : refunds sent
    COLLECTING --> COLLECTING : participants join / pay
    AWAITING_CONFIRM --> AWAITING_CONFIRM : participants vote
```

### Participant State Machine

```mermaid
stateDiagram-v2
    [*] --> INVITED
    INVITED --> BALANCE_BLOCKED : balance < minimum
    BALANCE_BLOCKED --> JOINED : top-up + retry
    INVITED --> JOINED : balance OK
    JOINED --> CONFIRMED : confirm plan
    CONFIRMED --> WITHDRAWN : withdraw
```

### Anthropic Agent Loop

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as FastAPI
    participant CL as Claude Sonnet 4.6
    participant MW as Maps/Tools

    FE->>BE: POST /api/night-outs/{id}/plan
    BE->>CL: messages + PLANNER_TOOLS
    CL-->>BE: tool_use: search_venues(Amsterdam, [bar, restaurant])
    BE->>MW: maps_service.search_venues()
    MW-->>BE: [venues list]
    BE->>CL: tool_result: venues
    CL-->>BE: tool_use: get_travel_time(place_1, place_2)
    BE->>MW: haversine calculation
    MW-->>BE: 12 min walk
    BE->>CL: tool_result: 12 min
    CL-->>BE: end_turn — JSON itinerary
    BE-->>FE: { plan, version }
```

### Bunq Webhook Flow

```mermaid
sequenceDiagram
    participant P as Participant
    participant BU as Bunq
    participant BE as FastAPI
    participant DB as PostgreSQL

    P->>BU: pays via bunq.me link
    BU->>BE: POST /api/webhooks/bunq
    BE->>DB: idempotency check (bunq_payment_id)
    DB-->>BE: not found
    BE->>DB: INSERT LedgerEntry (POOL_INFLOW)
    BE->>DB: UPDATE pool_balance_cents += amount
    BE-->>BU: 200 OK
```

### Settlement Calculation

```mermaid
flowchart LR
    A["Pool Balance\n(all contributions)"] --> C["total_spent\n= Σ POOL_SPEND entries"]
    C --> D["surplus\n= pool_balance − total_spent"]
    D --> E["per_person_refund\n= surplus ÷ n"]
    E --> F["Bunq payment\nto each participant IBAN"]
```

### Frontend Page Routing

```mermaid
graph LR
    HOME["/home"] --> POOL["/pool"]
    HOME --> BUNQ["/bunq"]
    POOL --> CREATE["/create"]
    POOL --> JOINMAP["/pool/join-map"]
    POOL --> NIGHT["/night/[id]"]
    NIGHT --> PLAN["/night/[id]/plan"]
    NIGHT --> RECEIPTS["/night/[id]/receipts"]
    NIGHT --> SETTLE["/night/[id]/settle"]
    NIGHT --> CHAT["/night/[id]/chat"]
    NIGHT --> RESERVATIONS["/night/[id]/reservations"]
    JOINMAP --> JOINMAP
```

---

## Tech Stack

### Backend

| Concern | Technology |
|---------|-----------|
| HTTP framework | FastAPI |
| ORM | SQLAlchemy 2.0 |
| Database driver | pg8000 (pure Python, no C extensions) |
| Async HTTP | httpx |
| AI | Anthropic Python SDK — `claude-sonnet-4-6` |
| Cloud | boto3 (S3, Textract, Location) |
| Payments | Bunq REST API (sandbox + production) |
| Server | uvicorn |

### Frontend

| Concern | Technology |
|---------|-----------|
| Meta-framework | Next.js 16.2 |
| UI library | React 19 |
| Styling | Tailwind CSS 4 |
| Map rendering | React-Leaflet + OpenStreetMap (CartoDB Voyager tiles) |
| Icons | lucide-react |
| Animations | Framer Motion |

### Infrastructure

| Concern | Service |
|---------|---------|
| Database | PostgreSQL 16 (Docker) |
| File storage | AWS S3 (`nightout-receipts`) |
| OCR | AWS Textract |
| Venue search | AWS Location Service (Geo-Places API) |
| Payments | Bunq API |
| AI | Anthropic Claude Sonnet 4.6 |
| Vector DB (optional) | Qdrant |

---

## Setup

### Prerequisites

| Tool | Version |
|------|---------|
| Python | 3.11+ |
| Node.js | 18+ |
| Docker Desktop | latest |

### 1. Clone & configure environment

```bash
git clone <repo-url>
cd bunq-anthropic-aws-hackathon-2026
cp .env.example backend/.env
```

Edit `backend/.env` — minimum required for a demo run:

```bash
DATABASE_URL=postgresql+pg8000://nightout:nightout@localhost:5432/nightout
APP_SECRET_KEY=dev-secret
APP_BASE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
ANTHROPIC_API_KEY=sk-ant-...        # Required for AI plan generation
```

### 2. Start PostgreSQL

```bash
docker compose up -d postgres
```

### 3. Backend

```bash
cd backend

python -m venv .venv
# macOS/Linux:
source .venv/bin/activate
# Windows:
.venv\Scripts\activate

pip install -r requirements.txt
python init_db.py        # creates all tables
uvicorn main:app --reload --port 8000
```

- API: `http://localhost:8000`
- Interactive docs: `http://localhost:8000/docs`

### 4. Frontend

```bash
cd frontend
npm install
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
npm run dev
```

App: `http://localhost:3000`

### 5. Bunq Sandbox (optional)

1. Register at [developer.bunq.com](https://developer.bunq.com) and create a sandbox app.
2. Set redirect URI to `http://localhost:8000/api/bunq/callback`.
3. Add to `backend/.env`:

```bash
BUNQ_CLIENT_ID=your_client_id
BUNQ_CLIENT_SECRET=your_client_secret
BUNQ_ENVIRONMENT=SANDBOX
```

4. Open `http://localhost:3000/bunq` and click **Connect Bunq**.

**Simulate a payment** (bypass real webhook):

```bash
curl -X POST http://localhost:8000/api/bunq/sandbox-topup \
  -H "Content-Type: application/json" \
  -d '{"night_id": "<uuid>", "participant_name": "Alice", "amount_cents": 7000}'
```

**Expose backend for Bunq webhooks** (requires ngrok):

```bash
ngrok http 8000
# Update APP_BASE_URL in backend/.env to the ngrok URL
```

### 6. AWS Setup (optional)

All AWS services degrade gracefully to local fallbacks — skip this for a basic demo.

```bash
# Create S3 bucket
aws s3 mb s3://nightout-receipts --region eu-west-1

# Add to backend/.env
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_DEFAULT_REGION=eu-west-1
AWS_S3_BUCKET=nightout-receipts
```

Required IAM permissions:

```json
{
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:PutObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::nightout-receipts/*" },
    { "Effect": "Allow", "Action": ["textract:DetectDocumentText"], "Resource": "*" },
    { "Effect": "Allow", "Action": ["geo-places:SearchText", "geo-places:GetPlace"], "Resource": "*" }
  ]
}
```

### Running without any external services

Every external dependency has a fallback so the full UI is demostrable offline:

| Service | Fallback behaviour |
|---------|-------------------|
| Bunq balance check | Returns mock balance — participant always passes gate |
| Bunq payments | Returns mock payment ID |
| AWS S3 | Files saved to `backend/uploads/` |
| AWS Textract | Uses mock OCR text |
| AWS Location | Returns 5 hardcoded Amsterdam venues |
| Anthropic | `/plan` returns an error; everything else still works |

---

## Key Flows

### Create a Night Out

```
Organiser opens /create
  → fills: title, contribution (€70), min join balance (€50), quorum (2/3)
  → POST /api/night-outs  →  DB INSERT (status=COLLECTING)
  → lands on /night/{id} dashboard
  → shares invite link: https://app/join/{id}
```

### Join with Balance Gate

```
Friend opens /join/{id}
  → fills name, vibes, location, Bunq IBAN
  → POST /api/night-outs/{id}/join
      → Bunq balance check: balance < min_join_balance?
          YES → HTTP 402 → UI shows "top up and retry"
          NO  → participant created, bunq.me link returned
  → friend taps [Pay via Bunq.me →]
```

### AI Plan Generation

```
Organiser opens /night/{id}/plan
  → fills city + voice/text notes
  → POST /api/night-outs/{id}/plan
      → agent loop (Claude Sonnet 4.6):
          1. search_venues(Amsterdam, [bar, restaurant])  ← AWS Location / mock
          2. get_travel_time(venue_1, venue_2)            ← Haversine
          3. end_turn → JSON itinerary
      → DB stores plan_json, status → AWAITING_CONFIRM
  → map with numbered stops + scrollable itinerary
  → per-venue 🔊 listen buttons (TTS)
```

### Receipt Upload & Settlement

```
Night ends. Organiser opens /night/{id}/receipts
  → uploads receipt photo
      → AWS Textract (or mock) extracts OCR text
      → stored to S3 (or local uploads/)
  → taps [Parse with AI]
      → Claude Settlement Agent → line_items + splits
  → opens /night/{id}/settle
      → GET /settlement → computes surplus ÷ n
      → [Refund all via Bunq] → POST /settlement/execute
          → Bunq payment to each participant IBAN
          → DB status → DONE
```

### Discover & Join a Night Out (Join Map)

```
User opens /pool/join-map
  → browser geolocation
  → fetchDiscoverEvents() loads nearby open nights
  → CartoDB Voyager map (240px) + scrollable list sorted by distance
  → taps a pin or list row → bottom sheet with event details
  → [Pool Money into This Event →] → demo bunq.me payment modal
  → saveJoinedEvent() persists to localStorage
  → "Pooled In" section appears on /pool
```

---

## API Reference

| Method | Route | Description |
|--------|-------|-------------|
| `POST` | `/api/night-outs` | Create night out |
| `GET` | `/api/night-outs` | List all night outs |
| `GET` | `/api/night-outs/{id}` | Get single night out |
| `POST` | `/api/night-outs/{id}/join` | Join (balance gate) |
| `POST` | `/api/night-outs/{id}/plan` | Generate AI plan |
| `GET` | `/api/night-outs/{id}/plan` | Get existing plan |
| `POST` | `/api/night-outs/{id}/spend` | Record a pool spend |
| `GET` | `/api/night-outs/{id}/settlement` | Compute settlement (read-only) |
| `POST` | `/api/night-outs/{id}/settlement/execute` | Execute Bunq refund payments |
| `POST` | `/api/night-outs/{id}/receipts` | Upload receipt |
| `POST` | `/api/night-outs/{id}/receipts/{rid}/parse` | AI parse receipt |
| `PATCH` | `/api/night-outs/{id}/participants/{pid}` | Update participant status |
| `POST` | `/api/night-outs/{id}/participants/{pid}/confirm-balance` | Retry balance gate |
| `POST` | `/api/webhooks/bunq` | Bunq payment webhook |
| `GET` | `/api/bunq/connect` | Start Bunq OAuth |
| `GET` | `/api/bunq/callback` | Bunq OAuth callback |
| `POST` | `/api/bunq/sandbox-topup` | Simulate payment (sandbox only) |
| `POST` | `/api/voice/transcribe/{id}` | Transcribe audio to text |
| `GET` | `/api/voice/summary/{id}` | TTS for plan summary |
| `GET` | `/api/voice/event/{id}/{order}` | TTS for individual venue |

---

## Integrations

### Bunq API

- **bunq.me tabs** — per-participant public payment links for pool contributions
- **Balance check** — `GET /user/{uid}/monetary-account/{aid}` gates join eligibility
- **Outgoing payments** — `POST /user/{uid}/monetary-account/{aid}/payment` for refunds
- **Webhooks** — `POST /api/webhooks/bunq` credited when Bunq pushes `PAYMENT` notifications (description must match `nightout:<uuid> <name>`)
- **Sandbox IBAN generation** — deterministic `NL{check}BUNQ0{seed}` from participant name for sandbox testing

### Anthropic Claude Sonnet 4.6

Three logical agents, all sharing the same agentic loop in `agent_service.py`:

| Agent | Role | Tools |
|-------|------|-------|
| **Planner** | Generates evening itinerary from city + budget + prefs | `search_venues`, `get_travel_time` |
| **Receipt/Settlement** | Parses OCR text into line items and proposes splits | `parse_receipt` |
| **Buffer** | Personalises anomaly buffer % from historical spend | _(single-turn, no tools)_ |

### AWS Services

| Service | Purpose | Fallback |
|---------|---------|---------|
| **S3** | Receipt image storage | `backend/uploads/` local directory |
| **Textract** | Receipt OCR | Mock OCR text string |
| **Location (Geo-Places)** | Venue search + geocoding | 5 hardcoded Amsterdam venues |

### OpenStreetMap / Leaflet

- CartoDB Voyager tile layer for bright map rendering
- `osm-map.tsx` — route map for Tonight's Plan (numbered stops, blue polyline, amber markers for approximate geocodes)
- `join-events-map.tsx` — discovery map for Nearby Nights Out (green pins sized by participant count, user location circle)
- Module-level geocoding cache + 1100ms rate limiter (Nominatim ToS compliance)
- Three-strategy geocode fallback per pin: `name + address → address → name → Amsterdam centre`

---

## Repository Layout

```
.
├── backend/
│   ├── api/                  # Route handlers
│   │   ├── night_outs.py
│   │   ├── participants.py
│   │   ├── agents.py
│   │   ├── receipts.py
│   │   ├── webhooks.py
│   │   └── bunq_oauth.py
│   ├── services/             # Business logic
│   │   ├── bunq_client.py    # Bunq API + OAuth + IBAN helpers
│   │   ├── agent_service.py  # Anthropic agentic loop
│   │   ├── ledger_service.py # Pool accounting + settlement
│   │   └── maps_service.py   # AWS Location / mock venues
│   ├── models.py             # SQLAlchemy ORM
│   ├── schemas.py            # Pydantic I/O schemas
│   ├── config.py             # pydantic-settings
│   ├── database.py           # Engine + session
│   ├── main.py               # FastAPI app entry point
│   ├── init_db.py            # Table creation + seed
│   └── requirements.txt
├── frontend/
│   ├── app/                  # Next.js App Router pages
│   │   ├── pool/             # Night Out list + join-map
│   │   ├── create/           # New night out form
│   │   ├── join/[id]/        # RSVP + balance gate
│   │   ├── night/[id]/       # Dashboard hub
│   │   │   ├── plan/         # AI itinerary + voice
│   │   │   ├── receipts/     # Upload + OCR parse
│   │   │   ├── settle/       # Settlement + Bunq refunds
│   │   │   ├── chat/         # Activity feed
│   │   │   └── reservations/ # Booking links
│   │   ├── home/             # Landing / login
│   │   └── bunq/             # Bunq OAuth connect
│   ├── components/
│   │   ├── ui/
│   │   │   ├── osm-map.tsx         # Plan route map (Leaflet)
│   │   │   └── join-events-map.tsx # Discovery map (Leaflet)
│   │   └── motion/                 # Framer Motion wrappers
│   ├── lib/
│   │   ├── api.ts            # Typed HTTP client
│   │   ├── discover-events.ts
│   │   ├── joined-events.ts  # localStorage persistence
│   │   └── utils.ts
│   └── public/
├── docs/                     # Full technical documentation
│   ├── architecture.md
│   ├── data-flows.md
│   ├── setup.md
│   ├── integrations.md
│   ├── security.md
│   └── backend/ & frontend/
├── docker-compose.yml
└── .env.example
```

---

## Security Notes

This is a hackathon MVP. The following gaps exist and **must be addressed before any production use**:

| Gap | Risk |
|-----|------|
| No authentication on any route | High — any UUID holder can execute settlement |
| Bunq webhook signature not verified | High — fake payments can inflate pool balance |
| Bunq access token stored in `.env` | Medium — token compromise = account access |
| No rate limiting on AI endpoints | Medium — abuse incurs Anthropic API costs |
| Participant IBANs exposed in API responses | Medium — PII leakage |

**What is safe in the MVP:** SQL injection (SQLAlchemy parameterised), XSS (React auto-escape), CORS (restricted to `FRONTEND_URL`), ledger double-spend (unique `idempotency_key` constraint).

See [`docs/security.md`](docs/security.md) for the full production hardening checklist.

---

## Docker Reference

```bash
# PostgreSQL only (default)
docker compose up -d postgres

# PostgreSQL + Qdrant vector DB
docker compose --profile qdrant up -d

# Tear down (keep data)
docker compose down

# Tear down + destroy volumes
docker compose down -v
```

---

## Common Issues

| Error | Fix |
|-------|-----|
| `connection refused` on port 5432 | Run `docker compose up -d postgres` |
| `ModuleNotFoundError: No module named 'pg8000'` | Activate venv + `pip install -r requirements.txt` |
| `ANTHROPIC_API_KEY not configured` | Add key to `backend/.env` and restart uvicorn |
| `table night_outs does not exist` | Run `python init_db.py` from `backend/` with venv active |
| Frontend can't reach backend | Check `NEXT_PUBLIC_API_URL` in `frontend/.env.local` |
| Bunq OAuth callback fails | `APP_BASE_URL` in `.env` must match the redirect URI in Bunq developer portal exactly |

---

Built at the **Bunq + Anthropic + AWS Hackathon 2026**.
