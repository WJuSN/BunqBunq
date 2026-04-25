# Architecture Overview

## Contents

- [System Diagram](#system-diagram)
- [Tech Stack](#tech-stack)
- [Layer Responsibilities](#layer-responsibilities)
- [Communication Patterns](#communication-patterns)
- [State Machine](#night-out-state-machine)
- [Design Principles](#design-principles)

---

## System Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                          Browser / Mobile                           │
│                  Next.js 16 · React 19 · Tailwind CSS               │
│                                                                     │
│  /pool  /create  /join/[id]  /night/[id]/{plan,receipts,settle}     │
└────────────────────────────┬────────────────────────────────────────┘
                             │  REST JSON  (NEXT_PUBLIC_API_URL)
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       FastAPI (Python 3.11)                         │
│                        backend/main.py                              │
│                                                                     │
│  Routers                    Services                                │
│  ├── night_outs.py  ──────► ledger_service.py                       │
│  ├── participants.py ──────► bunq_client.py ──────► Bunq API        │
│  ├── agents.py      ──────► agent_service.py ─────► Anthropic API   │
│  ├── receipts.py    ──────► maps_service.py ──────► AWS Location    │
│  ├── webhooks.py    ──────► (directly updates ledger)               │
│  └── bunq_oauth.py  ──────► bunq_client.py                          │
│                                                                     │
│              SQLAlchemy 2.0  ──►  PostgreSQL 16                     │
└──────────┬──────────────────────────────────────────────────────────┘
           │
           ├── AWS S3          (receipt file storage)
           ├── AWS Textract    (receipt OCR)
           ├── AWS Location    (venue search / geocoding)
           └── Bunq Webhook    (inbound payment notifications)
```

---

## Tech Stack

### Backend

| Concern | Library | Version |
|---------|---------|---------|
| HTTP framework | FastAPI | latest |
| ORM | SQLAlchemy | 2.0 |
| Pydantic models | pydantic-settings | 2.x |
| Database driver | pg8000 (pure-Python PostgreSQL) | — |
| Async HTTP | httpx | — |
| AI | anthropic (Python SDK) | — |
| AWS | boto3 | — |
| File uploads | python-multipart | — |
| Auth (future) | python-jose + passlib | — |
| Server | uvicorn | — |

### Frontend

| Concern | Library | Version |
|---------|---------|---------|
| Meta-framework | Next.js | 16.2.4 |
| UI library | React | 19.2.4 |
| Styling | Tailwind CSS | 4 |
| Headless UI | Radix UI | — |
| Icons | lucide-react | — |
| CSS utils | clsx + tailwind-merge | — |

### Infrastructure

| Concern | Service |
|---------|---------|
| Database | PostgreSQL 16 (Docker) |
| File storage | AWS S3 (`nightout-receipts` bucket) |
| OCR | AWS Textract |
| Venue search | AWS Location Service (Geo-Places) |
| Payments | Bunq API (sandbox + production) |
| AI planning | Anthropic Claude (claude-sonnet-4-6) |
| Vector DB (optional) | Qdrant (docker-compose profile) |

---

## Layer Responsibilities

### Routing Layer (`backend/api/`)

Thin route handlers. Responsibilities:
- Parse and validate request bodies (Pydantic schemas)
- Authenticate caller (MVP: no auth yet)
- Delegate to services
- Map service results to HTTP responses and status codes

### Service Layer (`backend/services/`)

All business logic lives here. Completely independent of HTTP — each service can be tested or called from scripts.

| Service | Responsibility |
|---------|---------------|
| `bunq_client.py` | OAuth, balance checks, payment creation, IBAN helpers |
| `agent_service.py` | Anthropic agentic loop, tool execution, JSON parsing |
| `ledger_service.py` | Pool arithmetic, buffer management, settlement computation |
| `maps_service.py` | Venue discovery, geocoding, travel-time calculation |

### Data Layer (`backend/models.py`, `backend/database.py`)

SQLAlchemy ORM models. All tables are created/migrated via `init_db.py` (or Alembic). Session lifecycle is managed per-request via `Depends(get_db)`.

### Frontend API Client (`frontend/lib/api.ts`)

A single typed module that wraps every backend endpoint. No fetch calls exist outside this file. All response shapes are typed with TypeScript interfaces.

---

## Communication Patterns

### Synchronous REST

The primary pattern: frontend calls backend endpoints; backend responds with JSON.

```
Frontend ──POST /api/night-outs──► Backend ──INSERT──► PostgreSQL
        ◄──201 + NightOut JSON────                ◄────────────────
```

### Bunq Webhooks (Inbound)

Bunq pushes payment notifications to `POST /api/webhooks/bunq`. The backend matches the payment to a night out via a regex on the payment description (`nightout:<uuid>`) and increments the pool balance.

```
Bunq ──POST /api/webhooks/bunq──► Backend ──record_pool_inflow()──► DB
```

### Anthropic Agent Loop

The AI agent is invoked synchronously inside an API request. The agentic loop is internal: the backend calls Claude, receives tool-use requests, executes tools (venue search, travel time), and feeds results back to Claude — all within a single HTTP request lifetime.

```
Frontend ──POST /plan──► Backend ──generate_plan()──► Claude
                                  ◄──tool_use──────────────────
                                  ──tool_result──────────────►
                                  ◄──end_turn (JSON)───────────
         ◄──200 + plan JSON───────
```

---

## Night Out State Machine

Every `NightOut` progresses through a fixed status sequence:

```
DRAFT
  │  (create)
  ▼
COLLECTING ── participants join, contribute
  │
  │  (organiser clicks "Generate Plan")
  ▼
PLANNING ── agent_service.generate_plan() running
  │
  ▼
AWAITING_CONFIRM ── participants vote to confirm plan
  │
  │  (quorum reached — confirmation_quorum % of active participants)
  ▼
CONFIRMED
  │
  ▼
LIVE ── night is happening; receipts can be uploaded
  │
  ▼
SETTLING ── execute_settlement() called
  │
  ▼
DONE ── all Bunq refund payments sent
```

Participant statuses track the individual journey:

```
INVITED → BALANCE_BLOCKED ─► (top up) ─► JOINED → CONFIRMED
                                                   │
                                                   └─► WITHDRAWN
```

---

## Design Principles

### 1. Ledger-based Pool Accounting

Every money movement is recorded as an immutable `LedgerEntry`. The pool balance is the sum of all entries. This means:
- The pool can always be audited from entries alone.
- Webhooks can be safely retried (idempotency key prevents double-credit).
- Settlement calculation reads entries, not mutable balance fields.

### 2. Notional Buffers

Participant buffers (5–25 %) are held as `pending_buffer_cents` on the participant row — **not** in the pool balance. This keeps the pool math clean: pool balance = real money available; buffer = reserved but not spent.

### 3. Layered Fallbacks

Every external dependency has a fallback so the app works during development:

| External Service | Fallback |
|----------------|----------|
| AWS S3 | Local `/uploads/` directory |
| AWS Textract | Mock receipt text |
| AWS Location | 5 hardcoded Amsterdam mock venues |
| Bunq (no token) | Balance checks return mock values |
| Bunq IBAN (sandbox) | Deterministic IBAN generated from participant name |

### 4. Async Throughout

All I/O — Bunq API calls, AWS SDK calls, Anthropic calls — are async (`httpx.AsyncClient`, `asyncio`). FastAPI routes are declared `async def`, allowing the event loop to serve other requests while waiting for external APIs.

### 5. Mobile-First UI

Dark theme: `#000000` background, `#1C1C1E` cards, `#2CC263` primary green, `#4A8FF5` blue accent. Touch targets min 48 px. Layout tested at 390 px (iPhone 14) width.
