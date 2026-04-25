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

type GeoPin = MapPin & { lat: number; lng: number };

async function geocode(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`;
    const res = await fetch(url, { headers: { "Accept-Language": "en-US,en" } });
    const data = await res.json();
    if (data[0]) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
  } catch {}
  return null;
}

function makeNumberIcon(n: number) {
  return L.divIcon({
    className: "",
    html: `<div style="
      width:28px;height:28px;
      background:#2CC263;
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

function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length === 0) return;
    if (positions.length === 1) {
      map.setView(positions[0], 15);
    } else {
      map.fitBounds(L.latLngBounds(positions), { padding: [40, 40], maxZoom: 15 });
    }
  }, [map, positions]);
  return null;
}

export default function OsmMap({ pins, height = 200 }: { pins: MapPin[]; height?: number }) {
  const [geoPins, setGeoPins] = useState<GeoPin[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "empty">("loading");

  const addressKey = pins.map((p) => p.address).join("|");

  useEffect(() => {
    // Fix default Leaflet icon paths broken by webpack/Next.js bundler
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
      iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    });

    if (pins.length === 0) { setStatus("empty"); return; }
    setStatus("loading");
    let cancelled = false;

    (async () => {
      const results: GeoPin[] = [];
      for (const pin of pins) {
        if (cancelled) return;
        const query = pin.address ? `${pin.name}, ${pin.address}` : pin.name;
        const geo = await geocode(query);
        if (geo) results.push({ ...pin, ...geo });
        if (pins.length > 1) await new Promise((r) => setTimeout(r, 1050));
      }
      if (!cancelled) {
        setGeoPins(results);
        setStatus(results.length > 0 ? "ready" : "empty");
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addressKey]);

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

  const positions: [number, number][] = geoPins.map((p) => [p.lat, p.lng]);

  return (
    <div className="rounded-2xl overflow-hidden" style={{ height }}>
      <MapContainer
        center={positions[0]}
        zoom={13}
        style={{ height: "100%", width: "100%" }}
        zoomControl={false}
        attributionControl={false}
        scrollWheelZoom={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
          maxZoom={19}
        />
        <FitBounds positions={positions} />
        {positions.length > 1 && (
          <Polyline positions={positions} color="#2CC263" weight={2} dashArray="6 5" opacity={0.7} />
        )}
        {geoPins.map((p) => (
          <Marker key={p.order} position={[p.lat, p.lng]} icon={makeNumberIcon(p.order)}>
            <Popup>
              <div style={{ fontFamily: "-apple-system, sans-serif", minWidth: 130 }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{p.name}</div>
                {p.type && <div style={{ color: "#888", fontSize: 11 }}>{p.type}</div>}
                {p.address && <div style={{ color: "#aaa", fontSize: 11, marginTop: 2 }}>{p.address}</div>}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
