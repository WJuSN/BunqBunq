# Setup Guide

Step-by-step guide to running BunqBunq locally.

## Contents

- [Prerequisites](#prerequisites)
- [1. Clone & Environment Setup](#1-clone--environment-setup)
- [2. Database](#2-database)
- [3. Backend](#3-backend)
- [4. Frontend](#4-frontend)
- [5. Bunq OAuth Setup](#5-bunq-oauth-setup)
- [6. AWS Setup (Optional)](#6-aws-setup-optional)
- [7. Anthropic Setup](#7-anthropic-setup)
- [Running Without External Services](#running-without-external-services)
- [Docker Reference](#docker-reference)
- [Common Issues](#common-issues)

---

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Python | 3.11+ | [python.org](https://python.org) |
| Node.js | 18+ | [nodejs.org](https://nodejs.org) |
| Docker Desktop | latest | [docker.com](https://docker.com) |
| Git | any | — |

---

## 1. Clone & Environment Setup

```bash
git clone <repo-url>
cd BunqBunq

# Copy the env template
cp .env.example backend/.env
```

Edit `backend/.env` with your real credentials (see sections below for each service).

---

## 2. Database

```bash
# Start PostgreSQL in Docker
docker compose up -d postgres

# Verify it's running
docker compose ps
```

Expected output:
```
NAME         IMAGE               STATUS
postgres     postgres:16-alpine  Up
```

---

## 3. Backend

```bash
cd backend

# Create virtual environment
python -m venv .venv

# Activate (macOS/Linux)
source .venv/bin/activate
# Activate (Windows)
.venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create database tables
python init_db.py

# Start the server
uvicorn main:app --reload --port 8000
```

The API is now available at `http://localhost:8000`.

Interactive docs: `http://localhost:8000/docs`

---

## 4. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Create env file
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

# Start dev server
npm run dev
```

The app is now available at `http://localhost:3000`.

---

## 5. Bunq OAuth Setup

### Register a Bunq App

1. Log into [Bunq Developer Portal](https://developer.bunq.com).
2. Create a new OAuth application.
3. Set the redirect URI to: `http://localhost:8000/api/bunq/callback`
4. Note the **Client ID** and **Client Secret**.

### Configure `.env`

```bash
BUNQ_CLIENT_ID=your_client_id
BUNQ_CLIENT_SECRET=your_client_secret
BUNQ_ENVIRONMENT=SANDBOX        # Use SANDBOX for development
APP_BASE_URL=http://localhost:8000
```

### Connect

1. Open `http://localhost:3000/bunq` in your browser.
2. Click "Connect Bunq".
3. Authorise the app in the Bunq sandbox.
4. You'll be redirected back. The access token is stored in `backend/.env` automatically.

### Sandbox Topup (Testing Only)

To simulate a participant payment without going through the real Bunq webhook flow:

```bash
curl -X POST http://localhost:8000/api/bunq/sandbox-topup \
  -H "Content-Type: application/json" \
  -d '{"night_id": "<uuid>", "participant_name": "Bob", "amount_cents": 7000}'
```

---

## 6. AWS Setup (Optional)

All AWS services degrade gracefully to local fallbacks. Skip this section for basic demo use.

### IAM Permissions Required

Create an IAM user or role with these permissions:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::nightout-receipts/*"
    },
    {
      "Effect": "Allow",
      "Action": ["textract:DetectDocumentText"],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": ["geo-places:SearchText", "geo-places:GetPlace"],
      "Resource": "*"
    }
  ]
}
```

### Create S3 Bucket

```bash
aws s3 mb s3://nightout-receipts --region eu-west-1
```

### Configure `.env`

```bash
AWS_ACCESS_KEY_ID=your_key_id
AWS_SECRET_ACCESS_KEY=your_secret
AWS_SESSION_TOKEN=                  # Leave empty for long-term credentials
AWS_DEFAULT_REGION=eu-west-1
AWS_S3_BUCKET=nightout-receipts
```

---

## 7. Anthropic Setup

```bash
# Get your key from https://console.anthropic.com
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

Without this key, the `/plan` endpoint will return an error. Receipt upload still works (OCR works without Claude; Claude is only needed for the "Parse with AI" button).

---

## Running Without External Services

The app has fallbacks for every external dependency. This minimal config is enough to run the full UI:

```bash
# backend/.env (minimal)
DATABASE_URL=postgresql+pg8000://nightout:nightout@localhost:5432/nightout
APP_SECRET_KEY=dev-secret
APP_BASE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000

# Everything else can be left empty — fallbacks activate automatically
```

| Feature | Without credentials |
|---------|-------------------|
| Bunq balance check | Returns mock balance (participant always passes gate) |
| Bunq payments | Returns mock payment ID |
| AWS S3 | Files saved to `backend/uploads/` |
| AWS Textract | Uses mock OCR text |
| AWS Location | Returns 5 hardcoded Amsterdam venues |
| Anthropic | `/plan` returns error; upload+tag still works manually |

---

## Docker Reference

```yaml
# docker-compose.yml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: nightout
      POSTGRES_PASSWORD: nightout
      POSTGRES_DB: nightout
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  qdrant:               # optional; start with --profile qdrant
    image: qdrant/qdrant:latest
    ports:
      - "6333:6333"
      - "6334:6334"
    volumes:
      - qdrant_data:/qdrant/storage
```

**Start only PostgreSQL:**
```bash
docker compose up -d postgres
```

**Start with Qdrant too:**
```bash
docker compose --profile qdrant up -d
```

**Stop everything:**
```bash
docker compose down
```

**Destroy data volumes:**
```bash
docker compose down -v
```

---

## Common Issues

### `connection refused` on port 5432

PostgreSQL isn't running. Run `docker compose up -d postgres`.

### `ModuleNotFoundError: No module named 'pg8000'`

Virtual environment not activated, or `pip install -r requirements.txt` not run.

### `ANTHROPIC_API_KEY not configured`

Add the key to `backend/.env` and restart uvicorn.

### Bunq OAuth callback redirects to wrong URL

`APP_BASE_URL` in `.env` must match the redirect URI registered in Bunq's developer portal exactly.

### Frontend can't reach backend

Check that `NEXT_PUBLIC_API_URL` in `frontend/.env.local` matches the backend port and that the backend uvicorn process is running.

### `table night_outs does not exist`

Run `python init_db.py` from the `backend/` directory with the virtual environment active.
