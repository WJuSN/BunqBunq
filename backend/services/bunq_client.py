"""
Bunq OAuth2 client.

Authentication flow:
  1. GET  /api/bunq/auth-url  → redirect user to Bunq consent screen
  2. User approves → Bunq redirects to /api/bunq/callback?code=CODE
  3. POST to Bunq token endpoint → exchange CODE for access_token
  4. discover_account() → GET /user + GET /user/{id}/monetary-account
     Caches user_id, account_id, IBAN into _bunq_context
  5. All monetary calls use the discovered context.
     Without a token the client falls back to mock responses.
"""

import asyncio
import base64
import hashlib
import json
import logging
import random
import string
import time
import uuid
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

# In-memory token store keyed by user_id (stores OAuth access tokens)
_token_store: dict[str, str] = {}

# Discovered after OAuth: real user_id, account_id, IBAN, balance (single-user / organiser)
_bunq_context: dict = {}

# Per-sandbox-user contexts: app_user_id → {user_id, account_id, iban, balance_cents, ...}
_user_contexts: dict[str, dict] = {}

# Installation context loaded from config (set once at startup)
_installation_token: str | None = None
_private_key = None  # cryptography RSA private key object

# Session token cache: user_id -> {"token": str, "expires_at": float}
_session_cache: dict[str, dict] = {}

# ── Hardcoded sandbox credentials (safe for hackathon — these are sandbox-only keys) ──
SANDBOX_USER_KEYS: dict[str, str] = {
    "demo_arhan": "sandbox_94c43ee073bc05a440f1fe39f26db922c526b1a9bd435c03759b1994",
    "demo_lena":  "sandbox_4fe9c4d939616c7ab256d042057041f5e905b18ee75cfd482472f6a6",
    "demo_max":   "sandbox_2e2551fb07bb68ff37d8839b796df36bf2c47b9f02bcecfa52bc00ec",
    "demo_sara":  "sandbox_b27b591bb5b9ea1e0a802235f4b38c4a8b6b9379123ec318a44ea69e",
}

SANDBOX_USER_PHONES: dict[str, str] = {
    "demo_arhan": "+31613234688",
    "demo_lena":  "+31616269385",
    "demo_max":   "+31616391433",
    "demo_sara":  "+31616437686",
}


def _load_installation() -> None:
    """Load RSA private key and installation token from settings (written by setup_bunq_sandbox.py)."""
    global _installation_token, _private_key
    if settings.bunq_installation_token:
        _installation_token = settings.bunq_installation_token
    if settings.bunq_private_key:
        try:
            from cryptography.hazmat.primitives.serialization import load_pem_private_key
            pem = base64.b64decode(settings.bunq_private_key.encode())
            _private_key = load_pem_private_key(pem, password=None)
            log.info("Bunq installation context loaded (token + private key)")
        except Exception as exc:
            log.warning("Could not load Bunq private key: %s", exc)


def _sign_body(body: str) -> str | None:
    if not _private_key or not body:
        return None
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import padding
    sig = _private_key.sign(body.encode("utf-8"), padding.PKCS1v15(), hashes.SHA256())
    return base64.b64encode(sig).decode()


def _new_req_id() -> str:
    return str(uuid.uuid4())


def _base_headers() -> dict:
    return {
        "Content-Type": "application/json",
        "User-Agent": "NightOutPoolApp/1.0",
        "X-Bunq-Client-Request-Id": _new_req_id(),
        "X-Bunq-Geolocation": "0 0 0 0 000",
        "X-Bunq-Language": "en_US",
        "X-Bunq-Region": "nl_NL",
    }


def _full_headers(auth_token: str, body: str = "") -> dict:
    """Build headers with all required Bunq fields and optional request signature."""
    h = _base_headers()
    h["X-Bunq-Client-Authentication"] = auth_token
    sig = _sign_body(body)
    if sig:
        h["X-Bunq-Client-Signature"] = sig
    return h


def _full_headers_with_key(auth_token: str, body: str = "", key=None) -> dict:
    """Like _full_headers but signs with an explicit RSA key instead of the global one."""
    h = _base_headers()
    h["X-Bunq-Client-Authentication"] = auth_token
    if key and body:
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import padding as _padding
        sig = key.sign(body.encode("utf-8"), _padding.PKCS1v15(), hashes.SHA256())
        h["X-Bunq-Client-Signature"] = base64.b64encode(sig).decode()
    return h


async def create_session(access_token: str, cache_key: str = "organiser") -> str | None:
    """
    Exchange a Bunq OAuth access token (or API key) for a session token.
    The session token is what all real API calls must use.
    Requires a valid installation (BUNQ_INSTALLATION_TOKEN + BUNQ_PRIVATE_KEY in .env).
    """
    # Return cached session if still valid (leave 5-min buffer)
    cached = _session_cache.get(cache_key)
    if cached and cached.get("expires_at", 0) > time.time() + 300:
        return cached["token"]

    if not _installation_token:
        log.warning("No BUNQ_INSTALLATION_TOKEN — run setup_bunq_sandbox.py first")
        return None

    base = _urls()["api"]
    body = json.dumps({"secret": access_token})
    try:
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{base}/session-server", content=body,
                headers=_full_headers(_installation_token, body), timeout=15,
            )
            r.raise_for_status()
        resp = r.json()["Response"]
        session_token = next(e["Token"]["token"] for e in resp if "Token" in e)
        # Sandbox sessions default to 604800 s (7 days); cache for 23 hours to be safe
        _session_cache[cache_key] = {"token": session_token, "expires_at": time.time() + 82800}
        log.info("Bunq session created (cache_key=%s)", cache_key)
        return session_token
    except Exception as exc:
        log.warning("Bunq session creation failed: %s", exc)
        return None


# ── Token persistence ─────────────────────────────────────────────────────────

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
    _load_installation()


_init_from_env()


# ── Per-user sandbox helpers ──────────────────────────────────────────────────

async def _discover_account_for(session_token: str, cache_key: str) -> dict:
    """Discover Bunq account using a specific session token; store result in _user_contexts."""
    base = _urls()["api"]
    headers = _auth_headers_for(session_token)

    try:
        async with httpx.AsyncClient() as client:
            r = await client.get(f"{base}/user", headers=headers, timeout=15)
            r.raise_for_status()
            users = r.json().get("Response", [])

            user_id = None
            for entry in users:
                for key in ("UserPerson", "UserCompany", "UserLight", "UserApiKey"):
                    obj = entry.get(key)
                    if obj:
                        user_id = obj.get("id")
                        break
                if user_id:
                    break

            if not user_id:
                log.warning("_discover_account_for(%s): no user in response", cache_key)
                return {}

            r2 = await client.get(
                f"{base}/user/{user_id}/monetary-account",
                headers=headers, timeout=15,
            )
            r2.raise_for_status()
            accounts = r2.json().get("Response", [])

        for entry in accounts:
            bank = entry.get("MonetaryAccountBank") or entry.get("MonetaryAccountSavings")
            if not bank or bank.get("status") != "ACTIVE":
                continue

            account_id = bank["id"]
            iban = next(
                (a["value"] for a in bank.get("alias", []) if a.get("type") == "IBAN"),
                None,
            )
            balance_str = bank.get("balance", {}).get("value", "0")

            ctx = {
                "user_id": user_id,
                "account_id": account_id,
                "iban": iban,
                "balance_str": balance_str,
                "balance_cents": int(float(balance_str) * 100),
                "currency": bank.get("currency", "EUR"),
                "display_name": bank.get("display_name", ""),
                "session_token": session_token,
            }
            _user_contexts[cache_key] = ctx
            log.info(
                "Account discovered for %s: bunq_user=%s iban=%s balance=%s",
                cache_key, user_id, iban, balance_str,
            )
            return ctx

    except Exception as exc:
        log.warning("_discover_account_for(%s) failed: %s", cache_key, exc)

    return {}


async def connect_sandbox_user(app_user_id: str) -> dict:
    """
    Create a Bunq session for a known sandbox user (by their app user ID like 'demo_arhan')
    and cache their real account context.  Returns the context dict on success, {} on failure.
    """
    api_key = SANDBOX_USER_KEYS.get(app_user_id)
    if not api_key:
        log.warning("connect_sandbox_user: unknown user %s", app_user_id)
        return {}

    _token_store[app_user_id] = api_key
    session_token = await create_session(api_key, cache_key=app_user_id)
    if not session_token:
        log.warning("connect_sandbox_user: session creation failed for %s", app_user_id)
        return {}

    return await _discover_account_for(session_token, app_user_id)


def get_user_context(app_user_id: str) -> dict:
    """Return the cached account context for a specific sandbox user, or {}."""
    return _user_contexts.get(app_user_id, {})


# ── IBAN helpers ──────────────────────────────────────────────────────────────

def _iban_check_digits(bban: str, country: str = "NL") -> str:
    """Compute IBAN check digits (ISO 13616 MOD-97)."""
    rearranged = (bban + country + "00").upper()
    numeric = "".join(
        str(ord(c) - 55) if c.isalpha() else c
        for c in rearranged
    )
    check = 98 - (int(numeric) % 97)
    return f"{check:02d}"


def sandbox_iban_for(name: str) -> str:
    """
    Generate a deterministic, valid NL IBAN for a sandbox participant.
    Bunq sandbox accepts payments to any valid IBAN format.
    """
    h = int(hashlib.md5(name.lower().strip().encode()).hexdigest(), 16)
    account_num = h % 10_000_000_000  # 10 digits
    bban = f"BUNQ{account_num:010d}"
    check = _iban_check_digits(bban)
    return f"NL{check}{bban}"


# ── Basic helpers ─────────────────────────────────────────────────────────────

def _urls() -> dict:
    return _ENV.get(settings.bunq_environment, _ENV["SANDBOX"])


def _has_credentials() -> bool:
    return bool(settings.bunq_client_id and settings.bunq_client_secret)


def _get_token(user_id: str = "organiser") -> str | None:
    return _token_store.get(user_id) or settings.bunq_access_token or None


def _auth_headers_for(token: str) -> dict:
    return _full_headers(token)


# ── Account discovery ─────────────────────────────────────────────────────────

async def discover_account(token: str) -> dict:
    """
    After OAuth, exchange the access token for a session token, then discover
    the real Bunq user ID, account ID, and IBAN.
    Populates _bunq_context which all API calls use instead of hardcoded /user/1/.
    """
    base = _urls()["api"]
    # Access token → session token (required by Bunq for all non-OAuth API calls)
    session_token = await create_session(token)
    effective_token = session_token or token
    if session_token:
        _bunq_context["session_token"] = session_token
        log.info("Using session token for API calls")
    else:
        log.warning("No session token available — using access token directly (may fail)")
    headers = _auth_headers_for(effective_token)

    try:
        async with httpx.AsyncClient() as client:
            # Step 1: resolve user ID
            r = await client.get(f"{base}/user", headers=headers, timeout=15)
            r.raise_for_status()
            users = r.json().get("Response", [])

            user_id = None
            for entry in users:
                for key in ("UserPerson", "UserCompany", "UserLight", "UserApiKey"):
                    obj = entry.get(key)
                    if obj:
                        user_id = obj.get("id")
                        break
                if user_id:
                    break

            if not user_id:
                log.warning("discover_account: no user found in response")
                return {}

            # Step 2: list monetary accounts
            r2 = await client.get(
                f"{base}/user/{user_id}/monetary-account",
                headers=headers,
                timeout=15,
            )
            r2.raise_for_status()
            accounts = r2.json().get("Response", [])

        for entry in accounts:
            bank = entry.get("MonetaryAccountBank") or entry.get("MonetaryAccountSavings")
            if not bank:
                continue
            if bank.get("status") != "ACTIVE":
                continue

            account_id = bank["id"]
            iban = next(
                (a["value"] for a in bank.get("alias", []) if a.get("type") == "IBAN"),
                None,
            )
            balance_str = bank.get("balance", {}).get("value", "0")
            currency = bank.get("currency", "EUR")

            _bunq_context.update({
                "user_id": user_id,
                "account_id": account_id,
                "iban": iban,
                "balance_str": balance_str,
                "currency": currency,
                "display_name": bank.get("display_name", ""),
            })
            log.info(
                "Bunq account discovered: user=%s account=%s iban=%s balance=%s%s",
                user_id, account_id, iban, balance_str, currency,
            )

            # Register webhook filter now that we have user_id + session token.
            if session_token:
                await register_webhook_filter(session_token, user_id)

            return dict(_bunq_context)

    except Exception as exc:
        log.warning("discover_account failed: %s", exc)

    return {}


# ── OAuth2 helpers ────────────────────────────────────────────────────────────

def build_auth_url(redirect_uri: str, state: str = "") -> str:
    base = _urls()["oauth_auth"]
    params = f"response_type=code&client_id={settings.bunq_client_id}&redirect_uri={redirect_uri}"
    if state:
        params += f"&state={state}"
    return f"{base}?{params}"


async def exchange_code_for_token(code: str, redirect_uri: str) -> dict:
    """Exchange an OAuth2 authorization code for an access token, then auto-discover account."""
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
        # Auto-discover user ID and account so subsequent API calls use real IDs
        await discover_account(token)

    return data


async def probe_credentials() -> dict:
    """Probe whether client_id/secret are recognised by Bunq (uses dummy code)."""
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

        bunq_errors = body.get("Error", [])
        bunq_desc = bunq_errors[0].get("error_description", "") if bunq_errors else ""
        oauth_error = body.get("error", "")
        oauth_desc = body.get("error_description", bunq_desc)
        desc_lower = (bunq_desc or oauth_desc).lower()

        if r.status_code == 200 and body.get("access_token"):
            return {"valid": True, "reason": "Token issued", "http_status": 200}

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

        return {
            "valid": None,
            "reason": f"⚠️  Unexpected Bunq response (HTTP {r.status_code})",
            "bunq_description": bunq_desc or oauth_desc,
            "http_status": r.status_code,
            "body": body,
        }

    except httpx.RequestError as exc:
        return {"valid": False, "reason": f"Network error: {exc}"}


# ── Authenticated Bunq API client ─────────────────────────────────────────────

class BunqClient:
    def _headers(self, user_id: str = "organiser") -> dict:
        # Prefer session token (valid API token) over raw access token
        session_token = _session_cache.get(user_id, {}).get("token") or _bunq_context.get("session_token")
        token = session_token or _get_token(user_id)
        return _full_headers(token or "")

    def _is_mock(self, user_id: str = "organiser") -> bool:
        has_session = bool(_session_cache.get(user_id) or _bunq_context.get("session_token"))
        return not (has_session or _get_token(user_id))

    def _user_id(self) -> int:
        """Real discovered user ID, or 1 as fallback (sandbox default)."""
        return _bunq_context.get("user_id", 1)

    def _account_id(self, override: str = "") -> str:
        """Discovered account ID, or the caller's override."""
        return override or str(_bunq_context.get("account_id", "1"))

    async def get_accounts(self) -> list[dict]:
        """Return discovered account context (populated after OAuth)."""
        if not _bunq_context:
            token = _get_token()
            if token:
                await discover_account(token)
        if _bunq_context:
            return [dict(_bunq_context)]
        return []

    async def get_balance_cents(
        self, monetary_account_id: str = "", user_id: str = "organiser"
    ) -> int:
        if self._is_mock(user_id):
            cached = _bunq_context.get("balance_str", "0")
            try:
                return int(float(cached) * 100)
            except (ValueError, TypeError):
                return 0

        try:
            base = _urls()["api"]
            uid = self._user_id()
            aid = self._account_id(monetary_account_id)
            async with httpx.AsyncClient() as client:
                r = await client.get(
                    f"{base}/user/{uid}/monetary-account/{aid}",
                    headers=self._headers(user_id),
                    timeout=15,
                )
                r.raise_for_status()
            data = r.json()
            # Response wraps the account under MonetaryAccountBank
            for entry in data.get("Response", []):
                bank = entry.get("MonetaryAccountBank") or entry.get("MonetaryAccountSavings")
                if bank:
                    val = bank.get("balance", {}).get("value", "0")
                    balance_cents = int(float(val) * 100)
                    _bunq_context["balance_str"] = val
                    return balance_cents
        except Exception as exc:
            log.warning("Bunq balance check failed: %s — returning cached balance", exc)

        cached = _bunq_context.get("balance_str", "0")
        try:
            return int(float(cached) * 100)
        except (ValueError, TypeError):
            return 0

    async def create_bunq_me_link(
        self,
        description: str,
        amount_cents: int,
        redirect_url: str | None = None,
        user_id: str = "organiser",
    ) -> str | None:
        if self._is_mock(user_id):
            # No real Bunq token — return None so callers fall back to the join URL
            return None

        try:
            base = _urls()["api"]
            uid = self._user_id()
            aid = self._account_id()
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
                    f"{base}/user/{uid}/monetary-account/{aid}/bunqme-tab",
                    json=body,
                    headers=self._headers(user_id),
                    timeout=15,
                )
                r.raise_for_status()
            tab = r.json().get("Response", [{}])[0].get("BunqMeTab", {})
            url = tab.get("bunqme_tab_share_url", "")
            if url:
                return url
        except Exception as exc:
            log.warning("bunq.me creation failed: %s", exc)

        return None

    async def make_payment(
        self,
        from_account_id: str = "",
        to_iban: str = "",
        to_name: str = "",
        amount_cents: int = 0,
        description: str = "",
        user_id: str = "organiser",
    ) -> str:
        if self._is_mock(user_id):
            return f"mock_payment_{random.randint(10000, 99999)}"

        base = _urls()["api"]
        uid = self._user_id()
        aid = self._account_id(from_account_id)

        # Determine alias type: IBAN, EMAIL, or PHONE_NUMBER
        if to_iban and len(to_iban) > 4 and to_iban[:2].isalpha() and to_iban[2:4].isdigit():
            alias = {"type": "IBAN", "value": to_iban, "name": to_name}
        elif to_iban and "@" in to_iban:
            alias = {"type": "EMAIL", "value": to_iban, "name": to_name}
        elif to_iban and to_iban.lstrip("+").isdigit():
            alias = {"type": "PHONE_NUMBER", "value": to_iban, "name": to_name}
        else:
            # Fall back to a sandbox IBAN derived from the recipient's name
            alias = {"type": "IBAN", "value": sandbox_iban_for(to_name or "recipient"), "name": to_name}

        body = {
            "amount": {"currency": "EUR", "value": f"{amount_cents / 100:.2f}"},
            "counterparty_alias": alias,
            "description": description[:140],  # Bunq max 140 chars
        }
        try:
            async with httpx.AsyncClient() as client:
                r = await client.post(
                    f"{base}/user/{uid}/monetary-account/{aid}/payment",
                    json=body,
                    headers=self._headers(user_id),
                    timeout=15,
                )
                r.raise_for_status()
            payment_id = r.json().get("Response", [{}])[0].get("Id", {}).get("id", "unknown")
            return str(payment_id)
        except Exception as exc:
            log.warning("Bunq payment failed: %s", exc)
            raise


    async def list_payments(self, count: int = 20, user_id: str = "organiser") -> list[dict]:
        """Return the most recent Bunq payments for the connected account."""
        if self._is_mock(user_id):
            return []
        try:
            base = _urls()["api"]
            uid = self._user_id()
            aid = self._account_id()
            async with httpx.AsyncClient() as client:
                r = await client.get(
                    f"{base}/user/{uid}/monetary-account/{aid}/payment",
                    params={"count": count},
                    headers=self._headers(user_id),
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
                    "sub_type": p.get("sub_type", ""),
                    "created_at": p.get("created", ""),
                    "counterparty_name": p.get("counterparty_alias", {}).get("display_name", ""),
                    "counterparty_iban": next(
                        (a["value"] for a in p.get("counterparty_alias", {}).get("alias", []) if a.get("type") == "IBAN"),
                        None,
                    ),
                })
            return payments
        except Exception as exc:
            log.warning("list_payments failed: %s", exc)
            return []

    async def fund_sandbox_account(self, amount_euros: float = 50.0) -> dict:
        """
        Sandbox only: request money from sugardaddy@bunq.com which auto-accepts
        in the Bunq sandbox, crediting our account with a real Bunq payment that
        appears in the transaction history.
        Returns {"ok": bool, "balance_cents": int, "error": str|None}
        """
        if settings.bunq_environment != "SANDBOX":
            return {"ok": False, "error": "Not in SANDBOX mode"}

        session_token = (
            _session_cache.get("organiser", {}).get("token")
            or _bunq_context.get("session_token")
        )
        if not session_token:
            return {"ok": False, "error": "No session — connect first via /api/bunq/sandbox-api-connect"}

        uid = _bunq_context.get("user_id")
        aid = _bunq_context.get("account_id")
        if not uid or not aid:
            return {"ok": False, "error": "Account not yet discovered — connect first"}

        base = _urls()["api"]
        body = json.dumps({
            "amount_inquired": {"value": f"{amount_euros:.2f}", "currency": "EUR"},
            "counterparty_alias": {
                "type": "EMAIL",
                "value": "sugardaddy@bunq.com",
                "name": "Sugar Daddy",
            },
            "description": f"Sandbox top-up €{amount_euros:.0f}",
            "allow_bunqme": False,
        })

        try:
            async with httpx.AsyncClient(timeout=30) as client:
                r = await client.post(
                    f"{base}/user/{uid}/monetary-account/{aid}/request-inquiry",
                    headers=_full_headers(session_token, body),
                    content=body,
                )
                if r.status_code not in (200, 201):
                    return {"ok": False, "error": f"Request inquiry failed: HTTP {r.status_code} — {r.text[:300]}"}

            log.info("fund_sandbox: requested €%.2f from sugardaddy@bunq.com", amount_euros)

            # Give Bunq a moment to auto-accept the request
            await asyncio.sleep(2)
            balance_cents = await self.get_balance_cents()
            _bunq_context["balance_cents"] = balance_cents
            _bunq_context["balance_str"] = f"{balance_cents / 100:.2f}"
            return {"ok": True, "balance_cents": balance_cents}

        except Exception as exc:
            log.warning("fund_sandbox_account failed: %s", exc)
            return {"ok": False, "error": str(exc)}


bunq_client = BunqClient()


# ── Standalone async helpers (module-level) ───────────────────────────────────

async def register_webhook_filter(session_token: str, user_id: int) -> bool:
    """
    Register the app's webhook URL with Bunq so it can push PAYMENT events.
    POST /user/{uid}/notification-filter-url
    Called automatically after session creation in discover_account().
    """
    if not session_token:
        log.warning("register_webhook_filter: no session token — skipping")
        return False

    webhook_url = settings.app_base_url + "/api/webhooks/bunq"
    if "localhost" in settings.app_base_url:
        log.warning(
            "register_webhook_filter: app_base_url contains 'localhost' (%s) — "
            "Bunq cannot reach a local URL; registering anyway for dev completeness",
            settings.app_base_url,
        )

    base = _urls()["api"]
    body = json.dumps([
        {
            "category": "PAYMENT",
            "notification_delivery_method": "URL",
            "notification_target": webhook_url,
        }
    ])
    try:
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{base}/user/{user_id}/notification-filter-url",
                content=body,
                headers=_full_headers(session_token, body),
                timeout=15,
            )
            r.raise_for_status()
        log.info("Bunq webhook filter registered: user=%s url=%s", user_id, webhook_url)
        return True
    except Exception as exc:
        log.warning("register_webhook_filter failed: %s", exc)
        return False


async def confirm_funds(iban: str, amount_cents: int) -> bool:
    """
    PSD2 Confirmation of Funds — returns True if the account has at least
    `amount_cents` available, without exposing the exact balance.
    POST /user/{uid}/confirmation-of-funds
    Fails open (returns True) if no session or API call fails.
    """
    session_token = (
        _session_cache.get("organiser", {}).get("token")
        or _bunq_context.get("session_token")
    )
    if not session_token:
        log.warning("confirm_funds: no session token — failing open")
        return True

    uid = _bunq_context.get("user_id", 1)
    base = _urls()["api"]
    body = json.dumps({
        "pointer": {"type": "IBAN", "value": iban},
        "amount": {"currency": "EUR", "value": f"{amount_cents / 100:.2f}"},
    })
    try:
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{base}/user/{uid}/confirmation-of-funds",
                content=body,
                headers=_full_headers(session_token, body),
                timeout=15,
            )
            r.raise_for_status()
        response_list = r.json().get("Response", [])
        if response_list:
            has_funds = response_list[0].get("ConfirmationOfFunds", {}).get("has_sufficient_funds", True)
            log.info(
                "confirm_funds: iban=%s amount=%.2f EUR has_sufficient_funds=%s",
                iban, amount_cents / 100, has_funds,
            )
            return bool(has_funds)
    except Exception as exc:
        log.warning("confirm_funds failed: %s — failing open", exc)

    return True


async def create_draft_payment(
    to_iban: str,
    to_name: str,
    amount_cents: int,
    description: str,
    from_account_id: str = "",
) -> str:
    """
    Create a Bunq draft payment (PSP-compliant approach for settlement payouts).
    POST /user/{uid}/monetary-account/{aid}/draft-payment
    Falls back to a mock ID if no session token is available.
    """
    session_token = (
        _session_cache.get("organiser", {}).get("token")
        or _bunq_context.get("session_token")
    )
    if not session_token:
        mock_id = f"mock_draft_{random.randint(10000, 99999)}"
        log.warning("create_draft_payment: no session token — returning mock id %s", mock_id)
        return mock_id

    uid = _bunq_context.get("user_id", 1)
    aid = from_account_id or str(_bunq_context.get("account_id", "1"))
    base = _urls()["api"]

    # Determine alias type for the recipient
    if to_iban and len(to_iban) > 4 and to_iban[:2].isalpha() and to_iban[2:4].isdigit():
        alias = {"type": "IBAN", "value": to_iban, "name": to_name}
    elif to_iban and "@" in to_iban:
        alias = {"type": "EMAIL", "value": to_iban, "name": to_name}
    else:
        alias = {"type": "IBAN", "value": sandbox_iban_for(to_name or "recipient"), "name": to_name}

    body = json.dumps([
        {
            "status": "PENDING",
            "entries": [
                {
                    "amount": {"currency": "EUR", "value": f"{amount_cents / 100:.2f}"},
                    "counterparty_alias": alias,
                    "description": description[:140],
                }
            ],
            "number_of_required_accepts": 1,
        }
    ])
    try:
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{base}/user/{uid}/monetary-account/{aid}/draft-payment",
                content=body,
                headers=_full_headers(session_token, body),
                timeout=15,
            )
            r.raise_for_status()
        draft_id = str(
            r.json().get("Response", [{}])[0].get("Id", {}).get("id", "unknown")
        )
        log.info(
            "Draft payment created: id=%s to=%s amount=%.2f EUR",
            draft_id, to_iban, amount_cents / 100,
        )
        return draft_id
    except Exception as exc:
        log.warning("create_draft_payment failed: %s", exc)
        raise


async def check_bunqme_tab_payments(tab_id: str, account_id: str = "") -> list[dict]:
    """
    Retrieve payment result responses for a bunqme tab.
    GET /user/{uid}/monetary-account/{aid}/bunqme-tab/{tab_id}/result-response
    Returns a list of payment response objects, or [] on failure.
    """
    session_token = (
        _session_cache.get("organiser", {}).get("token")
        or _bunq_context.get("session_token")
    )
    if not session_token:
        log.warning("check_bunqme_tab_payments: no session token — returning []")
        return []

    uid = _bunq_context.get("user_id", 1)
    aid = account_id or str(_bunq_context.get("account_id", "1"))
    base = _urls()["api"]
    try:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{base}/user/{uid}/monetary-account/{aid}/bunqme-tab/{tab_id}/result-response",
                headers=_full_headers(session_token),
                timeout=15,
            )
            r.raise_for_status()
        responses = r.json().get("Response", [])
        log.info(
            "check_bunqme_tab_payments: tab=%s found %d result(s)", tab_id, len(responses)
        )
        return responses
    except Exception as exc:
        log.warning("check_bunqme_tab_payments failed: %s", exc)
        return []


async def get_spending_insights(user_id_override: int | None = None) -> list[dict]:
    """
    Fetch Bunq spending insights for the authenticated user.
    GET /user/{uid}/insights
    Returns the Response list, or [] on failure / no session.
    Used by the buffer personalisation agent.
    """
    session_token = (
        _session_cache.get("organiser", {}).get("token")
        or _bunq_context.get("session_token")
    )
    if not session_token:
        log.warning("get_spending_insights: no session token — returning []")
        return []

    uid = user_id_override or _bunq_context.get("user_id", 1)
    base = _urls()["api"]
    try:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{base}/user/{uid}/insights",
                headers=_full_headers(session_token),
                timeout=15,
            )
            r.raise_for_status()
        insights = r.json().get("Response", [])
        log.info("get_spending_insights: user=%s returned %d item(s)", uid, len(insights))
        return insights
    except Exception as exc:
        log.warning("get_spending_insights failed: %s", exc)
        return []


async def create_request_inquiry_batch(
    participant_ibans: list[dict],
    amount_cents: int,
    description: str,
    account_id: str = "",
) -> str:
    """
    Create a Bunq request inquiry batch to collect contributions from all
    participants in a single API call.
    POST /user/{uid}/monetary-account/{aid}/request-inquiry-batch
    participant_ibans: [{"iban": "NL...", "name": "Alice"}, ...]
    Returns the batch id as a string, or raises on failure.
    """
    session_token = (
        _session_cache.get("organiser", {}).get("token")
        or _bunq_context.get("session_token")
    )
    if not session_token:
        raise RuntimeError("create_request_inquiry_batch: no session token available")

    uid = _bunq_context.get("user_id", 1)
    aid = account_id or str(_bunq_context.get("account_id", "1"))
    base = _urls()["api"]

    amount_str = f"{amount_cents / 100:.2f}"
    request_inquiries = [
        {
            "amount": {"currency": "EUR", "value": amount_str},
            "counterparty_alias": {
                "type": "IBAN",
                "value": p["iban"],
                "name": p.get("name", ""),
            },
            "description": description[:140],
        }
        for p in participant_ibans
    ]
    body = json.dumps({
        "request_inquiries": request_inquiries,
        "total_amount": {"currency": "EUR", "value": amount_str},
    })
    try:
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{base}/user/{uid}/monetary-account/{aid}/request-inquiry-batch",
                content=body,
                headers=_full_headers(session_token, body),
                timeout=15,
            )
            r.raise_for_status()
        batch_id = str(
            r.json().get("Response", [{}])[0].get("Id", {}).get("id", "unknown")
        )
        log.info(
            "Request inquiry batch created: id=%s participants=%d amount=%.2f EUR",
            batch_id, len(participant_ibans), amount_cents / 100,
        )
        return batch_id
    except Exception as exc:
        log.warning("create_request_inquiry_batch failed: %s", exc)
        raise
