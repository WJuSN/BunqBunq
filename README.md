# Night Out Pool — Hackathon MVP

> Bunq + Anthropic + AWS · Mobile-first group-night-out pooling app

## Quick start (local)

### 1. Prerequisites

- Docker Desktop (for Postgres)
- Python 3.11+
- Node.js 20+
- pnpm (`npm i -g pnpm`) or npm

### 2. Environment

```bash
cp .env.example .env
# Fill in ANTHROPIC_API_KEY and optionally BUNQ_API_KEY / GOOGLE_MAPS_API_KEY
# Leave GOOGLE_MAPS_MOCK=true to use mock venue data
```

### 3. Start Postgres

```bash
docker compose up -d postgres
```

### 4. Backend

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Mac/Linux:
source .venv/bin/activate

pip install -r requirements.txt
cp ../.env.example .env   # or copy manually

# Run migrations & seed
python init_db.py

# Start API server
uvicorn main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### 5. Frontend

```bash
cd frontend
npm install
cp ../.env.example .env.local  # or set NEXT_PUBLIC_API_URL=http://localhost:8000

npm run dev
```

App: http://localhost:3000

---

## Bunq sandbox setup

1. Register at https://developer.bunq.com/ and create a sandbox API key.
2. Set `BUNQ_API_KEY=sandbox_<key>` and `BUNQ_ENVIRONMENT=SANDBOX` in `.env`.
3. On first backend start, `init_db.py` will attempt Bunq installation + device registration automatically. Tokens are stored in `.env` for subsequent runs.

For webhook testing, expose your local backend with:

```bash
ngrok http 8000
# Update APP_BASE_URL in .env to your ngrok URL
```

---

## Architecture overview

```
frontend/   Next.js 14 + shadcn/ui + Tailwind
backend/    FastAPI + SQLAlchemy + Anthropic agents
            └── services/
                ├── bunq_client.py   Bunq sandbox payments & balance gate
                ├── agent_service.py Planner / Settlement / Buffer agents
                └── ledger_service.py Pool math + per-user pending buffers
docker-compose.yml  Postgres (+ optional Qdrant with --profile qdrant)
```

## Key flows

| Flow | Route |
|------|-------|
| Create night out | `POST /api/night-outs` |
| Join (balance gate) | `POST /api/night-outs/{id}/join` |
| Generate AI plan | `POST /api/night-outs/{id}/plan` |
| Confirm/withdraw | `PATCH /api/night-outs/{id}/participants/{uid}` |
| Upload receipt | `POST /api/night-outs/{id}/receipts` |
| Settle | `GET /api/night-outs/{id}/settlement` |
| Bunq webhook | `POST /api/webhooks/bunq` |
