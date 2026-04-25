# BunqBunq Documentation

**BunqBunq** is a mobile-first group night-out pooling application. Friends create a shared pool, contribute money via Bunq payment links, and an AI agent plans the evening itinerary. After the night, receipts are uploaded, parsed by Claude, and surplus pool funds are automatically refunded to every participant via Bunq.

---

## Table of Contents

| Document | Description |
|----------|-------------|
| [Architecture Overview](./architecture.md) | System diagram, tech stack, and design principles |
| [Backend — Overview](./backend/overview.md) | FastAPI application structure, startup, CORS |
| [Backend — Models](./backend/models.md) | SQLAlchemy ORM entities and state machines |
| [Backend — API Routes](./backend/api.md) | All HTTP endpoints, request/response shapes |
| [Backend — Services](./backend/services.md) | Business logic: Bunq client, AI agents, ledger, maps |
| [Backend — Configuration](./backend/config.md) | Environment variables and settings |
| [Frontend — Overview](./frontend/overview.md) | Next.js app structure and routing |
| [Frontend — Pages & Flows](./frontend/pages.md) | Per-page component breakdown and UX flows |
| [Frontend — API Client](./frontend/api-client.md) | Typed HTTP wrapper and data types |
| [Integrations](./integrations.md) | Bunq API, Anthropic Claude, AWS (S3/Textract/Location) |
| [Data Flows](./data-flows.md) | End-to-end flows: create, join, plan, receipt, settle |
| [Setup Guide](./setup.md) | Local development, Docker, environment config |
| [Security](./security.md) | Current MVP state and production hardening checklist |

---

## Quick Project Map

```
BunqBunq/
├── backend/                 # Python 3.11 · FastAPI · SQLAlchemy · PostgreSQL
│   ├── api/                 # Route handlers (night_outs, participants, agents, receipts, webhooks, bunq_oauth)
│   ├── services/            # Business logic (bunq_client, agent_service, ledger_service, maps_service)
│   ├── models.py            # ORM models
│   ├── schemas.py           # Pydantic I/O schemas
│   ├── config.py            # Settings (pydantic-settings)
│   ├── database.py          # SQLAlchemy engine & session
│   └── main.py              # App entry point
├── frontend/                # Next.js 16 · React 19 · Tailwind CSS 4
│   ├── app/                 # File-based routes (pool, create, join, night/[id]/*)
│   ├── components/          # Reusable UI primitives
│   └── lib/                 # api.ts client, utils, mock-data
├── docker-compose.yml       # PostgreSQL + optional Qdrant
└── .env.example             # Shared environment template
```

---

## Key Concepts

- **Night Out** — The top-level entity representing a group event. Tracks a lifecycle from `DRAFT` → `DONE`.
- **Pool** — The collective balance accumulated from participant contributions.
- **Ledger** — An append-only record of every monetary event (inflows, spends, refunds).
- **Buffer** — A per-participant notional reserve (5–25 % of contribution) held against anomalies; not part of the actual pool balance.
- **Settlement** — Post-event calculation that divides pool spend equally and refunds any surplus via Bunq payments.
- **AI Agent** — Claude Sonnet 4.6 with tool use; generates itineraries using real venue data and parses receipt OCR.
