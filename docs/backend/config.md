# Backend — Configuration

**File:** `backend/config.py`

Configuration is managed by `pydantic-settings`. The `Settings` class reads all values from environment variables (and the `.env` file in the backend directory). A singleton `settings` object is imported throughout the codebase.

## Contents

- [Settings Class](#settings-class)
- [All Environment Variables](#all-environment-variables)
- [Computed Properties](#computed-properties)
- [Env File Locations](#env-file-locations)
- [Secrets Warning](#secrets-warning)

---

## Settings Class

```python
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    
    # ... fields ...

settings = Settings()
```

`extra="ignore"` means unknown env variables are silently dropped — safe for shared `.env` files that contain frontend-only variables.

---

## All Environment Variables

### Application

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql+pg8000://nightout:nightout@localhost:5432/nightout` | Full SQLAlchemy connection string. Uses the pure-Python `pg8000` driver. |
| `APP_SECRET_KEY` | `"change-me-in-production"` | Secret for JWT signing (not yet enforced in MVP). **Must be changed in production.** |
| `APP_BASE_URL` | `"http://localhost:8000"` | Backend public URL, used to construct OAuth callback URIs. |
| `FRONTEND_URL` | `"http://localhost:3000"` | Frontend origin, added to CORS `allow_origins`. |

### AI

| Variable | Default | Description |
|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | `""` | Required for AI plan generation and receipt parsing. If empty, `/plan` returns a 500 error. |

### Bunq

| Variable | Default | Description |
|----------|---------|-------------|
| `BUNQ_CLIENT_ID` | `""` | OAuth2 client ID from Bunq developer portal. |
| `BUNQ_CLIENT_SECRET` | `""` | OAuth2 client secret. |
| `BUNQ_ENVIRONMENT` | `"SANDBOX"` | `"SANDBOX"` or `"PRODUCTION"`. Controls which Bunq base URL is used. |
| `BUNQ_ACCESS_TOKEN` | `""` | Persisted OAuth access token (written by `_persist_token_to_env()` after first OAuth). Pre-populate for headless environments. |

### AWS

| Variable | Default | Description |
|----------|---------|-------------|
| `AWS_ACCESS_KEY_ID` | `""` | IAM access key. If empty, AWS features fall back to mock. |
| `AWS_SECRET_ACCESS_KEY` | `""` | IAM secret key. |
| `AWS_SESSION_TOKEN` | `""` | Temporary session token (for STS/assumed-role credentials). Leave empty for long-term keys. |
| `AWS_DEFAULT_REGION` | `"eu-west-1"` | AWS region for all service calls. |
| `AWS_S3_BUCKET` | `"nightout-receipts"` | S3 bucket for receipt file uploads. Must be pre-created. |
| `AWS_LOCATION_API_KEY` | `""` | Optional dedicated API key for AWS Location Service. If empty, IAM credentials are used instead. |

### Pool Defaults

| Variable | Default | Description |
|----------|---------|-------------|
| `DEFAULT_CONTRIBUTION_CENTS` | `2000` | Fallback target contribution per person (€20). Overridden per night out. |
| `DEFAULT_LOW_BALANCE_THRESHOLD_CENTS` | `500` | Fallback low-balance threshold (€5). |

---

## Computed Properties

```python
@property
def aws_location_enabled(self) -> bool:
    """True only if at least AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are set."""
    return bool(self.aws_access_key_id and self.aws_secret_access_key)
```

Used in `maps_service.py` to decide whether to call AWS Location or return mock venues.

---

## Env File Locations

| File | Purpose |
|------|---------|
| `backend/.env` | Actual secrets — **never commit**. Created from `.env.example`. |
| `backend/.env.example` | Documented template committed to the repository. |
| `frontend/.env.local` | Frontend-only variable (`NEXT_PUBLIC_API_URL`). Not read by backend. |
| `.env.example` (root) | Shared template covering both backend and frontend. |

The backend `config.py` reads from `backend/.env` (the cwd when running `uvicorn`). If you run `uvicorn` from the repo root, set `env_file="backend/.env"` in `SettingsConfigDict` or pass variables via shell environment.

---

## Secrets Warning

Several fields have insecure defaults that **must** be changed before any production deployment:

| Field | Insecure Default | Action Required |
|-------|-----------------|----------------|
| `APP_SECRET_KEY` | `"change-me-in-production"` | Generate a random 32-byte hex string |
| `BUNQ_ACCESS_TOKEN` | `""` | Populated via OAuth flow; store securely (Vault, SSM, etc.) |
| Webhook signature | (stubbed) | Implement Bunq signature verification |

See [Security](../security.md) for the full hardening checklist.
