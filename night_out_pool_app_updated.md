---
name: Night Out Pool App
overview: "A greenfield hackathon project: a Next.js + FastAPI mobile web app that uses Bunq for pooled payments and payouts, Anthropic for multi-agent orchestration (planning, reservations, receipts, settlements), Google Maps MCP for venue discovery, optional Qdrant for memory/RAG, and AWS for async jobs, storage, and messaging. Anomaly buffers are not pooled—they are tracked as pending amounts on each participant's own account; joining is blocked if Bunq-reported balance is too low."
todos:
  - id: scaffold-monorepo
    content: Scaffold frontend (Next.js + shadcn) and backend (FastAPI) with shared types and Docker Compose for Postgres + optional Qdrant
    status: pending
  - id: bunq-integration
    content: "Implement Bunq sandbox: bunq.me links, webhooks, pool monetary account reconciliation, organiser payments, refund payouts; read participant monetary account balance for join eligibility"
    status: pending
  - id: agent-orchestrator
    content: "Build FastAPI orchestrator: Anthropic tool-use, Maps MCP/internal tools, structured plan JSON, receipt/settlement pipeline"
    status: pending
  - id: core-ui-flows
    content: "Implement mobile UI flows: create night, invite, preferences, plan confirm, pulse/withdraw, receipts, settlement summary, top-up prompts"
    status: pending
  - id: aws-async
    content: "Wire AWS: S3 presigned uploads, SQS workers for webhooks and long agent runs, secrets config"
    status: pending
  - id: ledger-tests
    content: Implement pool ledger + per-user pending-buffer (non-pooled) math with unit tests and idempotent webhook handling
    status: pending
isProject: false
---

# Night Out Pool — Project Plan (Bunq + Anthropic + AWS + Maps)

## 1. Goal of the project

Build a **mobile-first web application** that lets a group of friends **pool money equally** for a shared night out via **bunq.me** links, **collect preferences** (locations, activities, availability), and use **AI agents** to propose an **optimized itinerary**. Users **confirm** the plan; the system **handles reservations** where APIs allow, sends **last-minute attendance checks**, supports **withdrawals with partial refunds** from the pool, tracks **spend from the pool** when the organiser pays, and lets attendees **photo-tag receipts** for fair **consumption-based settlement** and **end-of-night refunds** of leftovers. Include **equal top-ups** when the pool balance drops below a configurable threshold before all events run, and **per-user anomaly buffers** (personalised % derived from **prior spending patterns**) that are **not added to the pool**: each user’s buffer is modeled as a **pending amount on their own Bunq monetary account** (funds stay with the participant; the app tracks obligation and settlement against that pending slice rather than moving it into the organiser pool). **Before a user may join** a night out, the backend **checks their Bunq account balance** against a minimum rule; if balance is **too low**, **joining the pool is blocked** until they top up or link a sufficient account.

Success criteria for a hackathon MVP: **one organiser flow** (create night out, set rules/X thresholds and **minimum join balance**), **invite friends** (bunq.me + preference form) with **server-side balance gate**, **AI-generated plan** with Maps-backed venues, **confirm/withdraw** with **notifications**, **simple ledger** (pool vs **non-pooled pending buffer**) + **Bunq-backed payouts** (sandbox-first), **receipt capture** with **line-item tagging**, and **settlement summary** with refund instructions or automated transfers where the API and compliance model allow.

---

## 2. Architecture and workflow

### High-level architecture (points)

- **Client ([Next.js](https://nextjs.org/) + [shadcn/ui](https://ui.shadcn.com/))**: PWA-oriented mobile UI; organiser dashboard; friend onboarding (bunq.me link, preferences); **blocked-join UX** when Bunq balance is insufficient; show **per-user pending buffer** (not part of pooled total); plan review/confirm; attendance pulse; withdrawal; receipt upload + user tagging; top-up prompts; read-only views of pool balance and ledger.
- **API ([FastAPI](https://fastapi.tiangolo.com/))**: Auth sessions (or JWT), night-out CRUD, participant state machine, webhook ingestion from Bunq, job enqueueing, agent orchestration endpoints (or internal workers), file upload presign to object storage.
- **Payments ([Bunq Public API](https://doc.bunq.com/))**:
  - **Pooling**: [bunq.me](https://doc.bunq.com/api-reference/bunqme) tabs/links per participant (or one shared tab with metadata if the product model fits) so each friend pays **their share** into the organiser’s designated **monetary account** (the “pool account”). Store `payment_id` / references from callbacks for reconciliation.
  - **Join eligibility (balance gate)**: Before accepting a participant into the night out (or before issuing their bunq.me / enabling “joined” state), the backend reads the user’s **Bunq monetary account balance** (via Monetary Account endpoints / user context per Bunq docs). If **available balance** is below the configured minimum (e.g. organiser-set floor, or `target_contribution + pending_buffer + small safety margin`), **reject join** with a clear message; do not count them toward quorum until eligibility passes.
  - **Anomaly buffer (not pooled)**: Personalised **Y%** is computed per user but **does not move into the pool account**. Treat it as **pending on the participant’s own account**: persist `pending_buffer_amount` in Postgres, surface it in UI as “held for this night out,” and use it only in **settlement math** (e.g. absorbing overspend or fee surprises) without double-counting it as pooled cash. Only the **explicit bunq.me (or Request) inflow to the organiser** increases **pool balance**; buffer remains a **ledger obligation tied to the user’s account**, not a transfer to the organiser unless a product rule later moves funds (MVP: no transfer for buffer—track + settle notionally).
  - **Spending**: Organiser executes **outgoing payments** from the pool account using [Payment](https://doc.bunq.com/payment) APIs (note PSP/draft-payment constraints from Bunq docs for certain integration types).
  - **Refunds / settlements**: Model as **outgoing payments** from pool to individuals, or internal ledger + batch payouts; align with Bunq limits and user confirmation where required.
  - **Optional FX**: If cross-currency, evaluate [Transferwise endpoints](https://doc.bunq.com/transferwise) within Bunq for quotes/transfers where applicable.
  - **Request flows**: Use [Request](https://doc.bunq.com/request) for structured “ask for money” flows if you need in-app payment requests alongside bunq.me.
- **AI ([Anthropic API](https://docs.anthropic.com/))**: **Planner agent** (preferences + budget + time windows + Maps candidates → ranked itinerary), **reservations agent** (tool calls to booking APIs or deep links + human-in-the-loop where no API), **receipt/settlement agent** (parse receipt text from OCR output, map line items to participants, propose splits), **risk/buffer agent** (personalised anomaly % from historical spend features). Use **structured outputs** and **tool use** to call your backend tools (not raw Bunq from the browser).
- **Maps ([Google Maps MCP](https://developers.google.com/maps))**: Place search, details, opening hours, travel times between venues; feed normalized place objects to the planner agent.
- **Memory / search ([Qdrant](https://qdrant.tech/)) **(optional but useful): Embed past nights, venue choices, and spend patterns for **personalised buffer %** and better plan suggestions; retrieve top-k context per user.
- **AWS (typical split)**:
  - **S3** for receipt images; **SQS** (or EventBridge) for async agent jobs and webhook processing.
  - **Secrets Manager** or **SSM** for Bunq API keys, Anthropic keys, Maps keys.
  - **SES** or **SNS** (+ push via web push or email/SMS provider) for notifications; alternatively keep notifications in-app + email only for MVP.
  - **ECS Fargate** or **Lambda** for workers that run long agent chains and reservation steps.
  - **RDS** (Postgres) or **DynamoDB** for canonical transactional data (night outs, participants, ledger entries, plan versions); Qdrant complements this, not replaces financial source of truth.

### Core domain state machine (concise)

1. **Draft** → organiser sets date window, per-person target contribution, threshold **X** for low-balance top-up, default buffer policy, and **minimum balance to join** (or derived rule).
2. **Collecting** → **balance check passes** then user may join / receive bunq.me; preferences captured; **pool** only reflects money **received into organiser account**; each user’s **Y% anomaly buffer** is recorded as **pending on their own account** (not added to pool balance).
3. **Planning** → agent builds itinerary; Maps validates feasibility.
4. **Awaiting confirmation** → each user confirms or objects; quorum rules (configurable).
5. **Confirmed** → reservations sub-flow (partial automation).
6. **Pre-venue pulse** → push/in-app “still in?”; **withdraw** path triggers **refund calculation** + payout + notify others.
7. **Live** → organiser pays vendors from pool; each payment **broadcast** to group; receipt **OCR** (e.g. AWS Textract or lightweight vision model) + **tagging UI** + agent reconciliation.
8. **Settling** → compute consumption + equal fees; **release or apply** per-user **pending buffer** on their account (ledger-only in MVP); **refund surplus** from **pool** per person; handle **top-up** if **pool** balance \< **X** and events remain.

### Workflow diagram

```mermaid
flowchart TB
  subgraph client [Nextjs_PWA]
    UI[Mobile_UI_shadcn]
  end
  subgraph api [FastAPI]
    REST[REST_Webhooks]
    ORCH[Agent_Orchestrator]
    LED[Ledger_Service]
  end
  subgraph agents [Anthropic_Agents]
    PL[Planner_Agent]
    RS[Reservations_Agent]
    RC[Receipt_Settlement_Agent]
    BF[Buffer_Personalisation]
  end
  subgraph data [Data_Stores]
    PG[(Postgres)]
    QD[(Qdrant_Optional)]
    S3[(S3_Receipts)]
  end
  subgraph external [External]
    Bunq[Bunq_API_bunqme_Payment_Request]
    Maps[Google_Maps_MCP]
    Anth[Anthropic_API]
    AWSQ[SQS_EventBridge]
  end
  UI --> REST
  REST --> BG
  BG --> Bunq
  REST --> LED
  REST --> ORCH
  ORCH --> AWSQ
  AWSQ --> ORCH
  ORCH --> PL
  ORCH --> RS
  ORCH --> RC
  ORCH --> BF
  PL --> Maps
  PL --> PG
  RS --> PG
  RC --> S3
  RC --> PG
  BF --> QD
  BF --> PG
  REST --> Bunq
  ORCH --> Anth
  Bunq --> REST
```

---

## 3. Prompt for AI agents (copy-paste for development)

Use this as a **master system / project prompt** when asking coding agents (Cursor, Claude Code, etc.) to implement the app:

---

**You are building a hackathon MVP: a mobile-first “Night Out Pool” web app.**

**Stack**

- Frontend: **Next.js** (App Router), **TypeScript**, **Tailwind**, **shadcn/ui**, PWA-friendly layout, no native app required.
- Backend: **FastAPI**, **Postgres** for source of truth, optional **Qdrant** for embeddings of user history and venues.
- AI: **Anthropic Messages API** with **tool use**; implement multiple logical agents (planner, reservations helper, receipt/settlement, buffer personalisation) as **prompted roles** behind one orchestrator service.
- Maps: integrate **Google Maps** via an **MCP server** or server-side Places/Directions APIs exposed as **internal tools** the orchestrator can call—never expose provider keys to the browser.
- Payments: **Bunq Public API** — use **bunq.me** for per-friend pool contributions, **Payment** for organiser spending from the pool account, **Request** where appropriate, **Transferwise** objects only if you implement FX. **Read monetary account balance** to **block joining** when insufficient. **Anomaly buffer** is **not** pooled—track as **pending on the user’s account** in the app ledger. All Bunq calls run **server-side** with installation/session per Bunq docs; verify webhooks with Bunq signing rules.
- Cloud: **AWS** for S3 receipt storage, async queue for agent jobs and Bunq webhook processing, secrets management, and optional SES notifications.

**Product flows to implement**

1. Organiser creates a night out: target per person, schedule window, low-balance threshold **X**, confirmation quorum.
2. Each friend gets a **bunq.me** link + form: availability, location prefs, activity prefs.
3. Planner agent proposes best itinerary using Maps data; users confirm plan.
4. Reservations agent attempts bookings or returns actionable links and status.
5. Before first venue, ask everyone to confirm attendance; allow withdraw with refund from pool and notify group.
6. During night, organiser pays from pool; everyone gets payment notifications; receipt photo + tag consumers; agent maintains ledger.
7. End of night: refund leftovers based on ledger; if events remain and pool \< **X**, prompt **equal top-up** via new bunq.me/request flows.
8. Each user gets a **personalised Y%** “anomalies buffer” derived from historical spend distribution (Postgres features; optional Qdrant retrieval). That buffer is **not paid into the pool**—it is tracked as a **pending amount on the user’s own Bunq monetary account** for settlement/absorption logic only.
9. **Join gate**: Before joining, the app checks the user’s **Bunq account balance**; if too low, **block** participation in the night out pool until requirements are met.

**Engineering constraints**

- Treat **ledger + immutable event log** as canonical; Bunq is execution layer—reconcile by payment IDs.
- Sandbox-first; feature-flag live payouts.
- GDPR-minded: minimise PII in Qdrant; encrypt receipts at rest.
- Write concise tests for ledger math (splits, withdraw, **pool-only** flows vs **per-user pending buffer** not in pool).
- **Balance gate** must be server-side and covered by tests (mock Bunq balance responses).

**Deliverables**

- Monorepo or `frontend/` + `backend/` with Docker Compose for Postgres (+ optional Qdrant).
- `.env.example` documenting Bunq, Anthropic, Maps, AWS vars.
- README with local run, webhook tunnel notes (ngrok), and Bunq sandbox setup.

---

## 4. Documentation anchors (Bunq)

- Overview: [bunq API documentation](https://doc.bunq.com/)
- Pooling links: [bunq.me API reference](https://doc.bunq.com/api-reference/bunqme)
- Outgoing spends: [Payment](https://doc.bunq.com/payment)
- In-app money requests: [Request](https://doc.bunq.com/request)
- International transfers within Bunq: [Transferwise](https://doc.bunq.com/transferwise)

---

## 5. Suggested repository layout (post-approval)

- [`frontend/`](frontend/) — Next.js + shadcn/ui
- [`backend/`](backend/) — FastAPI, webhooks, orchestrator, Bunq client
- [`infra/`](infra/) — Terraform or CDK snippets (optional for hackathon)
- [`docs/`](docs/) — ADRs, Bunq callback notes, threat model sketch

---

## 6. Risks and scope cuts for a hackathon

- **Reservation automation** is often the bottleneck: MVP with **manual confirm** + agent-generated **booking links** is acceptable.
- **Automated refunds** depend on Bunq account model and SCA/user flows—prototype with **clear settlement totals** + **initiated** transfers; document what still requires in-app confirmation.
- **OCR accuracy**: start with **user-editable line items** after OCR.