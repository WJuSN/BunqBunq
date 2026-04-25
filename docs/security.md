# Security

## Contents

- [Current MVP State](#current-mvp-state)
- [Known Gaps](#known-gaps)
- [Production Hardening Checklist](#production-hardening-checklist)
- [Financial Transaction Safety](#financial-transaction-safety)

---

## Current MVP State

BunqBunq was built for a hackathon MVP. The following security properties hold in the current codebase:

| Property | Status |
|----------|--------|
| HTTPS | ❌ Not enforced (runs over HTTP locally) |
| Authentication (JWT) | ❌ No auth on any route |
| Bunq webhook signature verification | ❌ Stubbed — always passes |
| SQL injection | ✅ Safe — all queries go through SQLAlchemy ORM with parameterized bindings |
| XSS | ✅ Safe — React auto-escapes rendered content |
| CORS | ✅ Restricted to `FRONTEND_URL` and localhost |
| Secret rotation | ❌ Token stored in `.env` file |
| Idempotency (double-spend prevention) | ✅ `idempotency_key` unique constraint on `LedgerEntry` |
| Input validation | ✅ Pydantic validates all request bodies; FastAPI rejects malformed input with 422 |

---

## Known Gaps

### 1. No Authentication

All API endpoints are publicly accessible. Anyone who knows a night out UUID can:
- View participant details (names, emails, IBANs)
- Record pool spends
- Execute settlement payments

**Risk:** High — financial data and IBAN numbers are exposed.

### 2. Bunq Webhook Signature Not Verified

```python
# webhooks.py — current code
# TODO: verify X-Bunq-Client-Signature header
# For MVP, always trust incoming webhook
```

An attacker could POST fake payment notifications to `/api/webhooks/bunq`, causing the pool balance to be artificially inflated without real money moving.

**Risk:** High — fraudulent pool balance manipulation.

### 3. Token Stored in .env File

After OAuth, the Bunq access token is written directly to `backend/.env`:

```python
def _persist_token_to_env():
    # Reads .env, finds BUNQ_ACCESS_TOKEN= line, replaces it
    ...
```

This is convenient for development but means the token is stored in plaintext on disk and could be leaked via file access or logs.

**Risk:** Medium — token compromise allows Bunq account access.

### 4. Default Secret Key

```python
app_secret_key: str = "change-me-in-production"
```

This default is hardcoded and widely known. If JWT auth is added later, all tokens would be trivially forgeable until this is changed.

**Risk:** Low now (JWT not used), High if auth is added without changing this.

### 5. No Rate Limiting

Any endpoint can be called at arbitrary rates. The `/api/night-outs/{id}/plan` endpoint calls the Anthropic API, which has per-minute rate limits and per-token costs.

**Risk:** Medium — abuse could incur significant API costs.

### 6. IBAN Exposure

Participant IBANs are returned in API responses (`bunq_monetary_account_id` field) without any access control. Financial data should be restricted to the account owner.

**Risk:** Medium — PII and financial data exposure.

---

## Production Hardening Checklist

### Authentication & Authorisation

- [ ] Implement JWT authentication on all routes.
- [ ] Add a `user_id` claim to the JWT; verify it matches the `organiser_id` or `participant.user_id` for sensitive operations.
- [ ] Restrict IBAN fields to the participant themselves (never expose to other participants).
- [ ] Add role-based access: organiser-only actions (record spend, execute settlement) vs. participant actions.

### Bunq Integration

- [ ] Implement `X-Bunq-Client-Signature` verification in `webhooks.py`. Bunq publishes its public key; use it to verify the HMAC-SHA256 signature.
- [ ] Store the Bunq access token in a secrets manager (AWS Secrets Manager, HashiCorp Vault) — not in `.env`.
- [ ] Set token expiry and implement refresh flow.

### Transport Security

- [ ] Enforce HTTPS everywhere. Add `Strict-Transport-Security` header.
- [ ] Set `secure` and `httpOnly` flags on any session cookies.
- [ ] Add `Content-Security-Policy` header to the Next.js app.

### Application Security

- [ ] Change `APP_SECRET_KEY` to a random 32-byte hex string before any non-local deployment.
- [ ] Add rate limiting to the FastAPI app (e.g., `slowapi` with Redis backend).
- [ ] Add request logging with correlation IDs for auditability.
- [ ] Sanitise file uploads: validate MIME type (not just extension), cap file size, scan for malware.

### Infrastructure

- [ ] Run the database with a least-privilege user (the current `nightout:nightout` user has full DB access).
- [ ] Enable PostgreSQL SSL connections.
- [ ] Enable S3 bucket encryption at rest and restrict bucket access to the backend role only (no public access).
- [ ] Rotate AWS IAM credentials regularly; prefer short-lived STS tokens.

---

## Financial Transaction Safety

Even in the MVP, several safeguards are in place for the financial layer:

### Idempotency

Every `LedgerEntry` that originates from a Bunq webhook has a unique `idempotency_key` (set to the Bunq `payment_id`). A unique database constraint prevents the same payment from being recorded twice:

```sql
UNIQUE (idempotency_key)
```

If Bunq retries a webhook, the second POST returns 200 (ignored) without crediting the pool again.

### Append-Only Ledger

`LedgerEntry` rows are never updated or deleted. The pool balance is derivable from entries at any point in time, providing a complete audit trail.

### Settlement Preview Before Execution

`GET /api/night-outs/{id}/settlement` is a read-only computation. The organiser must explicitly call `POST /settlement/execute` to trigger payments — there is no auto-execution.

### No Over-Refund Protection (Gap)

The current settlement algorithm distributes the full surplus. It does not check whether a previous settlement was already executed. In production, add a guard:

```python
if night_out.status == NightOutStatus.DONE:
    raise HTTPException(400, "Settlement already executed")
```
