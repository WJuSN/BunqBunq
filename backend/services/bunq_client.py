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

import hashlib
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

# In-memory token store keyed by user_id
_token_store: dict[str, str] = {}

# Discovered after OAuth: real user_id, account_id, IBAN, balance
_bunq_context: dict = {}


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


_init_from_env()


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
    return {
        "Content-Type": "application/json",
        "User-Agent": "NightOutPoolApp/1.0",
        "X-Bunq-Client-Authentication": token,
    }


# ── Account discovery ─────────────────────────────────────────────────────────

async def discover_account(token: str) -> dict:
    """
    After OAuth, discover the real Bunq user ID, account ID, and IBAN.
    Populates _bunq_context which all API calls use instead of hardcoded /user/1/.
    """
    base = _urls()["api"]
    headers = _auth_headers_for(token)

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
        token = _get_token(user_id)
        h = {"Content-Type": "application/json", "User-Agent": "NightOutPoolApp/1.0"}
        if token:
            h["X-Bunq-Client-Authentication"] = token
        return h

    def _is_mock(self, user_id: str = "organiser") -> bool:
        return not _get_token(user_id)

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
            return random.randint(1500, 20000)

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
            log.warning("bunq.me creation failed: %s — using mock", exc)

        rand = "".join(random.choices(string.ascii_lowercase + string.digits, k=8))
        return f"https://bunq.me/NightOutPool/{rand}"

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


bunq_client = BunqClient()
