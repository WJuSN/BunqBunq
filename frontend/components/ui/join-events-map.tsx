"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { type GeoEvent } from "@/lib/discover-events";

// ── Icon factory ──────────────────────────────────────────────────────────────

function makeEventIcon(participantCount: number, isSelected: boolean) {
  const bg = isSelected ? "#4A8FF5" : "#2CC263";
  const scale = isSelected ? "scale(1.18)" : "scale(1)";
  return L.divIcon({
    className: "",
    html: `<div style="
      width:42px;height:42px;
      background:${bg};border:2.5px solid #000;border-radius:50%;
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      font-family:-apple-system,sans-serif;
      box-shadow:0 3px 12px rgba(0,0,0,0.75);
      transform:${scale};
      transition:transform 0.15s;
    ">
      <span style="font-size:14px;font-weight:800;color:#fff;line-height:1.1;">${participantCount}</span>
      <span style="font-size:7px;font-weight:600;color:rgba(255,255,255,0.75);line-height:1;text-transform:uppercase;letter-spacing:0.05em;">ppl</span>
    </div>`,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
  });
}

// ── Leaflet inner helpers ─────────────────────────────────────────────────────

function CenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], 13); }, [map, lat, lng]);
  return null;
}

function MapClickClear({ onClear }: { onClear: () => void }) {
  useMapEvents({ click: onClear });
  return null;
}

function PanToSelected({ geoEvents, selectedId }: { geoEvents: GeoEvent[]; selectedId: string | null }) {
  const map = useMap();
  useEffect(() => {
    if (!selectedId) return;
    const evt = geoEvents.find((e) => e.id === selectedId);
    if (evt) map.panTo([evt.lat, evt.lng], { animate: true, duration: 0.4 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);
  return null;
}

// ── Pure renderer ─────────────────────────────────────────────────────────────

export default function JoinEventsMap({
  geoEvents,
  userLocation,
  selectedId,
  onSelect,
  isDemo,
  geocoding,
}: {
  geoEvents: GeoEvent[];
  userLocation: { lat: number; lng: number } | null;
  selectedId: string | null;
  onSelect: (evt: GeoEvent | null) => void;
  isDemo: boolean;
  geocoding: boolean;
}) {
  const defaultCenter: [number, number] = userLocation
    ? [userLocation.lat, userLocation.lng]
    : [52.3676, 4.9041];

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
      iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    });
  }, []);

  return (
    <div style={{ position: "relative", height: "100%", width: "100%" }}>

      {/* Geocoding indicator */}
      {geocoding && (
        <div style={{ position: "absolute", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 600, background: "#1C1C1E", padding: "6px 14px", borderRadius: 999, border: "1px solid #2C2C2E", display: "flex", alignItems: "center", gap: 8, color: "#7A7A7A", fontSize: 12, whiteSpace: "nowrap" }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#2CC263", animation: "pulse 1.5s ease-in-out infinite" }} />
          Locating events…
        </div>
      )}

      {/* Event count pill */}
      {!selectedId && !geocoding && geoEvents.length > 0 && (
        <div style={{ position: "absolute", bottom: 10, left: "50%", transform: "translateX(-50%)", zIndex: 500, background: "rgba(28,28,30,0.9)", padding: "7px 16px", borderRadius: 999, border: "1px solid #2C2C2E", color: "#7A7A7A", fontSize: 12, whiteSpace: "nowrap", backdropFilter: "blur(8px)", pointerEvents: "none" }}>
          {geoEvents.length} night{geoEvents.length !== 1 ? "s" : ""} out · tap a pin
        </div>
      )}

      {/* Demo badge */}
      {isDemo && (
        <div style={{ position: "absolute", top: 10, right: 10, zIndex: 600, background: "rgba(26,22,10,0.92)", border: "1px solid #80600030", padding: "4px 10px", borderRadius: 999, backdropFilter: "blur(6px)" }}>
          <span style={{ color: "#C8A84B", fontSize: 9, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em" }}>✦ Demo</span>
        </div>
      )}

      <MapContainer
        center={defaultCenter}
        zoom={13}
        style={{ height: "100%", width: "100%" }}
        zoomControl={false}
        attributionControl={false}
        scrollWheelZoom={false}
      >
        <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" maxZoom={19} />

        {userLocation && (
          <>
            <CenterMap lat={userLocation.lat} lng={userLocation.lng} />
            <Circle center={[userLocation.lat, userLocation.lng]} radius={10000} pathOptions={{ color: "#4A8FF5", weight: 1.5, fillColor: "#4A8FF5", fillOpacity: 0.04, dashArray: "5 6" }} />
            <Circle center={[userLocation.lat, userLocation.lng]} radius={90} pathOptions={{ color: "#4A8FF5", weight: 2.5, fillColor: "#4A8FF5", fillOpacity: 0.9 }} />
          </>
        )}

        <MapClickClear onClear={() => onSelect(null)} />
        <PanToSelected geoEvents={geoEvents} selectedId={selectedId} />

        {geoEvents.map((evt) => (
          <Marker
            key={evt.id}
            position={[evt.lat, evt.lng]}
            icon={makeEventIcon(evt.participant_count, evt.id === selectedId)}
            eventHandlers={{ click: (e) => { e.originalEvent?.stopPropagation(); onSelect(evt); } }}
          />
        ))}
      </MapContainer>
    </div>
  );
}
