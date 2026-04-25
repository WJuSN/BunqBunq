/** Shape stored in localStorage for every event the user has pooled into. */
export type JoinedEvent = {
  id: string;
  title: string;
  organiser_name: string;
  status: string;
  target_contribution_cents: number;
  pool_balance_cents: number;
  participant_count: number;
  plan_city: string | null;
  plan_date: string | null;
  address: string | null;
  description: string | null;
  joined_at: string; // ISO timestamp
};

const STORAGE_KEY = "bunqmate_joined_events";

export function getJoinedEvents(): JoinedEvent[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveJoinedEvent(event: Omit<JoinedEvent, "joined_at">): void {
  const list = getJoinedEvents();
  const idx = list.findIndex((e) => e.id === event.id);
  const entry: JoinedEvent = { ...event, joined_at: new Date().toISOString() };
  if (idx >= 0) {
    list[idx] = entry;
  } else {
    list.unshift(entry);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}
