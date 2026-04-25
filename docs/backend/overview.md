# Backend Overview

## Contents

- [Entry Point](#entry-point)
- [Application Factory](#application-factory)
- [Directory Layout](#directory-layout)
- [Startup Sequence](#startup-sequence)
- [Dependency Injection](#dependency-injection)
- [Error Handling Conventions](#error-handling-conventions)
- [OpenAPI Docs](#openapi-docs)

---

## Entry Point

**File:** `backend/main.py`

The FastAPI application is created, configured, and exported from `main.py`. `uvicorn` loads this module at startup.

```
uvicorn main:app --reload --port 8000
```

---

## Application Factory

```python
# backend/main.py (simplified)
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api import night_outs, participants, agents, receipts, webhooks, bunq_oauth

app = FastAPI(
    title="Night Out Pool API",
    description="Bunq + Anthropic hackathon MVP",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(night_outs.router)
app.include_router(participants.router)
app.include_router(agents.router)
app.include_router(receipts.router)
app.include_router(webhooks.router)
app.include_router(bunq_oauth.router)

@app.get("/health")
def health():
    return {"status": "ok"}
```

**CORS policy:** All methods and headers are allowed from `FRONTEND_URL` and `http://localhost:3000`. Credentials are included so cookies and auth headers pass through.

**Health check:** `GET /health` returns `{"status": "ok"}` — suitable for load-balancer probes.

---

## Directory Layout

```
backend/
├── main.py              # FastAPI app, CORS, router registration
├── config.py            # pydantic-settings: reads .env
├── database.py          # SQLAlchemy engine, session factory, get_db()
├── models.py            # ORM table definitions
├── schemas.py           # Pydantic request/response models
├── init_db.py           # Creates all tables (Base.metadata.create_all)
├── requirements.txt
├── .env                 # Secrets (not committed)
├── .env.example         # Documented template
├── uploads/             # Fallback receipt storage (created at runtime)
└── api/
│   ├── __init__.py
│   ├── night_outs.py    # /api/night-outs/*
│   ├── participants.py  # /api/night-outs/{id}/participants/*
│   ├── agents.py        # /api/night-outs/{id}/plan
│   ├── receipts.py      # /api/night-outs/{id}/receipts/*
│   ├── webhooks.py      # /api/webhooks/bunq
│   └── bunq_oauth.py    # /api/bunq/*
└── services/
    ├── bunq_client.py
    ├── agent_service.py
    ├── ledger_service.py
    └── maps_service.py
```

---

## Startup Sequence

1. `uvicorn main:app` imports `main.py`.
2. `config.py` reads `.env` into the `Settings` singleton.
3. `database.py` creates the SQLAlchemy engine using `Settings.database_url`.
4. Routers are registered on the `app` object.
5. On first DB request, `init_db.py` (run separately) has already created all tables.
6. Lifespan: no explicit startup/shutdown hooks in MVP; `bunq_client.py` initialises its in-memory token store lazily.

**Database initialisation (one-time):**
```bash
python init_db.py
```
This calls `Base.metadata.create_all(engine)`, creating all tables defined in `models.py`.

---

## Dependency Injection

FastAPI's `Depends` is used to inject the database session into every route that needs it:

```python
# database.py
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# usage in any route
from database import get_db
from sqlalchemy.orm import Session
from fastapi import Depends

@router.get("/example")
def example(db: Session = Depends(get_db)):
    ...
```

The session is closed at the end of every request, even if an exception is raised.

---

## Error Handling Conventions

| Status | Meaning | Example |
|--------|---------|---------|
| 200 / 201 | Success | NightOut created |
| 402 | Payment Required | Participant balance below `min_join_balance_cents` |
| 404 | Not Found | NightOut or Participant ID doesn't exist |
| 422 | Validation Error | FastAPI auto-generated for bad request bodies |
| 500 | Server Error | Unhandled exception (shows in uvicorn logs) |

The 402 response body includes machine-readable fields:
```json
{
  "detail": "Balance too low",
  "balance_cents": 1500,
  "required_cents": 5000
}
```

---

## OpenAPI Docs

FastAPI auto-generates interactive docs from route type annotations:

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Raw OpenAPI JSON: `http://localhost:8000/openapi.json`

All request and response schemas are derived from `schemas.py` Pydantic models and appear in the generated docs.
