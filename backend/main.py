from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from config import settings
from database import Base, engine
from api import night_outs, participants, agents, receipts, webhooks, bunq_oauth, afterglow, reservations, chat, dev, meme

# Create tables on startup
Base.metadata.create_all(bind=engine)

# Add columns introduced after initial schema (idempotent)
with engine.connect() as _conn:
    _conn.execute(text(
        "ALTER TABLE night_outs ADD COLUMN IF NOT EXISTS bunq_me_tab_url VARCHAR(500)"
    ))
    _conn.commit()

app = FastAPI(
    title="Night Out Pool API",
    description="Bunq + Anthropic hackathon MVP",
    version="0.1.0",
)

_cors_origins = list({
    settings.frontend_url,
    "http://localhost:3000",
    "https://localhost:3000",
})
# Also allow any *.awsapprunner.com subdomain for App Runner deployments
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_origin_regex=r"https://[a-z0-9\-]+\.awsapprunner\.com",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(night_outs.router)
app.include_router(participants.router)
app.include_router(agents.router)
app.include_router(chat.router)
app.include_router(receipts.router)
app.include_router(webhooks.router)
app.include_router(bunq_oauth.router)
app.include_router(afterglow.router)
app.include_router(reservations.router)
app.include_router(dev.router)
app.include_router(meme.router)


@app.get("/health")
def health():
    return {"status": "ok"}
