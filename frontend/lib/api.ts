const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function req<T>(
  path: string,
  options?: RequestInit,
  isFormData = false,
): Promise<T> {
  const headers: Record<string, string> = isFormData
    ? {}
    : { "Content-Type": "application/json" };

  const res = await fetch(`${BASE}${path}`, { ...options, headers: { ...headers, ...options?.headers } });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw { status: res.status, detail: err.detail ?? err };
  }
  return res.json();
}

// ── Night Outs ────────────────────────────────────────────────────────────────

export type NightOut = {
  id: string;
  title: string;
  organiser_id: string;
  organiser_name: string;
  status: string;
  target_contribution_cents: number;
  low_balance_threshold_cents: number;
  min_join_balance_cents: number;
  pool_balance_cents: number;
  bunq_me_tab_url: string | null;
  plan_json: Plan | null;
  plan_version: number;
  participants: Participant[];
  created_at: string;
};

export type Plan = {
  title: string;
  city: string;
  date: string | null;
  estimated_total_per_person_cents: number;
  events: PlanEvent[];
  highlights: string;
};

export type PlanEvent = {
  order: number;
  time: string;
  venue_name: string;
  venue_type: string;
  address: string;
  maps_url: string;
  estimated_spend_pp_cents: number;
  website?: string | null;
  phone?: string | null;
  notes: string;
};

export type Participant = {
  id: string;
  user_id: string;
  name: string;
  email: string | null;
  status: string;
  bunq_me_url: string | null;
  bunq_monetary_account_id: string | null;
  contributed_cents: number;
  buffer_pct: number;
  pending_buffer_cents: number;
  preferences: Record<string, unknown> | null;
};

export type LedgerEntry = {
  id: string;
  entry_type: string;
  amount_cents: number;
  description: string;
  participant_id: string | null;
  created_at: string;
};

export type Receipt = {
  id: string;
  uploaded_by: string;
  filename: string;
  total_cents: number;
  ocr_text: string | null;
  line_items: { description: string; amount_cents: number }[] | null;
  tagged_participants: string[] | null;
  created_at: string;
};

export type Reservation = {
  id: string;
  night_out_id: string;
  event_order: number;
  venue_name: string;
  venue_type: string | null;
  address: string | null;
  status: "pending" | "confirmed" | "failed" | "cancelled";
  confirmation_number: string | null;
  booking_method: string | null;
  agent_message: string | null;
  booking_links: {
    opentable?: string;
    thefork?: string;
    google?: string;
    maps?: string;
    phone?: string;
    website?: string;
  } | null;
  party_size: number | null;
  reservation_time: string | null;
  reservation_date: string | null;
  notes: string | null;
  created_at: string;
};

export type Settlement = {
  pool_balance_cents: number;
  total_spent_cents: number;
  surplus_cents: number;
  per_person_refund_cents: number;
  participants: {
    participant_id: string;
    name: string;
    contributed_cents: number;
    own_share_cents: number;
    pending_buffer_cents: number;
    refund_from_pool_cents: number;
    net_cents: number;
  }[];
  line_items: { description: string; amount_cents: number; created_at: string }[];
};

export type ChatMessage = {
  id: string;
  night_out_id: string;
  sender_name: string;
  sender_type: string;
  content: string;
  created_at: string;
};

export type NightOutDiscoverItem = {
  id: string;
  title: string;
  organiser_name: string;
  status: string;
  target_contribution_cents: number;
  pool_balance_cents: number;
  participant_count: number;
  bunq_me_tab_url: string | null;
  plan_city: string | null;
  plan_date: string | null;
  created_at: string;
};

// ── Afterglow ─────────────────────────────────────────────────────────────────

export type AfterglowCard = {
  id: string;
  type: string;
  title: string;
  primary_value: string | null;
  secondary_value: string | null;
  caption: string;
  confidence: number;
  gradient: string;
  accent: string;
  source_metrics: Record<string, unknown>;
};

export type AfterglowSummary = {
  total_nights: number;
  total_confirmed_nights: number;
  total_withdrawn_nights: number;
  total_pooled: number;
  total_spent: number;
  total_refunded: number;
  total_topups: number;
  total_receipts_uploaded: number;
  total_receipt_items_tagged: number;
  unique_friends: number;
  unique_venues: number;
  cities: string[];
  most_active_month: string;
  favorite_day: string;
};

export type AfterglowPersonality = {
  archetype: string;
  score: number;
  evidence: Record<string, unknown>;
  caption: string;
};

export type AfterglowData = {
  year: number;
  user_id: string;
  mode: string;
  headline: string;
  subtitle: string;
  summary: AfterglowSummary;
  cards: AfterglowCard[];
  personalities: AfterglowPersonality[];
  awards: unknown[];
  friend_insights: unknown[];
  ai_captions: Record<string, unknown>;
  privacy: Record<string, boolean>;
};

export type VoiceResponse = {
  audio_base64: string | null;
  content_type?: string;
  use_browser_fallback: boolean;
  summary_text: string;
};

export const api = {
  bunq: {
    status: () => req<{ credentials_configured: boolean; token_present: boolean; account_discovered: boolean; auth_url: string | null }>("/api/bunq/status"),
    accounts: (userId?: string) => req<{ accounts: { user_id: number; account_id: number; iban: string | null; balance_cents: number; currency: string; display_name: string }[] }>(
      userId ? `/api/bunq/accounts?user_id=${encodeURIComponent(userId)}` : "/api/bunq/accounts"
    ),
    payments: (count = 20, userId?: string) => req<{ payments: { id: string; amount_cents: number; currency: string; description: string; type: string; created_at: string; counterparty_name: string; counterparty_iban: string | null }[] }>(
      userId ? `/api/bunq/payments?count=${count}&user_id=${encodeURIComponent(userId)}` : `/api/bunq/payments?count=${count}`
    ),
    connectUser: (userId: string) =>
      req<{ status: string; app_user_id: string; phone: string | null; bunq_user_id: number; iban: string | null; balance_cents: number; display_name: string }>(
        `/api/bunq/connect-user?user_id=${encodeURIComponent(userId)}`,
        { method: "POST" },
      ),
    sandboxTopup: (body: { night_id: string; participant_name: string; amount_cents: number }) =>
      req<{ status: string; payment_id: string; amount_cents: number; participant: string; pool_balance_cents: number }>(
        "/api/bunq/sandbox-topup",
        { method: "POST", body: JSON.stringify(body) },
      ),
  },
  nightOuts: {
    list: (userId?: string) => req<NightOut[]>(userId ? `/api/night-outs?user_id=${encodeURIComponent(userId)}` : "/api/night-outs"),
    get: (id: string) => req<NightOut>(`/api/night-outs/${id}`),
    create: (body: unknown) =>
      req<NightOut>("/api/night-outs", { method: "POST", body: JSON.stringify(body) }),
    patch: (id: string, body: unknown) =>
      req<NightOut>(`/api/night-outs/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    ledger: (id: string) => req<LedgerEntry[]>(`/api/night-outs/${id}/ledger`),
    settlement: (id: string) => req<Settlement>(`/api/night-outs/${id}/settlement`),
    spend: (id: string, body: unknown) =>
      req<LedgerEntry>(`/api/night-outs/${id}/spend`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    topupNeeded: (id: string) =>
      req<{ needs_topup: boolean }>(`/api/night-outs/${id}/topup-needed`),
    executeSettlement: (id: string) =>
      req<{ status: string; results: { name: string; status: string; amount_cents: number; payment_id?: string }[]; total_refunded_cents: number }>(
        `/api/night-outs/${id}/settlement/execute`,
        { method: "POST" },
      ),
    generatePlan: (id: string, body: unknown) =>
      req<{ plan: Plan; version: number }>(`/api/night-outs/${id}/plan`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    getPlan: (id: string) =>
      req<{ plan: Plan | null; version: number }>(`/api/night-outs/${id}/plan`),
    delete: (id: string) =>
      fetch(`${BASE}/api/night-outs/${id}`, { method: "DELETE" }).then(async r => {
        if (!r.ok) {
          const err = await r.json().catch(() => ({ detail: r.statusText }));
          throw { status: r.status, detail: err.detail ?? err };
        }
      }),
    discover: () => req<NightOutDiscoverItem[]>("/api/night-outs/discover"),
  },
  participants: {
    list: (nightId: string) =>
      req<Participant[]>(`/api/night-outs/${nightId}/participants`),
    join: (nightId: string, body: unknown) =>
      req<Participant>(`/api/night-outs/${nightId}/join`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    patch: (nightId: string, participantId: string, body: unknown) =>
      req<Participant>(`/api/night-outs/${nightId}/participants/${participantId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    recheckBalance: (nightId: string, participantId: string) =>
      req<{ balance_cents: number; status: string; bunq_me_url: string | null }>(
        `/api/night-outs/${nightId}/participants/${participantId}/confirm-balance`,
        { method: "POST" },
      ),
  },
  reservations: {
    list: (nightId: string) =>
      req<Reservation[]>(`/api/night-outs/${nightId}/reservations`),
    sync: (nightId: string) =>
      req<Reservation[]>(`/api/night-outs/${nightId}/reservations/sync`, { method: "POST" }),
    update: (nightId: string, resId: string, body: unknown) =>
      req<Reservation>(`/api/night-outs/${nightId}/reservations/${resId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    generateMessage: (nightId: string, resId: string) =>
      req<{ message: string; reservation: Reservation }>(
        `/api/night-outs/${nightId}/reservations/${resId}/agent-message`,
        { method: "POST" },
      ),
  },
  afterglow: {
    get: (year: number, userId = "demo_arhan", privacy: Record<string, boolean> = {}) => {
      const params = new URLSearchParams({ user_id: userId, ...Object.fromEntries(Object.entries(privacy).map(([k, v]) => [k, String(v)])) });
      return req<AfterglowData>(`/api/afterglow/${year}?${params}`);
    },
    generate: (year: number, userId = "demo_arhan") =>
      req<AfterglowData>(`/api/afterglow/${year}/generate?user_id=${userId}`, { method: "POST" }),
    group: (nightId: string, year: number) =>
      req<AfterglowData>(`/api/afterglow/group/${nightId}/${year}`),
  },
  voice: {
    transcribe: (nightId: string, audio: Blob) => {
      const fd = new FormData();
      fd.append("audio", audio, "recording.webm");
      return req<{ transcript: string | null; use_browser_fallback: boolean }>(
        `/api/night-outs/${nightId}/plan/transcribe`,
        { method: "POST", body: fd },
        true,
      );
    },
    summaryAudio: (nightId: string) =>
      req<VoiceResponse>(`/api/night-outs/${nightId}/plan/summary-audio`, { method: "POST" }),
    eventAudio: (nightId: string, eventOrder: number) =>
      req<VoiceResponse>(
        `/api/night-outs/${nightId}/plan/event-audio`,
        { method: "POST", body: JSON.stringify({ event_order: eventOrder }) },
      ),
    receiptAudio: (nightId: string, receiptId: string) =>
      req<VoiceResponse>(`/api/night-outs/${nightId}/receipts/${receiptId}/audio`, { method: "POST" }),
  },
  receipts: {
    list: (nightId: string) =>
      req<Receipt[]>(`/api/night-outs/${nightId}/receipts`),
    upload: (nightId: string, formData: FormData) =>
      req<Receipt>(
        `/api/night-outs/${nightId}/receipts`,
        { method: "POST", body: formData },
        true,
      ),
    tag: (nightId: string, receiptId: string, body: unknown) =>
      req<Receipt>(`/api/night-outs/${nightId}/receipts/${receiptId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    parseAI: (nightId: string, receiptId: string) =>
      req<unknown>(`/api/night-outs/${nightId}/receipts/${receiptId}/parse`, {
        method: "POST",
      }),
  },
  meme: {
    suggest: (event_type: string, context: Record<string, string> = {}) =>
      req<{ gif_url: string; title: string; query: string; event_type: string }>(
        "/api/meme/suggest",
        { method: "POST", body: JSON.stringify({ event_type, context }) },
      ),
  },
  chat: {
    list: (nightId: string, sinceId?: string) =>
      req<ChatMessage[]>(
        `/api/night-outs/${nightId}/messages${sinceId ? `?since_id=${encodeURIComponent(sinceId)}` : ""}`,
      ),
    send: (nightId: string, body: { sender_name: string; content: string }) =>
      req<ChatMessage>(`/api/night-outs/${nightId}/messages`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },
};
