"""
Bunq OAuth2 routes.

GET  /api/bunq/status          → credentials + token + discovered account context
GET  /api/bunq/auth-url        → Bunq consent-screen URL
GET  /api/bunq/callback        → OAuth2 redirect handler; code → token → account discovery
GET  /api/bunq/test            → probe credentials against Bunq
GET  /api/bunq/accounts        → real account details after OAuth (user_id, IBAN, balance)
POST /api/bunq/sandbox-topup   → simulate a participant payment into a night-out pool
"""

import logging
import random

from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from config import settings
from database import get_db
import models
from services import ledger_service
from services.bunq_client import (
    _has_credentials,
    _get_token,
    _token_store,
    _bunq_context,
    _persist_token_to_env,
    build_auth_url,
    exchange_code_for_token,
    discover_account,
    probe_credentials,
    bunq_client,
    connect_sandbox_user,
    get_user_context,
    SANDBOX_USER_KEYS,
    SANDBOX_USER_PHONES,
)

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/bunq", tags=["bunq-oauth"])

_CALLBACK_PATH = "/api/bunq/callback"


@router.get("/status")
def bunq_status():
    redirect_uri = f"{settings.app_base_url}{_CALLBACK_PATH}"
    state = settings.frontend_url
    oauth_url = build_auth_url(redirect_uri=redirect_uri, state=state) if _has_credentials() else None
    return {
        "credentials_configured": _has_credentials(),
        "environment": settings.bunq_environment,
        "client_id": settings.bunq_client_id[:12] + "…" if settings.bunq_client_id else None,
        "token_present": bool(_get_token()),
        "auth_url": oauth_url,
        "account_discovered": bool(_bunq_context),
    }


@router.get("/auth-url")
def get_auth_url(redirect_back: str | None = None):
    redirect_uri = f"{settings.app_base_url}{_CALLBACK_PATH}"
    state = redirect_back or settings.frontend_url
    url = build_auth_url(redirect_uri=redirect_uri, state=state)
    return {"auth_url": url, "redirect_uri": redirect_uri}


@router.get("/connect")
def connect_bunq(redirect_back: str | None = None):
    redirect_uri = f"{settings.app_base_url}{_CALLBACK_PATH}"
    state = redirect_back or settings.frontend_url
    return RedirectResponse(build_auth_url(redirect_uri=redirect_uri, state=state))


@router.get("/callback")
async def bunq_callback(code: str | None = None, state: str | None = None, error: str | None = None):
    if error:
        return RedirectResponse(f"{state or settings.frontend_url}?bunq_error={error}")

    if not code:
        return {"error": "No code received from Bunq"}

    redirect_uri = f"{settings.app_base_url}{_CALLBACK_PATH}"
    try:
        token_data = await exchange_code_for_token(code=code, redirect_uri=redirect_uri)
        redirect_to = state or settings.frontend_url
        return RedirectResponse(
            f"{redirect_to}?bunq_connected=1&token_type={token_data.get('token_type', 'bearer')}"
        )
    except Exception as exc:
        return {"error": str(exc), "code": code}


@router.get("/test")
async def test_credentials():
    if not _has_credentials():
        return {"valid": False, "reason": "BUNQ_CLIENT_ID / BUNQ_CLIENT_SECRET not set in .env"}
    return await probe_credentials()


@router.post("/disconnect")
def disconnect():
    _token_store.clear()
    _bunq_context.clear()
    return {"status": "disconnected"}


@router.post("/sandbox-api-connect")
async def sandbox_api_connect():
    """
    Sandbox only: bypass OAuth by using BUNQ_API_KEY directly to create a session.
    This lets the demo work without needing the Bunq sandbox mobile app.
    """
    if settings.bunq_environment != "SANDBOX":
        raise HTTPException(403, "Only available in SANDBOX mode")

    api_key = settings.bunq_api_key
    if not api_key:
        raise HTTPException(400, "BUNQ_API_KEY not set in .env — run setup_bunq_sandbox.py first")

    _token_store["organiser"] = api_key
    _persist_token_to_env(api_key)

    ctx = await discover_account(api_key)
    if not ctx:
        raise HTTPException(502, "Session created but account discovery failed — check backend logs")

    return {
        "status": "connected",
        "user_id": ctx.get("user_id"),
        "iban": ctx.get("iban"),
        "balance_str": ctx.get("balance_str"),
    }


# ── New: account details & sandbox helpers ─────────────────────────────────────

@router.post("/connect-user")
async def connect_user(user_id: str):
    """
    Sandbox only: connect a specific sandbox user by their app user_id (e.g. 'demo_arhan').
    Creates a Bunq session using their hardcoded sandbox API key and discovers their account.
    """
    if settings.bunq_environment != "SANDBOX":
        raise HTTPException(403, "Only available in SANDBOX mode")
    if user_id not in SANDBOX_USER_KEYS:
        raise HTTPException(400, f"Unknown sandbox user: {user_id}. Valid: {list(SANDBOX_USER_KEYS)}")

    ctx = await connect_sandbox_user(user_id)
    if not ctx:
        raise HTTPException(502, f"Could not create Bunq session for {user_id} — check backend logs")

    return {
        "status": "connected",
        "app_user_id": user_id,
        "phone": SANDBOX_USER_PHONES.get(user_id),
        "bunq_user_id": ctx.get("user_id"),
        "iban": ctx.get("iban"),
        "balance_str": ctx.get("balance_str"),
        "balance_cents": ctx.get("balance_cents"),
        "display_name": ctx.get("display_name"),
    }


@router.get("/accounts")
async def get_accounts(user_id: str | None = None):
    """
    Return the discovered Bunq account context.
    If user_id is provided (e.g. 'demo_arhan'), return that sandbox user's account.
    Otherwise fall back to the OAuth organiser account.
    """
    # Per-user path for sandbox personas
    if user_id:
        ctx = get_user_context(user_id)
        if not ctx and user_id in SANDBOX_USER_KEYS:
            # Auto-connect if not yet connected this session
            ctx = await connect_sandbox_user(user_id)
        if ctx:
            return {"accounts": [dict(ctx)]}
        return {"accounts": [], "message": f"User '{user_id}' not connected — call POST /api/bunq/connect-user first"}

    # Original single-user / OAuth organiser path
    token = _get_token()
    if not token:
        return {"accounts": [], "message": "No OAuth token — connect via /api/bunq/connect first"}

    if not _bunq_context:
        await discover_account(token)

    if _bunq_context:
        try:
            balance_cents = await bunq_client.get_balance_cents()
            _bunq_context["balance_cents"] = balance_cents
        except Exception:
            _bunq_context["balance_cents"] = int(float(_bunq_context.get("balance_str", "0")) * 100)

        return {"accounts": [dict(_bunq_context)]}

    return {"accounts": [], "message": "Account discovery failed — check logs"}


@router.get("/payments")
async def list_payments(count: int = 20, user_id: str | None = None):
    """Return the most recent payments from the connected Bunq account."""
    if user_id:
        from services.bunq_client import _user_contexts, _session_cache
        import httpx as _httpx
        ctx = get_user_context(user_id)
        if not ctx and user_id in SANDBOX_USER_KEYS:
            ctx = await connect_sandbox_user(user_id)
        if not ctx:
            return {"payments": [], "message": f"User '{user_id}' not connected"}
        session_token = ctx.get("session_token") or _session_cache.get(user_id, {}).get("token")
        if not session_token:
            return {"payments": [], "message": "No session token for user"}
        from services.bunq_client import _urls, _auth_headers_for
        base = _urls()["api"]
        uid = ctx["user_id"]
        aid = ctx["account_id"]
        try:
            async with _httpx.AsyncClient() as client:
                r = await client.get(
                    f"{base}/user/{uid}/monetary-account/{aid}/payment",
                    params={"count": count},
                    headers=_auth_headers_for(session_token),
                    timeout=15,
                )
                r.raise_for_status()
            payments = []
            for entry in r.json().get("Response", []):
                p = entry.get("Payment")
                if not p:
                    continue
                payments.append({
                    "id": str(p.get("id", "")),
                    "amount_cents": int(float(p.get("amount", {}).get("value", "0")) * 100),
                    "currency": p.get("amount", {}).get("currency", "EUR"),
                    "description": p.get("description", ""),
                    "type": p.get("type", ""),
                    "created_at": p.get("created", ""),
                    "counterparty_name": p.get("counterparty_alias", {}).get("display_name", ""),
                    "counterparty_iban": next(
                        (a["value"] for a in p.get("counterparty_alias", {}).get("alias", []) if a.get("type") == "IBAN"),
                        None,
                    ),
                })
            return {"payments": payments}
        except Exception as exc:
            log.warning("list_payments for %s failed: %s", user_id, exc)
            return {"payments": [], "message": str(exc)}

    # Original organiser path
    token = _get_token()
    if not token:
        return {"payments": [], "message": "Not connected"}
    if not _bunq_context:
        await discover_account(token)
    payments = await bunq_client.list_payments(count=count)
    return {"payments": payments}


@router.post("/fund-sandbox")
async def fund_sandbox(body: dict = Body(default={})):
    """Sandbox only: send a real Bunq sandbox payment into our account."""
    if settings.bunq_environment != "SANDBOX":
        raise HTTPException(403, "Only available in SANDBOX mode")
    amount = float(body.get("amount_euros", 500.0))
    result = await bunq_client.fund_sandbox_account(amount_euros=amount)
    if not result.get("ok"):
        raise HTTPException(502, result.get("error", "Funding failed"))
    return {"status": "funded", "amount_euros": amount, "balance_cents": result.get("balance_cents", 0)}


@router.post("/sandbox-topup")
async def sandbox_topup(body: dict = Body(...), db: Session = Depends(get_db)):
    """
    Sandbox only: simulate a Bunq payment from a participant into the night-out pool.
    Records a real ledger inflow without requiring actual Bunq API credentials.
    Useful for demo: confirms that a participant "paid" their share.
    """
    night_id: str = body.get("night_id", "")
    participant_name: str = body.get("participant_name", "")
    amount_cents: int = int(body.get("amount_cents", 5000))

    if not night_id or not participant_name:
        raise HTTPException(400, "night_id and participant_name are required")

    night = db.get(models.NightOut, night_id)
    if not night:
        raise HTTPException(404, "Night out not found")

    participant = (
        db.query(models.Participant)
        .filter(
            models.Participant.night_out_id == night_id,
            models.Participant.name.ilike(f"%{participant_name}%"),
        )
        .first()
    )
    if not participant:
        raise HTTPException(404, f"Participant matching '{participant_name}' not found in this night out")

    fake_payment_id = f"sandbox_{random.randint(100000, 999999)}"
    idem_key = f"sandbox_topup_{night_id}_{participant.id}_{fake_payment_id}"

    entry = ledger_service.record_pool_inflow(
        db=db,
        night_out=night,
        participant=participant,
        amount_cents=amount_cents,
        bunq_payment_id=fake_payment_id,
        idempotency_key=idem_key,
    )

    return {
        "status": "ok",
        "payment_id": fake_payment_id,
        "amount_cents": amount_cents,
        "participant": participant.name,
        "pool_balance_cents": night.pool_balance_cents,
        "ledger_entry_id": entry.id,
    }
