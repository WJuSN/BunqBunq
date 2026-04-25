import { api, type NightOutDiscoverItem } from "@/lib/api";

/** Extended event type — adds optional pre-geocoded coords and demo fields. */
export type DiscoverEvent = NightOutDiscoverItem & {
  /** Pre-geocoded latitude. When set, Nominatim lookup is skipped. */
  lat?: number;
  /** Pre-geocoded longitude. When set, Nominatim lookup is skipped. */
  lng?: number;
  address?: string;
  description?: string;
  is_demo?: boolean;
};

// ── Date helpers (run once at import time) ────────────────────────────────────

function offsetDate(days: number, time: string): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return (
    d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) +
    " · " + time
  );
}

function daysUntil(weekday: number): number {
  // weekday: 0=Sun 1=Mon … 6=Sat
  const today = new Date().getDay();
  const diff = (weekday - today + 7) % 7;
  return diff === 0 ? 7 : diff; // if today is the target weekday, push to next week
}

// ── Demo events — centred on Amsterdam (52.3676, 4.9041) ─────────────────────
// 1°lat ≈ 111 km  |  1°lng ≈ 68 km at 52° lat
// So 0.009°lat ≈ 1 km  and  0.0147°lng ≈ 1 km

const BASE_LAT = 52.3676;
const BASE_LNG = 4.9041;

export const DEMO_EVENTS: DiscoverEvent[] = [
  {
    id: "demo-1",
    title: "Taco Tuesday Dinner",
    organiser_name: "Emma de Vries",
    status: "collecting",
    target_contribution_cents: 2500,
    pool_balance_cents: 20000,
    participant_count: 8,
    bunq_me_tab_url: null,
    plan_city: "Amsterdam",
    plan_date: offsetDate(1, "7:00 PM"),
    created_at: new Date().toISOString(),
    lat: BASE_LAT + 0.0108,  // ~1.2 km NE
    lng: BASE_LNG + 0.0162,
    address: "Leidseplein 12, Amsterdam",
    description: "Authentic Mexican street food — tacos, margaritas, and great vibes at Café Bello.",
    is_demo: true,
  },
  {
    id: "demo-2",
    title: "Bowling & Drinks",
    organiser_name: "Sven Bakker",
    status: "confirmed",
    target_contribution_cents: 3500,
    pool_balance_cents: 17500,
    participant_count: 5,
    bunq_me_tab_url: null,
    plan_city: "Amsterdam",
    plan_date: offsetDate(daysUntil(6), "8:00 PM"),
    created_at: new Date().toISOString(),
    lat: BASE_LAT - 0.0180,  // ~2 km SW
    lng: BASE_LNG - 0.0220,
    address: "Borchlandweg 6, Amsterdam",
    description: "Classic bowling lanes + bar. All skill levels welcome — losers buy the next round.",
    is_demo: true,
  },
  {
    id: "demo-3",
    title: "Park Picnic & Games",
    organiser_name: "Lotte Smit",
    status: "collecting",
    target_contribution_cents: 1500,
    pool_balance_cents: 18000,
    participant_count: 12,
    bunq_me_tab_url: null,
    plan_city: "Amsterdam",
    plan_date: offsetDate(daysUntil(0), "1:00 PM"),
    created_at: new Date().toISOString(),
    lat: BASE_LAT + 0.0270,  // ~3 km N
    lng: BASE_LNG - 0.0073,
    address: "Vondelpark, Amsterdam",
    description: "Sunny Sunday vibes — food, drinks, and lawn games in the park. Bring a blanket!",
    is_demo: true,
  },
  {
    id: "demo-4",
    title: "Sushi Night",
    organiser_name: "Arhan Patel",
    status: "planning",
    target_contribution_cents: 4000,
    pool_balance_cents: 16000,
    participant_count: 4,
    bunq_me_tab_url: null,
    plan_city: "Amsterdam",
    plan_date: offsetDate(daysUntil(5), "7:30 PM"),
    created_at: new Date().toISOString(),
    lat: BASE_LAT - 0.0068,  // ~1.5 km SE
    lng: BASE_LNG + 0.0220,
    address: "Utrechtsestraat 40, Amsterdam",
    description: "Premium omakase at Sushi Yashin — all-you-can-eat selection + sake pairings.",
    is_demo: true,
  },
  {
    id: "demo-5",
    title: "Movie Marathon",
    organiser_name: "Niels Jansen",
    status: "collecting",
    target_contribution_cents: 2000,
    pool_balance_cents: 12000,
    participant_count: 6,
    bunq_me_tab_url: null,
    plan_city: "Amsterdam",
    plan_date: offsetDate(daysUntil(3), "6:00 PM"),
    created_at: new Date().toISOString(),
    lat: BASE_LAT + 0.0020,  // ~0.8 km W
    lng: BASE_LNG - 0.0117,
    address: "Marnixstraat 400, Amsterdam",
    description: "Back-to-back classics at Pathé City — popcorn, drinks, and the ultimate film night.",
    is_demo: true,
  },
];

/**
 * Fetch discover events.
 *
 * Production path: calls the real API. Falls back to DEMO_EVENTS when the
 * backend is unavailable or returns no results. To fully disable demo mode,
 * replace this function body with a direct `api.nightOuts.discover()` call.
 */
export async function fetchDiscoverEvents(): Promise<{
  events: DiscoverEvent[];
  isDemo: boolean;
}> {
  try {
    const apiEvents = await api.nightOuts.discover();
    if (apiEvents.length > 0) {
      return { events: apiEvents as DiscoverEvent[], isDemo: false };
    }
  } catch {
    // API unavailable — fall through to demo data
  }
  return { events: DEMO_EVENTS, isDemo: true };
}

// ── Shared geo types ──────────────────────────────────────────────────────────

/** A DiscoverEvent that has been successfully geocoded (lat + lng guaranteed). */
export type GeoEvent = DiscoverEvent & { lat: number; lng: number };

// ── Geocoding utility (no Leaflet dependency — safe to import anywhere) ───────

export async function geocodeLocation(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`;
    const res = await fetch(url, { headers: { "Accept-Language": "en-US,en" } });
    const data = await res.json();
    if (data[0]) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
  } catch {}
  return null;
}

// ── Distance helpers ──────────────────────────────────────────────────────────

export function distanceKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}
