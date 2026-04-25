from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from database import Base, engine
from api import night_outs, participants, agents, receipts, webhooks, bunq_oauth, afterglow

# Create tables on startup
Base.metadata.create_all(bind=engine)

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
app.include_router(afterglow.router)


@app.get("/health")
def health():
    return {"status": "ok"}
