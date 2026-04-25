"""
Bunq OAuth2 routes.

GET  /api/bunq/status      → whether credentials are configured + token present
GET  /api/bunq/auth-url    → Bunq consent-screen URL (redirect user here)
GET  /api/bunq/callback    → OAuth2 redirect handler; exchanges code → token
GET  /api/bunq/test        → probe the configured credentials against Bunq
"""

from fastapi import APIRouter
from fastapi.responses import RedirectResponse

from config import settings
from services.bunq_client import (
    _has_credentials,
    _get_token,
    _token_store,
    build_auth_url,
    exchange_code_for_token,
    probe_credentials,
)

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
    }


@router.get("/auth-url")
def get_auth_url(redirect_back: str | None = None):
    """Return (or redirect to) the Bunq OAuth2 consent URL."""
    redirect_uri = f"{settings.app_base_url}{_CALLBACK_PATH}"
    state = redirect_back or settings.frontend_url
    url = build_auth_url(redirect_uri=redirect_uri, state=state)
    # Return JSON so the frontend can open it, or redirect directly
    return {"auth_url": url, "redirect_uri": redirect_uri}


@router.get("/connect")
def connect_bunq(redirect_back: str | None = None):
    """Hard redirect to Bunq consent screen (for browser-initiated flow)."""
    redirect_uri = f"{settings.app_base_url}{_CALLBACK_PATH}"
    state = redirect_back or settings.frontend_url
    url = build_auth_url(redirect_uri=redirect_uri, state=state)
    return RedirectResponse(url)


@router.get("/callback")
async def bunq_callback(code: str | None = None, state: str | None = None, error: str | None = None):
    """
    Bunq redirects here after user approval.
    Exchanges the authorization code for an access token, then redirects
    the user back to the frontend.
    """
    if error:
        redirect_to = state or settings.frontend_url
        return RedirectResponse(f"{redirect_to}?bunq_error={error}")

    if not code:
        return {"error": "No code received from Bunq"}

    redirect_uri = f"{settings.app_base_url}{_CALLBACK_PATH}"
    try:
        token_data = await exchange_code_for_token(code=code, redirect_uri=redirect_uri)
        access_token = token_data.get("access_token", "")
        redirect_to = state or settings.frontend_url
        return RedirectResponse(
            f"{redirect_to}?bunq_connected=1&token_type={token_data.get('token_type', 'bearer')}"
        )
    except Exception as exc:
        return {"error": str(exc), "code": code}


@router.get("/test")
async def test_credentials():
    """
    Probe the configured Bunq client_id + client_secret.
    Returns whether Bunq recognises the credentials.
    """
    if not _has_credentials():
        return {
            "valid": False,
            "reason": "BUNQ_CLIENT_ID / BUNQ_CLIENT_SECRET not set in .env",
        }
    result = await probe_credentials()
    return result


@router.post("/disconnect")
def disconnect():
    """Clear the stored access token (for testing)."""
    _token_store.clear()
    return {"status": "disconnected"}
