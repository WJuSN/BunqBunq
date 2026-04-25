"""
One-time Bunq sandbox setup.

What this does:
  1. Creates a fresh sandbox user (no auth needed)
  2. Generates an RSA-2048 keypair for request signing
  3. Registers an installation with Bunq
  4. Creates a device server
  5. Opens a session (gets a session token)
  6. Creates an OAuth client with http://localhost:8000/api/bunq/callback registered
  7. Patches backend/.env with all credentials

Run once from the project root:
  python backend/setup_bunq_sandbox.py
"""

import base64
import json
import sys
import uuid
from pathlib import Path

import httpx

SANDBOX_API = "https://public-api.sandbox.bunq.com/v1"
CALLBACK_URL = "http://localhost:8000/api/bunq/callback"
ENV_PATH = Path(__file__).parent / ".env"


# ── Helpers ───────────────────────────────────────────────────────────────────

def _req_id() -> str:
    return str(uuid.uuid4())


def _base_headers() -> dict:
    return {
        "Content-Type": "application/json",
        "User-Agent": "NightOutApp/1.0",
        "X-Bunq-Client-Request-Id": _req_id(),
        "X-Bunq-Geolocation": "0 0 0 0 000",
        "X-Bunq-Language": "en_US",
        "X-Bunq-Region": "nl_NL",
    }


def _sign(private_key, body: str) -> str:
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import padding
    sig = private_key.sign(body.encode("utf-8"), padding.PKCS1v15(), hashes.SHA256())
    return base64.b64encode(sig).decode()


def _auth_headers(token: str, body: str = "", private_key=None) -> dict:
    h = _base_headers()
    h["X-Bunq-Client-Authentication"] = token
    if private_key and body:
        h["X-Bunq-Client-Signature"] = _sign(private_key, body)
    return h


def _check(r: httpx.Response, step: str) -> None:
    if r.status_code >= 400:
        print(f"\nFAILED: {step} (HTTP {r.status_code}):")
        try:
            print(json.dumps(r.json(), indent=2))
        except Exception:
            print(r.text[:500])
        sys.exit(1)


def _patch_env(updates: dict) -> None:
    lines = ENV_PATH.read_text(encoding="utf-8").splitlines() if ENV_PATH.exists() else []
    result, written = [], set()
    for line in lines:
        key = line.split("=")[0].strip()
        if key in updates:
            result.append(f"{key}={updates[key]}")
            written.add(key)
        else:
            result.append(line)
    for k, v in updates.items():
        if k not in written:
            result.append(f"{k}={v}")
    ENV_PATH.write_text("\n".join(result) + "\n", encoding="utf-8")
    print(f"   .env updated ({ENV_PATH})")


# ── Main setup flow ───────────────────────────────────────────────────────────

def run() -> None:
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import rsa

    # ── Step 1: Create sandbox user ──────────────────────────────────────────
    print("1. Creating Bunq sandbox user...")
    r = httpx.post(f"{SANDBOX_API}/sandbox-user-person", headers=_base_headers(), timeout=30)
    _check(r, "sandbox-user-person")
    api_key = r.json()["Response"][0]["ApiKey"]["api_key"]
    print(f"   API key: {api_key[:20]}...")

    # ── Step 2: Generate RSA-2048 keypair ────────────────────────────────────
    print("2. Generating RSA-2048 keypair...")
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pub_pem = private_key.public_key().public_bytes(
        serialization.Encoding.PEM,
        serialization.PublicFormat.SubjectPublicKeyInfo,
    ).decode()
    priv_pem = private_key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    ).decode()

    # ── Step 3: Register installation ───────────────────────────────────────
    print("3. Registering installation...")
    body = json.dumps({"client_public_key": pub_pem})
    r = httpx.post(f"{SANDBOX_API}/installation", content=body, headers=_base_headers(), timeout=30)
    _check(r, "installation")
    inst_token = next(e["Token"]["token"] for e in r.json()["Response"] if "Token" in e)
    print(f"   Installation token: {inst_token[:20]}...")

    # ── Step 4: Register device server ──────────────────────────────────────
    print("4. Registering device server...")
    body = json.dumps({"description": "NightOutApp", "secret": api_key, "permitted_ips": ["*"]})
    r = httpx.post(
        f"{SANDBOX_API}/device-server", content=body,
        headers=_auth_headers(inst_token, body, private_key), timeout=30,
    )
    _check(r, "device-server")

    # ── Step 5: Open session ─────────────────────────────────────────────────
    print("5. Opening session...")
    body = json.dumps({"secret": api_key})
    r = httpx.post(
        f"{SANDBOX_API}/session-server", content=body,
        headers=_auth_headers(inst_token, body, private_key), timeout=30,
    )
    _check(r, "session-server")
    resp_list = r.json()["Response"]
    session_token = next(e["Token"]["token"] for e in resp_list if "Token" in e)
    user_id = None
    for e in resp_list:
        for key in ("UserPerson", "UserCompany", "UserLight", "UserApiKey"):
            if key in e:
                user_id = e[key]["id"]
                break
        if user_id:
            break
    print(f"   Session token: {session_token[:20]}...")
    print(f"   User ID: {user_id}")

    # ── Step 6: Create OAuth client ──────────────────────────────────────────
    print("6. Creating OAuth client...")
    body = json.dumps({"status": "ACTIVE"})
    r = httpx.post(
        f"{SANDBOX_API}/user/{user_id}/oauth-client", content=body,
        headers=_auth_headers(session_token, body, private_key), timeout=30,
    )
    _check(r, "oauth-client create")
    oauth_client_id = r.json()["Response"][0]["Id"]["id"]
    print(f"   OAuth client ID: {oauth_client_id}")

    # ── Step 7: Retrieve client_id + client_secret ───────────────────────────
    print("7. Retrieving OAuth credentials...")
    r = httpx.get(
        f"{SANDBOX_API}/user/{user_id}/oauth-client/{oauth_client_id}",
        headers=_auth_headers(session_token), timeout=30,
    )
    _check(r, "oauth-client get")
    oauth_obj = r.json()["Response"][0]["OauthClient"]
    client_id = oauth_obj.get("client_id", oauth_obj.get("id", ""))
    client_secret = oauth_obj.get("secret", oauth_obj.get("client_secret", ""))
    print(f"   client_id: {str(client_id)[:20]}...")

    # ── Step 8: Register callback URL ────────────────────────────────────────
    print(f"8. Registering callback URL: {CALLBACK_URL}")
    body = json.dumps({"url": CALLBACK_URL})
    r = httpx.post(
        f"{SANDBOX_API}/user/{user_id}/oauth-client/{oauth_client_id}/callback-url",
        content=body, headers=_auth_headers(session_token, body, private_key), timeout=30,
    )
    _check(r, "callback-url")
    print("   Callback URL registered!")

    # ── Step 9: Save everything to .env ──────────────────────────────────────
    print("9. Saving credentials to .env...")
    priv_b64 = base64.b64encode(priv_pem.encode()).decode()
    _patch_env({
        "BUNQ_CLIENT_ID": str(client_id),
        "BUNQ_CLIENT_SECRET": str(client_secret),
        "BUNQ_ACCESS_TOKEN": "",
        "BUNQ_API_KEY": api_key,
        "BUNQ_INSTALLATION_TOKEN": inst_token,
        "BUNQ_PRIVATE_KEY": priv_b64,
    })

    print(f"""
=== Bunq sandbox setup complete! ===

   client_id     : {client_id}
   callback URL  : {CALLBACK_URL}

Restart the backend, then visit:
  http://localhost:8000/api/bunq/connect

The browser will show the Bunq sandbox OAuth consent screen.
Use the Bunq sandbox app (TestFlight / Android emulator) to approve,
and you will be redirected back with a working access token.
""")


if __name__ == "__main__":
    run()
