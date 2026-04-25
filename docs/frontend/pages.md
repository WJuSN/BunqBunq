# Frontend — Pages & Flows

Detailed breakdown of every page: what it renders, what API calls it makes, and how it handles user interactions.

## Contents

- [Pool Page — Night Outs List](#pool-page--night-outs-list)
- [Create Page — New Night Out](#create-page--new-night-out)
- [Join Page — RSVP + Balance Gate](#join-page--rsvp--balance-gate)
- [Night Dashboard — Hub Page](#night-dashboard--hub-page)
- [Plan Page — AI Itinerary](#plan-page--ai-itinerary)
- [Receipts Page — Upload & Parse](#receipts-page--upload--parse)
- [Settle Page — Settlement & Refunds](#settle-page--settlement--refunds)
- [Chat Page — Activity Feed](#chat-page--activity-feed)
- [Shared Components](#shared-components)

---

## Pool Page — Night Outs List

**File:** `app/pool/page.tsx`

**URL:** `/pool`

### Purpose

Home screen for the Night Out feature. Lists all events the user can see or manage.

### Data

```typescript
// On mount
const nights = await api.nightOuts.list();  // GET /api/night-outs
```

### Render

```
┌─────────────────────────────────┐
│  🌙 Night Out Pool              │
│  [Plan a Night Out →]           │
├─────────────────────────────────┤
│  Active                         │
│  ┌─────────────────────────┐    │
│  │ Alice's birthday night  │    │
│  │ Alice · 3 friends       │    │
│  │ [AV] [BV] [CV] +1       │    │
│  │ Pool: €42 · €70/person  │    │
│  └─────────────────────────┘    │
│                                 │
│  Past                           │
│  ┌─────────────────────────┐    │
│  │ New Year Eve Crawl      │    │
│  │ Bob · DONE              │    │
│  └─────────────────────────┘    │
└─────────────────────────────────┘
```

### NightCard Component

Displays for each night out:
- Title, organiser name
- Participant avatars (first 4 shown as `WireAvatar`, overflow as `+N` badge)
- Pool balance in euros
- Target contribution per person
- Status badge (`COLLECTING`, `LIVE`, `DONE`, etc.)

Clicking navigates to `/night/[id]`.

---

## Create Page — New Night Out

**File:** `app/create/page.tsx`

**URL:** `/create`

### Purpose

Form for the organiser to configure a new night out.

### Form Fields

| Field | Type | Default | Notes |
|-------|------|---------|-------|
| `title` | text | — | Required. Event display name. |
| `organiser_name` | text | — | Required. Shown on pool + invite pages. |
| `target_contribution_cents` | number | 7000 | In euros (converted ×100 on submit). |
| `low_balance_threshold_cents` | number | 5000 | Alert threshold. |
| `min_join_balance_cents` | number | 5000 | Balance gate. |
| `confirmation_quorum` | radio | 0.67 | Options: All (1.0), 2/3 (0.67), 3/4 (0.75). |

### Submit Flow

```typescript
const body = {
  title,
  organiser_name,
  organiser_id: crypto.randomUUID(),        // anonymous, client-generated
  target_contribution_cents: euros * 100,
  low_balance_threshold_cents: ...,
  min_join_balance_cents: ...,
  confirmation_quorum,
};

const night = await api.nightOuts.create(body);  // POST /api/night-outs
router.push(`/night/${night.id}`);               // Navigate to dashboard
```

---

## Join Page — RSVP + Balance Gate

**File:** `app/join/[id]/page.tsx`

**URL:** `/join/[id]`

### Purpose

Invitation page for participants. Collects preferences and checks the participant's Bunq balance before allowing them to join.

### Form Fields

| Field | Type | Notes |
|-------|------|-------|
| `name` | text | Required. Display name used throughout the app. |
| `email` | email | Optional. |
| `rsvp` | radio | `yes` / `maybe` / `no` |
| `selectedVibes` | multi-select | `dinner`, `cocktails`, `bar`, `dancing`, `club`, `chill`, `live music`, `late` |
| `location` | text | Starting neighbourhood (e.g. "De Pijp") |
| `dietary` | text | Dietary restrictions / notes |
| `bunq_monetary_account_id` | text | Optional IBAN or account ID |

### Submit Flow

```typescript
try {
  const result = await api.participants.join(nightId, {
    user_id: crypto.randomUUID(),
    name,
    email,
    bunq_monetary_account_id,
    preferences: { location, dietary, vibes: selectedVibes },
  });
  // Show success state
  setBunqMeUrl(result.bunq_me_url);
  setRefundIban(result.refund_iban);
} catch (err) {
  if (err.status === 402) {
    // Balance gate: show balance vs required
    setBalanceTooLow(true);
    setActualBalance(err.balance_cents);
    setRequiredBalance(err.required_cents);
  }
}
```

### Balance Gate State

When a 402 is returned:

```
┌─────────────────────────────────┐
│  ⚠️  Balance too low            │
│  Your balance:   €15.00         │
│  Required:       €50.00         │
│                                 │
│  Top up your Bunq wallet, then  │
│  tap "Retry".                   │
│  [Retry]                        │
└─────────────────────────────────┘
```

### Success State

```
┌─────────────────────────────────┐
│  ✅ You're in!                  │
│                                 │
│  Pay your share:                │
│  [Pay via Bunq.me →]            │
│                                 │
│  Refunds will go to:            │
│  NL39BUNQ0123456789             │
│                                 │
│  [View night out →]             │
└─────────────────────────────────┘
```

---

## Night Dashboard — Hub Page

**File:** `app/night/[id]/page.tsx`

**URL:** `/night/[id]`

### Purpose

Central management hub for the organiser. Shows pool status, participant roll call, and navigation to sub-pages.

### Data

```typescript
const night = await api.nightOuts.get(id);           // GET /api/night-outs/{id}
const { needed } = await api.nightOuts.topupNeeded(id); // GET /api/night-outs/{id}/topup-needed
```

Polling: none. Data refreshes on explicit user actions.

### Layout Sections

**Pool Balance Hero**
```
┌─────────────────────────────────┐
│        Pool Balance             │
│          €42.00                 │  ← green if OK, orange if topup needed
│    ⚠️ Top-up needed!            │  ← only shown if needed
└─────────────────────────────────┘
```

**Quick Navigation Grid**
```
┌───────┬───────┐
│  🗺   │  🧾   │
│  Plan │Receipts│
├───────┼───────┤
│  💸   │  💬   │
│ Settle│  Chat │
└───────┴───────┘
```

**Participant Roll Call**

One `ParticipantRow` per person:
```
[AV] Alice     ● CONFIRMED   ✓  ✕
[BV] Bob       ● JOINED      ✓  ✕
[CV] Carol     ● BALANCE_BLOCKED
```

Organiser can tap ✓ to confirm or ✕ to withdraw a participant:
```typescript
await api.participants.patch(nightId, participantId, { status: "confirmed" });
await api.participants.patch(nightId, participantId, { status: "withdrawn" });
```

**Invite Link**

Shareable URL: `{window.origin}/join/{night.id}` with a copy-to-clipboard button.

**Record Spend Form**

```
Amount: [€ ____]  Description: [__________]  [Add]
```

On submit:
```typescript
await api.nightOuts.spend(nightId, {
  amount_cents: parseFloat(amount) * 100,
  description,
});
```

**Pool Summary**

Static display of `pool_balance_cents`, `target_contribution_cents * participants.length`, `low_balance_threshold_cents`.

---

## Plan Page — AI Itinerary

**File:** `app/night/[id]/plan/page.tsx`

**URL:** `/night/[id]/plan`

### Purpose

Generates and displays an AI-curated evening itinerary using Claude and real venue data.

### Data

```typescript
// On mount — load existing plan if any
const { plan, version } = await api.nightOuts.getPlan(id);  // GET /api/night-outs/{id}/plan
```

### Generate Flow

```typescript
setGenerating(true);
const { plan, version } = await api.nightOuts.generatePlan(id, {
  city,
  extra_notes,
  budget_per_person_cents: night.target_contribution_cents,
  date: null,
});
setPlan(plan);
setVersion(version);
setGenerating(false);
```

### Render (when plan exists)

```
┌─────────────────────────────────┐
│  🤖 "Here's your night out..."  │  ← agent bubble
│                                 │
│  ○───○───○                      │  ← SVG venue route sketch
│                                 │
│  Alice's Birthday Crawl         │  ← plan title
│  Amsterdam · ~€65/person        │
│  ✨ Great food  🚶 Walk  🎵 Music│  ← highlights
│                                 │
│  19:00  Brasserie Amsterdam     │
│         Restaurant · Leidseplein│
│         ~€35/pp · [Maps ↗]     │
│                                 │
│  21:30  The Golden Lion Pub     │
│         Bar · Jordaan           │
│         ~€25/pp · [Maps ↗]     │
│                                 │
│  23:00  Jazz Café Alto          │
│         Music · Leidseplein     │
│         ~€15/pp · [Maps ↗]     │
│                                 │
│  City: [Amsterdam____]          │
│  Notes: [avoid clubs_]          │
│  [✨ Generate with AI]          │
└─────────────────────────────────┘
```

**SVG Route Sketch:** Three circles connected by a line, labelled with venue type icons. Pure decorative SVG, not a real map.

---

## Receipts Page — Upload & Parse

**File:** `app/night/[id]/receipts/page.tsx`

**URL:** `/night/[id]/receipts`

### Purpose

Upload expense receipts from the night out and use Claude to parse line items and propose splits.

### Upload Flow

```typescript
const formData = new FormData();
formData.append("file", selectedFile);
formData.append("uploaded_by", uploaderName);
formData.append("total_cents", String(Math.round(totalEuros * 100)));

const receipt = await api.receipts.upload(nightId, formData);
setReceipts(prev => [...prev, receipt]);
```

### AI Parse Flow

```typescript
const result = await api.receipts.parseAI(nightId, receipt.id);
// Merges line_items back into local state
setReceipts(prev => prev.map(r => r.id === receipt.id
  ? { ...r, line_items: result.line_items }
  : r
));
```

### Receipt Card

```
┌─────────────────────────────────┐
│  📄 bar_receipt.jpg             │
│  Uploaded by Alice · €28.00     │
│                                 │
│  Line items:                    │
│  · 2x Draft beer     €16.00     │
│  · 1x Cocktail       €12.00     │
│                                 │
│  [Parse with AI]                │
└─────────────────────────────────┘
```

The "Parse with AI" button appears only if `line_items` is null (not yet parsed). After parsing, the button disappears and line items are shown.

---

## Settle Page — Settlement & Refunds

**File:** `app/night/[id]/settle/page.tsx`

**URL:** `/night/[id]/settle`

### Purpose

Final financial settlement: compute refunds, display breakdown per person, execute Bunq payments.

### Data

```typescript
const settlement = await api.nightOuts.settlement(nightId);  // GET /api/night-outs/{id}/settlement
```

### Layout

**Pool Leftover Hero**

```
┌─────────────────────────────────┐
│    Pool Leftover                │
│         €30.00                  │  ← pool_balance_cents after spends
│  Spent: €18.00  Surplus: €12.00 │
│  Refund/person: €4.00           │
└─────────────────────────────────┘
```

**Per-Person Refunds**

```
Alice  Paid €70  Share €60  Buffer €7.00  Net refund: +€10.00
Bob    Paid €70  Share €60  Buffer €7.00  Net refund: +€10.00
Carol  Paid €70  Share €60  Buffer €7.00  Net refund: +€10.00
```

**Spend Log**

```
Bar tab at Golden Lion   −€60
Food at Brasserie        −€120
                    Total −€180
```

**Outcome + Execute**

If surplus > 0 and not yet executed:
```
🎉 €4.00 per person!
Ready to send refunds via Bunq Payment
[Refund all via Bunq Payment]
```

After execute:
```
✅ Payments sent!
Alice  ✓ €10.00
Bob    ✓ €10.00
Carol  ✓ €10.00
```

### Execute Flow

```typescript
const results = await api.nightOuts.executeSettlement(nightId);
setExecuted(true);
setResults(results.results);
```

---

## Chat Page — Activity Feed

**File:** `app/night/[id]/chat/page.tsx`

**URL:** `/night/[id]/chat`

### Purpose

Chronological activity log of money events, AI messages, and user chat. Chat messages are frontend-only (not persisted to backend in MVP).

### Tabs

**Chat tab:** Shows all thread items (AI agent messages + user messages). Text input to add new messages.

**Money tab:** Filters to money events only (contributions, withdrawals, refunds).

### Thread Building

`buildThread(night: NightOut): ThreadItem[]` is a pure function that constructs the timeline from the NightOut state:

```typescript
const thread: ThreadItem[] = [];

// If plan exists: AI generated message
if (night.plan_json) {
  thread.push({
    type: "agent",
    body: `Plan locked: ${venues.join(", ")}. ${confirmed}/${total} confirmed.`,
    ts: ...,
  });
}

// Per participant
for (const p of night.participants) {
  if (p.contributed_cents > 0) {
    thread.push({
      type: "money",
      name: p.name,
      action: "joined pool",
      amount_cents: p.contributed_cents,
    });
  }
  if (p.status === "WITHDRAWN") {
    thread.push({
      type: "money",
      name: p.name,
      action: "withdrew · refunded",
      amount_cents: -p.contributed_cents,
    });
  }
}

// Final pool summary from AI
thread.push({
  type: "agent",
  body: `Pool: €${pool} / €${target_total} target.`,
});
```

### Render

```
🤖  Plan locked. Brasserie → Golden Lion → Jazz Café. 3/3 confirmed.
                                                              12:34

💸  Alice  ·  joined pool  ·  +€70.00
💸  Bob    ·  joined pool  ·  +€70.00
💸  Carol  ·  joined pool  ·  +€70.00

🤖  Pool: €210 / €210 target.

──── You ────
Let's do karaoke after!
                                                              22:05

[Type a message…]  [Send]
```

---

## Shared Components

### WireAvatar (`components/ui/wire.tsx`)

Circular avatar showing the first letter of a name.

```typescript
interface WireAvatarProps {
  letter: string;   // displayed character
  size?: number;    // diameter in px (default 32)
  color?: string;   // hex background (default from palette)
  index?: number;   // picks palette colour if color omitted
}
```

Colour palette (cycled by index):
`#2CC263`, `#4A8FF5`, `#FF9F0A`, `#FF3B30`, `#BF5AF2`, `#32D74B`, `#64D2FF`

### Bottom Navigation (`components/bottom-nav.tsx`)

Fixed bottom bar with tabs for the main app sections. Highlights the active route using `usePathname()`.

### UI Primitives (`components/ui/`)

All primitives are thin wrappers around Radix UI, styled with Tailwind and the `cn()` utility:

| Component | Radix Primitive | Notes |
|-----------|----------------|-------|
| `button.tsx` | — | `variant` prop: `default`, `ghost`, `outline`, `destructive` |
| `card.tsx` | — | `Card`, `CardHeader`, `CardContent`, `CardFooter` |
| `badge.tsx` | — | Status colour variants |
| `input.tsx` | — | Dark-themed text input |
| `label.tsx` | `@radix-ui/react-label` | Accessible label |
| `select.tsx` | `@radix-ui/react-select` | Dropdown menu |
| `switch.tsx` | `@radix-ui/react-switch` | Toggle |
| `tabs.tsx` | `@radix-ui/react-tabs` | Tab panel |
| `dialog.tsx` | `@radix-ui/react-dialog` | Modal |
