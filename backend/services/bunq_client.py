"""
Bunq OAuth2 client.

Authentication flow:
  1. GET  /api/bunq/auth-url  → redirect user to Bunq consent screen
  2. User approves → Bunq redirects to /api/bunq/callback?code=CODE
  3. POST to Bunq token endpoint → exchange CODE for access_token
  4. access_token stored in `_token_store`; used in X-Bunq-Client-Authentication header

All monetary calls (balance, payments, bunq.me) use the access token.
Without a token the client falls back to mock responses so the rest of the
app works during development.
"""

import logging
import random
import string
from pathlib import Path

import httpx

from config import settings

log = logging.getLogger(__name__)

# ── Bunq environment URLs ─────────────────────────────────────────────────────

_ENV = {
    "SANDBOX": {
        "api": "https://public-api.sandbox.bunq.com/v1",
        "oauth_auth": "https://oauth.sandbox.bunq.com/auth",
        "oauth_token": "https://api-oauth.sandbox.bunq.com/v1/token",
    },
    "PRODUCTION": {
        "api": "https://api.bunq.com/v1",
        "oauth_auth": "https://oauth.bunq.com/auth",
        "oauth_token": "https://api.bunq.com/v1/token",
    },
}

# In-memory token store (keyed by user_id for multi-user support in future)
_token_store: dict[str, str] = {}


def _persist_token_to_env(token: str) -> None:
    """Write BUNQ_ACCESS_TOKEN back to .env so it survives server restarts."""
    env_path = Path(__file__).resolve().parent.parent / ".env"
    try:
        lines = env_path.read_text(encoding="utf-8").splitlines() if env_path.exists() else []
        updated = False
        new_lines = []
        for line in lines:
            if line.startswith("BUNQ_ACCESS_TOKEN="):
                new_lines.append(f"BUNQ_ACCESS_TOKEN={token}")
                updated = True
            else:
                new_lines.append(line)
        if not updated:
            new_lines.append(f"BUNQ_ACCESS_TOKEN={token}")
        env_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
        log.info("Bunq access token persisted to .env")
    except Exception as exc:
        log.warning("Could not persist token to .env: %s", exc)


def _init_from_env() -> None:
    """Pre-populate in-memory store from any env-persisted token on startup."""
    if settings.bunq_access_token:
        _token_store["organiser"] = settings.bunq_access_token
        log.info("Loaded Bunq access token from .env into memory store")


_init_from_env()


def _urls() -> dict:
    return _ENV.get(settings.bunq_environment, _ENV["SANDBOX"])


def _has_credentials() -> bool:
    return bool(settings.bunq_client_id and settings.bunq_client_secret)


def _get_token(user_id: str = "organiser") -> str | None:
    """Return stored OAuth2 access token, or the env-configured token."""
    return _token_store.get(user_id) or settings.bunq_access_token or None


# ── OAuth2 helpers ────────────────────────────────────────────────────────────

def build_auth_url(redirect_uri: str, state: str = "") -> str:
    """Return the Bunq consent-screen URL to redirect the user to."""
    base = _urls()["oauth_auth"]
    params = f"response_type=code&client_id={settings.bunq_client_id}&redirect_uri={redirect_uri}"
    if state:
        params += f"&state={state}"
    return f"{base}?{params}"


async def exchange_code_for_token(code: str, redirect_uri: str) -> dict:
    """
    Exchange an OAuth2 authorization code for an access token.
    Returns the full Bunq token response dict.
    Raises httpx.HTTPStatusError on failure.
    """
    url = _urls()["oauth_token"]
    params = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri,
        "client_id": settings.bunq_client_id,
        "client_secret": settings.bunq_client_secret,
    }
    async with httpx.AsyncClient() as client:
        r = await client.post(url, params=params, timeout=15)
        r.raise_for_status()
        data = r.json()

    token = data.get("access_token", "")
    if token:
        _token_store["organiser"] = token
        _persist_token_to_env(token)
        log.info("Bunq OAuth2 token stored and persisted (env=%s)", settings.bunq_environment)
    return data


async def probe_credentials() -> dict:
    """
    Probe whether the configured client_id/secret are recognised by Bunq.

    Bunq uses its own error envelope, NOT the standard OAuth2 error format:
      {"Error": [{"error_description": "..."}]}

    Strategy: POST with a deliberate dummy code and decode Bunq's response:
    - "Invalid hash …"        → credentials valid, dummy code rejected (expected ✓)
    - "invalid_client_id …"   → wrong client_id
    - "invalid_client_secret" → wrong client_secret
    - HTTP 401                → authentication failed
    """
    if not _has_credentials():
        return {"valid": False, "reason": "No client_id/client_secret configured"}

    url = _urls()["oauth_token"]
    probe_redirect = f"{settings.app_base_url}/api/bunq/callback"

    try:
        async with httpx.AsyncClient() as client:
            r = await client.post(
                url,
                params={
                    "grant_type": "authorization_code",
                    "code": "probe_test_code_not_a_real_hash",
                    "redirect_uri": probe_redirect,
                    "client_id": settings.bunq_client_id,
                    "client_secret": settings.bunq_client_secret,
                },
                timeout=15,
            )
        body = r.json()

        # Bunq wraps errors in {"Error": [{"error_description": "..."}]}
        bunq_errors = body.get("Error", [])
        bunq_desc = bunq_errors[0].get("error_description", "") if bunq_errors else ""

        # Standard OAuth2 error fields (fallback)
        oauth_error = body.get("error", "")
        oauth_desc = body.get("error_description", bunq_desc)

        desc_lower = (bunq_desc or oauth_desc).lower()

        if r.status_code == 200 and body.get("access_token"):
            # Unlikely with a dummy code but handle it
            return {"valid": True, "reason": "Token issued (unexpected with probe code)", "http_status": 200}

        # "Invalid hash" = Bunq accepted the credentials, rejected the malformed code
        if "invalid hash" in desc_lower or "invalid_grant" in oauth_error:
            return {
                "valid": True,
                "reason": (
                    "✅ Bunq credentials are VALID. "
                    "The client_id and client_secret were accepted. "
                    "(Probe code was correctly rejected with 'Invalid hash'.)"
                ),
                "next_step": f"Visit {settings.app_base_url}/api/bunq/connect to authorise a Bunq user account.",
                "http_status": r.status_code,
            }

        if "invalid_client" in oauth_error or "invalid_client" in desc_lower:
            return {
                "valid": False,
                "reason": "❌ Bunq rejected the client_id or client_secret",
                "bunq_description": bunq_desc or oauth_desc,
                "http_status": r.status_code,
            }

        if r.status_code == 401:
            return {
                "valid": False,
                "reason": "❌ Bunq returned 401 — credentials not recognised",
                "bunq_description": bunq_desc or oauth_desc,
                "http_status": r.status_code,
            }

        # Unknown response — surface it verbatim
        return {
            "valid": None,
            "reason": f"⚠️  Unexpected Bunq response (HTTP {r.status_code}) — see body",
            "bunq_description": bunq_desc or oauth_desc,
            "http_status": r.status_code,
            "body": body,
        }

    except httpx.RequestError as exc:
        return {"valid": False, "reason": f"Network error: {exc}"}


# ── Authenticated Bunq API calls ──────────────────────────────────────────────

class BunqClient:
    def _auth_headers(self, user_id: str = "organiser") -> dict:
        token = _get_token(user_id)
        h = {"Content-Type": "application/json", "User-Agent": "NightOutPoolApp/1.0"}
        if token:
            h["X-Bunq-Client-Authentication"] = token
        return h

    def _is_mock(self, user_id: str = "organiser") -> bool:
        return not _get_token(user_id)

    async def get_balance_cents(
        self, monetary_account_id: str, user_id: str = "organiser"
    ) -> int:
        if self._is_mock(user_id) or not monetary_account_id:
            return random.randint(1500, 20000)

        try:
            base = _urls()["api"]
            async with httpx.AsyncClient() as client:
                r = await client.get(
                    f"{base}/user/1/monetary-account/{monetary_account_id}",
                    headers=self._auth_headers(user_id),
                    timeout=15,
                )
                r.raise_for_status()
            data = r.json()
            balance_str = (
                data.get("Response", [{}])[0]
                .get("MonetaryAccountBank", {})
                .get("balance", {})
                .get("value", "0")
            )
            return int(float(balance_str) * 100)
        except Exception as exc:
            log.warning("Bunq balance check failed: %s — using mock", exc)
            return random.randint(1500, 20000)

    async def create_bunq_me_link(
        self,
        description: str,
        amount_cents: int,
        redirect_url: str | None = None,
        user_id: str = "organiser",
    ) -> str:
        if self._is_mock(user_id):
            rand = "".join(random.choices(string.ascii_lowercase + string.digits, k=8))
            return f"https://bunq.me/NightOutPool/{rand}"

        try:
            base = _urls()["api"]
            body: dict = {
                "description": description,
                "amount_inquired": {
                    "currency": "EUR",
                    "value": f"{amount_cents / 100:.2f}",
                },
            }
            if redirect_url:
                body["redirect_url"] = redirect_url
            async with httpx.AsyncClient() as client:
                r = await client.post(
                    f"{base}/user/1/bunqme-tab",
                    json=body,
                    headers=self._auth_headers(user_id),
                    timeout=15,
                )
                r.raise_for_status()
            tab = r.json().get("Response", [{}])[0].get("BunqMeTab", {})
            return tab.get("bunqme_tab_share_url", "https://bunq.me/mock")
        except Exception as exc:
            log.warning("bunq.me creation failed: %s — using mock", exc)
            rand = "".join(random.choices(string.ascii_lowercase + string.digits, k=8))
            return f"https://bunq.me/NightOutPool/{rand}"

    async def make_payment(
        self,
        from_account_id: str,
        to_iban: str,
        to_name: str,
        amount_cents: int,
        description: str,
        user_id: str = "organiser",
    ) -> str:
        if self._is_mock(user_id):
            return f"mock_payment_{random.randint(10000, 99999)}"

        base = _urls()["api"]
        body = {
            "amount": {"currency": "EUR", "value": f"{amount_cents / 100:.2f}"},
            "counterparty_alias": {"type": "IBAN", "value": to_iban, "name": to_name},
            "description": description,
        }
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{base}/user/1/monetary-account/{from_account_id}/payment",
                json=body,
                headers=self._auth_headers(user_id),
                timeout=15,
            )
            r.raise_for_status()
        return str(r.json().get("Response", [{}])[0].get("Id", {}).get("id", "unknown"))


bunq_client = BunqClient()
