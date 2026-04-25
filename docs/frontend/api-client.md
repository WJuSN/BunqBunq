# Frontend — API Client

**File:** `frontend/lib/api.ts`

A single typed module that wraps every backend REST endpoint. No raw `fetch` calls exist outside this file.

## Contents

- [Base Request Function](#base-request-function)
- [TypeScript Types](#typescript-types)
- [API Namespaces](#api-namespaces)
- [Error Handling](#error-handling)
- [Utility Functions](#utility-functions-libutils)

---

## Base Request Function

```typescript
const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function req<T>(
  path: string,
  options?: RequestInit,
  isFormData = false
): Promise<T> {
  const headers: HeadersInit = isFormData
    ? {}
    : { "Content-Type": "application/json" };
  
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { ...headers, ...options?.headers },
  });
  
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    const err = new Error(body.detail ?? "Request failed") as any;
    err.status = res.status;
    err.balance_cents = body.balance_cents;
    err.required_cents = body.required_cents;
    throw err;
  }
  
  return res.json();
}
```

All API functions call `req<T>` and benefit from:
- Automatic JSON serialisation for non-form requests.
- Typed error objects (status, balance_cents, required_cents for 402 errors).
- A single place to add auth headers if needed later.

---

## TypeScript Types

These interfaces mirror the Pydantic schemas in `backend/schemas.py`.

```typescript
export interface NightOut {
  id: string;
  title: string;
  organiser_id: string;
  organiser_name: string;
  status: NightOutStatus;
  target_contribution_cents: number;
  low_balance_threshold_cents: number;
  min_join_balance_cents: number;
  confirmation_quorum: number;
  date_window_start: string | null;
  date_window_end:   string | null;
  pool_balance_cents: number;
  bunq_pool_account_id: string | null;
  plan_json: Plan | null;
  plan_version: number;
  created_at: string;
  updated_at: string;
  participants:   Participant[];
  ledger_entries: LedgerEntry[];
  receipts:       Receipt[];
}

export type NightOutStatus =
  | "DRAFT" | "COLLECTING" | "PLANNING"
  | "AWAITING_CONFIRM" | "CONFIRMED" | "LIVE"
  | "SETTLING" | "DONE";

export interface Participant {
  id: string;
  night_out_id: string;
  user_id: string;
  name: string;
  email: string | null;
  status: ParticipantStatus;
  bunq_me_url: string | null;
  bunq_monetary_account_id: string | null;
  bunq_balance_cents: number | null;
  contributed_cents: number;
  buffer_pct: number;
  pending_buffer_cents: number;
  preferences: Record<string, unknown> | null;
  created_at: string;
}

export type ParticipantStatus =
  | "INVITED" | "BALANCE_BLOCKED" | "JOINED"
  | "CONFIRMED" | "WITHDRAWN";

export interface LedgerEntry {
  id: string;
  night_out_id: string;
  participant_id: string | null;
  entry_type: LedgerEntryType;
  amount_cents: number;
  description: string;
  bunq_payment_id: string | null;
  idempotency_key: string | null;
  created_at: string;
}

export type LedgerEntryType =
  | "POOL_INFLOW" | "POOL_SPEND" | "POOL_TOPUP" | "POOL_REFUND"
  | "BUFFER_HOLD" | "BUFFER_RELEASE" | "BUFFER_ABSORB";

export interface Receipt {
  id: string;
  night_out_id: string;
  uploaded_by: string;
  filename: string;
  file_path: string;
  total_cents: number;
  ocr_text: string | null;
  line_items: Array<{ description: string; amount_cents: number }> | null;
  tagged_participants: string[] | null;
  created_at: string;
}

export interface Settlement {
  pool_balance_cents: number;
  total_spent_cents: number;
  surplus_cents: number;
  per_person_refund_cents: number;
  participants: Array<{
    id: string;
    name: string;
    contributed_cents: number;
    own_share_cents: number;
    pending_buffer_cents: number;
    refund_cents: number;
    net_cents: number;
  }>;
  line_items: Array<{ description: string; amount_cents: number }>;
}

export interface Plan {
  title: string;
  city: string;
  date: string | null;
  estimated_total_per_person_cents: number;
  events: PlanEvent[];
  booking_links: string[];
  highlights: string[];
}

export interface PlanEvent {
  time: string;
  venue_name: string;
  venue_type: string;
  address: string;
  maps_url: string;
  estimated_spend_pp_cents: number;
  notes: string;
}
```

---

## API Namespaces

```typescript
export const api = {
  bunq: { ... },
  nightOuts: { ... },
  participants: { ... },
  receipts: { ... },
};
```

### `api.bunq`

| Method | Signature | HTTP |
|--------|-----------|------|
| `status()` | `→ BunqStatus` | `GET /api/bunq/status` |
| `accounts()` | `→ BunqAccount` | `GET /api/bunq/accounts` |
| `sandboxTopup(body)` | `→ { pool_balance_cents }` | `POST /api/bunq/sandbox-topup` |

### `api.nightOuts`

| Method | Signature | HTTP |
|--------|-----------|------|
| `list()` | `→ NightOut[]` | `GET /api/night-outs` |
| `get(id)` | `→ NightOut` | `GET /api/night-outs/{id}` |
| `create(body)` | `→ NightOut` | `POST /api/night-outs` |
| `patch(id, body)` | `→ NightOut` | `PATCH /api/night-outs/{id}` |
| `ledger(id)` | `→ LedgerEntry[]` | `GET /api/night-outs/{id}/ledger` |
| `spend(id, body)` | `→ NightOut` | `POST /api/night-outs/{id}/spend` |
| `settlement(id)` | `→ Settlement` | `GET /api/night-outs/{id}/settlement` |
| `topupNeeded(id)` | `→ { needed, balance_cents, threshold_cents }` | `GET /api/night-outs/{id}/topup-needed` |
| `executeSettlement(id)` | `→ { results }` | `POST /api/night-outs/{id}/settlement/execute` |
| `generatePlan(id, body)` | `→ { plan, version }` | `POST /api/night-outs/{id}/plan` |
| `getPlan(id)` | `→ { plan, version }` | `GET /api/night-outs/{id}/plan` |

### `api.participants`

| Method | Signature | HTTP |
|--------|-----------|------|
| `list(nightId)` | `→ Participant[]` | `GET /api/night-outs/{id}/participants` |
| `join(nightId, body)` | `→ JoinResult` | `POST /api/night-outs/{id}/join` |
| `patch(nightId, participantId, body)` | `→ Participant` | `PATCH /api/night-outs/{id}/participants/{pid}` |
| `recheckBalance(nightId, participantId)` | `→ BalanceCheck` | `POST /api/night-outs/{id}/participants/{pid}/confirm-balance` |

### `api.receipts`

| Method | Signature | HTTP |
|--------|-----------|------|
| `list(nightId)` | `→ Receipt[]` | `GET /api/night-outs/{id}/receipts` |
| `upload(nightId, formData)` | `→ Receipt` | `POST /api/night-outs/{id}/receipts` (multipart) |
| `tag(nightId, receiptId, body)` | `→ Receipt` | `PATCH /api/night-outs/{id}/receipts/{rid}` |
| `parseAI(nightId, receiptId)` | `→ ParseResult` | `POST /api/night-outs/{id}/receipts/{rid}/parse` |

---

## Error Handling

All API calls throw a typed error on non-2xx responses:

```typescript
// Catch pattern used on join page
try {
  await api.participants.join(nightId, body);
} catch (err: any) {
  if (err.status === 402) {
    // err.balance_cents  — participant's actual balance
    // err.required_cents — minimum required to join
  }
}
```

All other errors should be caught and displayed to the user. The error's `.message` property contains the backend `detail` string.

---

## Utility Functions (`lib/utils.ts`)

```typescript
// Format euros from cents with locale formatting
export function formatCents(cents: number): string {
  return formatCurrency(cents / 100);
}

// Full Intl.NumberFormat formatting
export function formatCurrency(
  amount: number,
  currency = "EUR",
  locale = "nl-NL"
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(amount);
}

// Format ISO datetime to readable local string
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("nl-NL", {
    day: "numeric", month: "short", year: "numeric",
  });
}

// Merge Tailwind classes without conflicts
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```
