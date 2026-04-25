# Frontend Overview

The frontend is a Next.js 16 application with React 19. It uses the App Router (file-based routing under `app/`), Tailwind CSS 4 for styling, and Radix UI for accessible headless primitives.

## Contents

- [Directory Layout](#directory-layout)
- [Routing Structure](#routing-structure)
- [Design System](#design-system)
- [State Management](#state-management)
- [Environment Configuration](#environment-configuration)
- [Key Dependencies](#key-dependencies)

---

## Directory Layout

```
frontend/
├── app/
│   ├── layout.tsx           # Root layout — wraps all pages
│   ├── page.tsx             # Root redirect → /home
│   ├── (bunq)/              # Route group: Bunq app screens (home, cards, crypto, savings, stocks)
│   ├── (bunq-detail)/       # Route group: detail screens (add-money, bank-account, pay, profile, request, settings)
│   ├── bunq/page.tsx        # Bunq connection status page
│   ├── pool/page.tsx        # Night outs list
│   ├── create/page.tsx      # Create night out form
│   ├── join/[id]/page.tsx   # Join form + balance gate
│   └── night/[id]/
│       ├── page.tsx          # Night out dashboard
│       ├── plan/page.tsx     # AI plan generation + display
│       ├── receipts/page.tsx # Receipt upload + AI parsing
│       ├── settle/page.tsx   # Settlement preview + execute
│       └── chat/page.tsx     # Activity feed
├── components/
│   ├── bottom-nav.tsx       # Mobile navigation bar
│   ├── screens/             # Full page-level screen components
│   └── ui/
│       ├── wire.tsx         # WireAvatar: letter-based circular avatar
│       ├── button.tsx
│       ├── card.tsx
│       ├── badge.tsx
│       ├── input.tsx
│       ├── label.tsx
│       ├── select.tsx
│       ├── switch.tsx
│       ├── tabs.tsx
│       └── dialog.tsx
└── lib/
    ├── api.ts               # Typed HTTP wrapper for all backend endpoints
    ├── utils.ts             # formatCurrency, formatCents, formatDate, cn()
    └── mock-data.ts         # Hardcoded fallback data for offline/dev use
```

---

## Routing Structure

Next.js App Router maps the filesystem to URLs:

| URL | File | Description |
|-----|------|-------------|
| `/` | `app/page.tsx` | Redirects to `/home` |
| `/home` | `app/(bunq)/home/page.tsx` | Bunq home screen |
| `/pool` | `app/pool/page.tsx` | Night outs list |
| `/create` | `app/create/page.tsx` | Create night out form |
| `/join/[id]` | `app/join/[id]/page.tsx` | Join form + balance gate |
| `/night/[id]` | `app/night/[id]/page.tsx` | Night out dashboard |
| `/night/[id]/plan` | `app/night/[id]/plan/page.tsx` | AI plan page |
| `/night/[id]/receipts` | `app/night/[id]/receipts/page.tsx` | Receipts page |
| `/night/[id]/settle` | `app/night/[id]/settle/page.tsx` | Settlement page |
| `/night/[id]/chat` | `app/night/[id]/chat/page.tsx` | Chat/activity feed |
| `/bunq` | `app/bunq/page.tsx` | Bunq connection status |

**Route Groups** (`(bunq)`, `(bunq-detail)`) are Next.js organizational folders — they don't appear in the URL. They share a layout without affecting the path.

**Dynamic Segments** (`[id]`) capture the night out UUID from the URL.

---

## Design System

The app follows a dark, mobile-first design language.

### Colour Palette

| Token | Hex | Usage |
|-------|-----|-------|
| Background | `#000000` | Page background |
| Surface | `#1C1C1E` | Cards, modals, inputs |
| Border | `#2C2C2E` | Dividers, outlines |
| Primary Green | `#2CC263` | CTAs, positive balances, success states |
| Blue Accent | `#4A8FF5` | Info, secondary actions |
| Warning Orange | `#FF9F0A` | Low-balance alerts |
| Error Red | `#FF3B30` | Error states, withdrawals |
| Text Primary | `#FFFFFF` | Headlines, main content |
| Text Secondary | `#8E8E93` | Captions, metadata |

### Typography

No custom fonts — system font stack via Tailwind defaults. Font sizes use Tailwind utility classes (`text-xs` through `text-2xl`).

### Layout

- **Max width:** `max-w-sm` (384 px) centred with `mx-auto` — simulates a phone screen on desktop.
- **Bottom navigation:** Fixed 64 px bar at viewport bottom. Pages add `pb-20` padding to avoid content overlap.
- **Touch targets:** All interactive elements are min 44–48 px tall.

---

## State Management

No global state library. Each page manages its own state with React hooks:

- `useState` for form values, loading flags, fetched data.
- `useEffect` on mount to fetch initial data from the API.
- `useRouter` (Next.js) for programmatic navigation.
- `useParams` to read `[id]` from the URL.

Example pattern used on every data page:
```typescript
const [night, setNight] = useState<NightOut | null>(null);
const [loading, setLoading] = useState(true);
const params = useParams();

useEffect(() => {
  api.nightOuts.get(params.id as string)
    .then(setNight)
    .finally(() => setLoading(false));
}, [params.id]);
```

---

## Environment Configuration

**File:** `frontend/.env.local`

```bash
NEXT_PUBLIC_API_URL=http://localhost:8000
```

`NEXT_PUBLIC_` prefix exposes the variable to the browser bundle. Without it, the API client defaults to `http://localhost:8000`.

In `lib/api.ts`:
```typescript
const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
```

---

## Key Dependencies

| Package | Purpose |
|---------|---------|
| `next` 16.2.4 | App Router, server components, image optimisation |
| `react` 19.2.4 | UI component model |
| `tailwindcss` 4 | Utility-first styling |
| `@radix-ui/react-*` | Headless accessible primitives (dialog, select, tabs, switch, label) |
| `lucide-react` | SVG icon set |
| `clsx` | Conditional class names |
| `tailwind-merge` | Merges Tailwind classes without conflicts |

Dev dependencies:
| Package | Purpose |
|---------|---------|
| `typescript` | Static typing |
| `@types/react` | React type definitions |
| `eslint` + `eslint-config-next` | Linting |
