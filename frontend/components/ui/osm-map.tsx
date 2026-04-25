"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";

export type MapPin = {
  order: number;
  name: string;
  address: string;
  type?: string;
};

type GeoPin = MapPin & { lat: number; lng: number; approximate?: boolean };

// ── Module-level cache + rate limiter ─────────────────────────────────────────
// Persists across re-renders; prevents duplicate Nominatim requests.

const geoCache = new Map<string, { lat: number; lng: number } | null>();
let lastFetchAt = 0;
const RATE_MS = 1100; // Nominatim ToS: max 1 request/second

const FALLBACK = { lat: 52.3676, lng: 4.9041 }; // Amsterdam centre

async function nominatim(query: string): Promise<{ lat: number; lng: number } | null> {
  if (geoCache.has(query)) return geoCache.get(query) ?? null;

  // Throttle: wait until at least RATE_MS since the last request
  const gap = RATE_MS - (Date.now() - lastFetchAt);
  if (gap > 0) await new Promise((r) => setTimeout(r, gap));
  lastFetchAt = Date.now();

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`;
    const res = await fetch(url, { headers: { "Accept-Language": "en-US,en" } });
    const data = await res.json();
    const result = data[0] ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) } : null;
    geoCache.set(query, result);
    return result;
  } catch {
    geoCache.set(query, null); // cache failures too so we don't hammer the API
    return null;
  }
}

// Try three increasingly broad strategies; fall back to city centre on total failure.
async function geocodePin(pin: MapPin): Promise<GeoPin> {
  const seen = new Set<string>();
  const strategies: string[] = [];
  for (const q of [
    pin.name && pin.address ? `${pin.name}, ${pin.address}` : "",
    pin.address,
    pin.name,
  ]) {
    const t = q.trim();
    if (t && !seen.has(t)) { seen.add(t); strategies.push(t); }
  }

  for (const q of strategies) {
    const geo = await nominatim(q);
    if (geo) return { ...pin, ...geo };
  }

  return { ...pin, ...FALLBACK, approximate: true };
}

// ── Icon factory ──────────────────────────────────────────────────────────────

function makeNumberIcon(n: number, approximate = false) {
  const bg = approximate ? "#7A5C1E" : "#2CC263";
  return L.divIcon({
    className: "",
    html: `<div style="
      width:28px;height:28px;
      background:${bg};
      border:2.5px solid #000;
      border-radius:50%;
      display:flex;align-items:center;justify-content:center;
      font-size:11px;font-weight:800;color:#fff;
      box-shadow:0 2px 8px rgba(0,0,0,0.6);
      font-family:-apple-system,sans-serif;
    ">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });
}

// ── FitBounds ─────────────────────────────────────────────────────────────────

function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap();
  const posKey = positions.map((p) => p.join(",")).join("|");

  useEffect(() => {
    if (positions.length === 0) return;

    // Defer until after the browser's paint so the map container has real pixel dimensions.
    const raf = requestAnimationFrame(() => {
      map.invalidateSize();
      if (positions.length === 1) {
        map.setView(positions[0], 14);
      } else {
        map.fitBounds(L.latLngBounds(positions), { padding: [60, 60], maxZoom: 15 });
      }
    });

    return () => cancelAnimationFrame(raf);
    // posKey is stable once coords are resolved — user pan/zoom is never overridden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posKey]);

  return null;
}

// ── OsmMap ────────────────────────────────────────────────────────────────────

export default function OsmMap({
  pins,
  height = 200,
  className = "",
}: {
  pins: MapPin[];
  height?: number;
  className?: string;
}) {
  const [geoPins, setGeoPins] = useState<GeoPin[]>([]);
  const [status, setStatus]   = useState<"loading" | "ready" | "empty">("loading");

  // Key includes name+address so the effect re-runs when the plan changes.
  const pinsKey = pins.map((p) => `${p.order}|${p.name}|${p.address}`).join("||");

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
      iconUrl:        "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl:      "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    });

    if (pins.length === 0) { setStatus("empty"); return; }
    setStatus("loading");
    let cancelled = false;

    (async () => {
      const results: GeoPin[] = [];
      for (const pin of pins) {
        if (cancelled) return;
        // geocodePin handles rate limiting internally via the module-level throttle.
        results.push(await geocodePin(pin));
      }
      if (!cancelled) {
        setGeoPins(results);
        setStatus("ready");
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinsKey]);

  // ── Loading state ──────────────────────────────────────────────────────────

  if (status === "loading") {
    return (
      <div
        className="rounded-2xl flex items-center justify-center gap-2"
        style={{ height, background: "#0a0f1a", border: "1px solid #1a1a1a" }}
      >
        <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#2CC263" }} />
        <span className="text-[11px] text-[#555]">Locating venues…</span>
      </div>
    );
  }

  if (status === "empty" || geoPins.length === 0) return null;

  // ── Render map ─────────────────────────────────────────────────────────────

  const positions: [number, number][] = geoPins.map((p) => [p.lat, p.lng]);

  // Fit to successfully geocoded positions; only fall back to all if every pin is approximate.
  const realPositions = geoPins
    .filter((p) => !p.approximate)
    .map((p): [number, number] => [p.lat, p.lng]);
  const boundsPositions = realPositions.length > 0 ? realPositions : positions;

  const hasApproximate = geoPins.some((p) => p.approximate);

  return (
    <div className={className}>
      <div className="rounded-2xl overflow-hidden" style={{ height, border: "1px solid #2C2C2E" }}>
        <MapContainer
          center={positions[0]}
          zoom={13}
          style={{ height: "100%", width: "100%" }}
          zoomControl={false}
          attributionControl={false}
          scrollWheelZoom={false}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
            maxZoom={19}
          />
          <FitBounds positions={boundsPositions} />
          {positions.length > 1 && (
            <Polyline
              positions={positions}
              color="#4A8FF5"
              weight={2.5}
              dashArray="6 5"
              opacity={0.75}
            />
          )}
          {geoPins.map((p) => (
            <Marker
              key={p.order}
              position={[p.lat, p.lng]}
              icon={makeNumberIcon(p.order, p.approximate)}
            >
              <Popup>
                <div style={{ fontFamily: "-apple-system, sans-serif", minWidth: 140 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{p.name}</div>
                  {p.type    && <div style={{ color: "#888", fontSize: 11 }}>{p.type}</div>}
                  {p.address && <div style={{ color: "#aaa", fontSize: 11, marginTop: 2 }}>{p.address}</div>}
                  {p.approximate && (
                    <div style={{ color: "#C8A84B", fontSize: 10, marginTop: 5, fontStyle: "italic" }}>
                      Address not found — approximate location
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
      {hasApproximate && (
        <p style={{ fontSize: 11, color: "#555", marginTop: 6, textAlign: "center" }}>
          ⚠ Some locations are approximate — tap a marker for details.
        </p>
      )}
    </div>
  );
}
