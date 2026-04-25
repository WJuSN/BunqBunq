"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Loader2, ChevronLeft, X } from "lucide-react";
import {
  fetchDiscoverEvents,
  geocodeLocation,
  distanceKm,
  formatDistance,
  type GeoEvent,
} from "@/lib/discover-events";
import { saveJoinedEvent } from "@/lib/joined-events";
import { formatCents } from "@/lib/utils";
import { PageTransition } from "@/components/motion/page-transition";

const JoinEventsMap = dynamic(() => import("@/components/ui/join-events-map"), {
  ssr: false,
  loading: () => (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0A0A0A" }}>
      <Loader2 className="animate-spin" style={{ width: 20, height: 20, color: "#4A8FF5" }} />
    </div>
  ),
});

type PayStep = "confirm" | "processing" | "success";

const STATUS_CHIP: Record<string, { bg: string; color: string }> = {
  live:       { bg: "#2CC26320", color: "#2CC263" },
  confirmed:  { bg: "#2CC26315", color: "#66D490" },
  planning:   { bg: "#4A8FF520", color: "#4A8FF5" },
  collecting: { bg: "#2A2A2A",   color: "#7A7A7A" },
};

export default function JoinMapPage() {
  const [geoEvents, setGeoEvents]       = useState<GeoEvent[]>([]);
  const [geocoding, setGeocoding]       = useState(false);
  const [isDemo, setIsDemo]             = useState(false);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);

  const [selected, setSelected] = useState<GeoEvent | null>(null);
  const [payModal, setPayModal] = useState<GeoEvent | null>(null);
  const [payStep, setPayStep]   = useState<PayStep>("confirm");

  // Geolocation
  useEffect(() => {
    if (!navigator.geolocation) { setLocationDenied(true); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setLocationDenied(true),
      { timeout: 6000 },
    );
  }, []);

  // Fetch events + geocode API events that lack coords
  useEffect(() => {
    fetchDiscoverEvents()
      .then(async ({ events, isDemo: demo }) => {
        setIsDemo(demo);

        const preGeo: GeoEvent[] = events
          .filter((e): e is typeof e & { lat: number; lng: number } => e.lat != null && e.lng != null)
          .map((e) => ({ ...e, lat: e.lat!, lng: e.lng! }));

        const needsGeo = events.filter((e) => e.lat == null || e.lng == null);

        setGeoEvents(preGeo);
        setLoading(false);

        if (needsGeo.length === 0) return;

        setGeocoding(true);
        const extra: GeoEvent[] = [...preGeo];
        for (const evt of needsGeo) {
          const geo = await geocodeLocation(evt.plan_city ?? evt.title);
          if (geo) extra.push({ ...evt, lat: geo.lat, lng: geo.lng });
          if (needsGeo.length > 1) await new Promise((r) => setTimeout(r, 1050));
        }
        setGeoEvents(extra);
        setGeocoding(false);
      })
      .catch(() => {
        setError("Could not load nearby events. Please try again.");
        setLoading(false);
      });
  }, []);

  // Sort by distance when we have user location
  const sortedEvents = userLocation
    ? [...geoEvents].sort((a, b) =>
        distanceKm(userLocation.lat, userLocation.lng, a.lat, a.lng) -
        distanceKm(userLocation.lat, userLocation.lng, b.lat, b.lng)
      )
    : geoEvents;

  function openPayment(evt: GeoEvent) {
    setPayStep("confirm");
    setPayModal(evt);
  }

  function handlePay() {
    setPayStep("processing");
    setTimeout(() => {
      if (payModal) {
        saveJoinedEvent({
          id: payModal.id,
          title: payModal.title,
          organiser_name: payModal.organiser_name,
          status: payModal.status,
          target_contribution_cents: payModal.target_contribution_cents,
          pool_balance_cents: payModal.pool_balance_cents,
          participant_count: payModal.participant_count,
          plan_city: payModal.plan_city ?? null,
          plan_date: payModal.plan_date ?? null,
          address: payModal.address ?? null,
          description: payModal.description ?? null,
        });
      }
      setPayStep("success");
    }, 1600);
  }

  function handlePoolButton(evt: GeoEvent) {
    if (evt.is_demo || isDemo) {
      openPayment(evt);
    } else {
      window.location.href = `/join/${evt.id}`;
    }
  }

  const chip = selected ? (STATUS_CHIP[selected.status] ?? { bg: "#2A2A2A", color: "#7A7A7A" }) : null;

  return (
    <PageTransition className="h-full">
      <div style={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", background: "#000", overflow: "hidden" }}>

        {/* Status bar spacer */}
        <div style={{ height: 44, flexShrink: 0 }} />

        {/* Nav header */}
        <header style={{ padding: "0 16px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 48, flexShrink: 0 }}>
          <Link href="/pool" style={{ width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ChevronLeft style={{ width: 24, height: 24, color: "#fff" }} strokeWidth={2} />
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <h1 style={{ color: "#fff", fontSize: 17, fontWeight: 600, margin: 0 }}>Nearby Nights Out</h1>
            {isDemo && !loading && (
              <span style={{ background: "#2A1800", border: "1px solid #80600030", color: "#C8A84B", fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 999, textTransform: "uppercase", letterSpacing: "0.07em" }}>
                Demo
              </span>
            )}
          </div>
          <div style={{ width: 32 }} />
        </header>

        {/* Location denied banner */}
        {locationDenied && (
          <div style={{ padding: "0 16px 8px", flexShrink: 0 }}>
            <div style={{ background: "#0D1F3C", border: "1px solid #4A8FF530", borderRadius: 12, padding: "10px 14px" }}>
              <p style={{ color: "#A8C8FF", fontSize: 12, margin: 0 }}>📍 Location not available — showing all open nights out</p>
            </div>
          </div>
        )}

        {/* Full-screen loading */}
        {loading && (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Loader2 className="animate-spin" style={{ width: 28, height: 28, color: "#4A8FF5" }} />
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div style={{ padding: "8px 16px", flex: 1 }}>
            <div style={{ background: "#2D1500", border: "1px solid #E0780040", borderRadius: 20, padding: 16 }}>
              <p style={{ color: "#E07800", fontWeight: 600, fontSize: 15, margin: "0 0 4px" }}>Could not load events</p>
              <p style={{ color: "#7A7A7A", fontSize: 13, margin: 0 }}>{error}</p>
            </div>
          </div>
        )}

        {/* Map + list */}
        {!loading && !error && (
          <>
            {/* Map — fixed 240px */}
            <div style={{ height: 240, flexShrink: 0, position: "relative" }}>
              <JoinEventsMap
                geoEvents={geoEvents}
                userLocation={userLocation}
                selectedId={selected?.id ?? null}
                onSelect={setSelected}
                isDemo={isDemo}
                geocoding={geocoding}
              />
            </div>

            <div style={{ height: 1, background: "#1C1C1E", flexShrink: 0 }} />

            {/* Scrollable event list */}
            <div style={{ flex: 1, overflowY: "auto", background: "#000" }}>
              {geocoding && geoEvents.length === 0 ? (
                <div style={{ padding: "28px 16px", textAlign: "center" }}>
                  <Loader2 className="animate-spin" style={{ width: 20, height: 20, color: "#2CC263", margin: "0 auto 10px" }} />
                  <p style={{ color: "#7A7A7A", fontSize: 13, margin: 0 }}>Finding nearby events…</p>
                </div>
              ) : sortedEvents.length === 0 ? (
                <div style={{ padding: 32, textAlign: "center" }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🗺️</div>
                  <p style={{ color: "#fff", fontWeight: 700, fontSize: 17, margin: "0 0 6px" }}>No nights out nearby</p>
                  <p style={{ color: "#7A7A7A", fontSize: 13, margin: "0 0 20px" }}>Be the first — plan one and others can join</p>
                  <Link href="/create" style={{ display: "inline-block", padding: "12px 24px", borderRadius: 14, background: "#2CC263", color: "#fff", fontWeight: 700, fontSize: 15, textDecoration: "none" }}>
                    Plan a Night Out
                  </Link>
                </div>
              ) : (
                <div style={{ padding: "12px 16px 80px" }}>
                  {sortedEvents.map((evt) => {
                    const dist = userLocation
                      ? formatDistance(distanceKm(userLocation.lat, userLocation.lng, evt.lat, evt.lng))
                      : null;
                    const isSelected = selected?.id === evt.id;

                    return (
                      <button
                        key={evt.id}
                        onClick={() => setSelected(isSelected ? null : evt)}
                        style={{
                          width: "100%",
                          display: "block",
                          textAlign: "left",
                          background: isSelected ? "#0F2318" : "#1C1C1E",
                          border: `1px solid ${isSelected ? "#2CC26345" : "transparent"}`,
                          borderRadius: 16,
                          padding: "14px 14px",
                          marginBottom: 10,
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ color: "#fff", fontWeight: 700, fontSize: 15, margin: "0 0 5px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {evt.title}
                            </p>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "3px 10px", color: "#7A7A7A", fontSize: 12 }}>
                              {dist && <span>📍 {dist}</span>}
                              {evt.plan_date && <span>{evt.plan_date}</span>}
                              <span>👥 {evt.participant_count} {evt.participant_count === 1 ? "person" : "people"}</span>
                            </div>
                          </div>
                          <div style={{ textAlign: "right", flexShrink: 0 }}>
                            <p style={{ color: "#2CC263", fontWeight: 800, fontSize: 16, margin: "0 0 2px", fontVariantNumeric: "tabular-nums" }}>
                              {formatCents(evt.target_contribution_cents)}
                            </p>
                            <p style={{ color: "#7A7A7A", fontSize: 10, margin: 0 }}>per person</p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* ── Bottom sheet overlay ── */}
        {selected && chip && (
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "#1C1C1E", borderRadius: "20px 20px 0 0", border: "1px solid #2C2C2E", borderBottom: "none", padding: "8px 16px 28px", zIndex: 1000 }}>
            <div style={{ width: 40, height: 4, borderRadius: 2, background: "#3A3A3A", margin: "0 auto 16px" }} />

            <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 5 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", padding: "2px 8px", borderRadius: 999, background: chip.bg, color: chip.color }}>
                    {selected.status}
                  </span>
                  {selected.plan_city && <span style={{ fontSize: 12, color: "#7A7A7A" }}>📍 {selected.plan_city}</span>}
                  {selected.is_demo && (
                    <span style={{ fontSize: 9, fontWeight: 700, color: "#C8A84B", background: "#1A160A", border: "1px solid #80600025", padding: "2px 7px", borderRadius: 999, textTransform: "uppercase", letterSpacing: "0.07em" }}>
                      Demo
                    </span>
                  )}
                </div>
                <p style={{ color: "#fff", fontWeight: 700, fontSize: 18, lineHeight: 1.3, margin: 0 }}>{selected.title}</p>
                <p style={{ color: "#7A7A7A", fontSize: 13, marginTop: 3, marginBottom: selected.description ? 6 : 0 }}>by {selected.organiser_name}</p>
                {selected.description && (
                  <p style={{ color: "#555", fontSize: 12, margin: 0, lineHeight: 1.5, fontStyle: "italic" }}>{selected.description}</p>
                )}
              </div>
              <button
                onClick={() => setSelected(null)}
                style={{ color: "#555", background: "#2A2A2A", border: "none", borderRadius: "50%", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <div style={{ background: "#1B4D35", border: "1px solid #2CC26325", borderRadius: 12, padding: "10px 12px", flex: 1, textAlign: "center" }}>
                <p style={{ color: "#66D490", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 3px" }}>Pool in</p>
                <p style={{ color: "#2CC263", fontWeight: 800, fontSize: 17, margin: 0 }}>{formatCents(selected.target_contribution_cents)}</p>
              </div>
              <div style={{ background: "#2A2A2A", borderRadius: 12, padding: "10px 12px", flex: 1, textAlign: "center" }}>
                <p style={{ color: "#7A7A7A", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 3px" }}>Interested</p>
                <p style={{ color: "#fff", fontWeight: 800, fontSize: 17, margin: 0 }}>{selected.participant_count} ppl</p>
              </div>
              {selected.plan_date && (
                <div style={{ background: "#2A2A2A", borderRadius: 12, padding: "10px 12px", flex: 1, textAlign: "center" }}>
                  <p style={{ color: "#7A7A7A", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 3px" }}>When</p>
                  <p style={{ color: "#fff", fontWeight: 700, fontSize: 11, margin: 0, lineHeight: 1.4 }}>{selected.plan_date}</p>
                </div>
              )}
            </div>

            <button
              onClick={() => handlePoolButton(selected)}
              style={{ width: "100%", padding: "15px 16px", borderRadius: 16, background: "#2CC263", color: "#fff", border: "none", fontWeight: 700, fontSize: 16, cursor: "pointer" }}
            >
              Pool Money into This Event →
            </button>
          </div>
        )}

        {/* ── Payment modal ── */}
        {payModal && (
          <div
            style={{ position: "absolute", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.88)", display: "flex", alignItems: "flex-end" }}
            onClick={() => { if (payStep !== "processing") setPayModal(null); }}
          >
            <div
              style={{ width: "100%", background: "#111", borderRadius: "24px 24px 0 0", overflow: "hidden", maxHeight: "90%" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* bunq.me header */}
              <div style={{ background: "linear-gradient(135deg, #1B4D35 0%, #0D3020 100%)", padding: "16px 20px 14px", borderBottom: "1px solid #2CC26325" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ color: "#2CC263", fontWeight: 900, fontSize: 17, letterSpacing: "-0.3px" }}>bunq.me</span>
                  <span style={{ background: "#1A160A", border: "1px solid #80600030", color: "#C8A84B", fontSize: 9, fontWeight: 700, padding: "3px 9px", borderRadius: 999, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                    Demo Preview
                  </span>
                </div>
                {payStep === "confirm" && (
                  <p style={{ color: "#66D490", fontSize: 12, margin: "4px 0 0", opacity: 0.8 }}>Payment request</p>
                )}
              </div>

              {/* Modal body */}
              <div style={{ padding: "20px 20px 32px", overflowY: "auto", maxHeight: "65vh" }}>
                {payStep === "confirm" && (
                  <>
                    <p style={{ color: "#fff", fontWeight: 700, fontSize: 19, margin: "0 0 3px", lineHeight: 1.3 }}>{payModal.title}</p>
                    <p style={{ color: "#7A7A7A", fontSize: 13, margin: "0 0 14px" }}>
                      by {payModal.organiser_name}{payModal.plan_city ? ` · ${payModal.plan_city}` : ""}
                    </p>
                    {payModal.description && (
                      <p style={{ color: "#aaa", fontSize: 13, margin: "0 0 14px", fontStyle: "italic", lineHeight: 1.55 }}>{payModal.description}</p>
                    )}
                    <div style={{ height: 1, background: "#2C2C2E", margin: "0 0 16px" }} />
                    <p style={{ color: "#66D490", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", margin: "0 0 5px" }}>Your contribution</p>
                    <p style={{ color: "#2CC263", fontSize: 38, fontWeight: 900, margin: "0 0 2px", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
                      {formatCents(payModal.target_contribution_cents)}
                    </p>
                    <p style={{ color: "#7A7A7A", fontSize: 12, margin: "0 0 14px" }}>
                      per person · {payModal.participant_count} {payModal.participant_count === 1 ? "person" : "people"} already in
                    </p>
                    {payModal.address && <p style={{ color: "#555", fontSize: 12, margin: "0 0 16px" }}>📍 {payModal.address}</p>}
                    {payModal.plan_date && <p style={{ color: "#555", fontSize: 12, margin: "0 0 16px" }}>🗓 {payModal.plan_date}</p>}
                    <div style={{ height: 1, background: "#2C2C2E", margin: "0 0 14px" }} />
                    <div style={{ background: "#1A160A", border: "1px solid #80600025", borderRadius: 10, padding: "10px 12px", marginBottom: 16 }}>
                      <p style={{ color: "#C8A84B", fontSize: 11, margin: 0, lineHeight: 1.55 }}>
                        ✦ Demo preview — this simulates the real bunq.me payment flow. No actual payment is made.
                      </p>
                    </div>
                    <button
                      onClick={handlePay}
                      style={{ width: "100%", padding: 15, borderRadius: 14, background: "#2CC263", color: "#fff", fontWeight: 700, fontSize: 16, border: "none", cursor: "pointer", marginBottom: 10 }}
                    >
                      Pay {formatCents(payModal.target_contribution_cents)} →
                    </button>
                    <button
                      onClick={() => setPayModal(null)}
                      style={{ width: "100%", padding: 13, borderRadius: 14, background: "transparent", color: "#7A7A7A", fontWeight: 600, fontSize: 14, border: "1px solid #2C2C2E", cursor: "pointer" }}
                    >
                      Cancel
                    </button>
                  </>
                )}

                {payStep === "processing" && (
                  <div style={{ textAlign: "center", padding: "36px 0" }}>
                    <Loader2 className="animate-spin" style={{ width: 36, height: 36, color: "#2CC263", margin: "0 auto 20px" }} />
                    <p style={{ color: "#fff", fontWeight: 600, fontSize: 16, margin: "0 0 6px" }}>Processing payment…</p>
                    <p style={{ color: "#7A7A7A", fontSize: 13, margin: 0 }}>Connecting to bunq.me sandbox…</p>
                  </div>
                )}

                {payStep === "success" && (
                  <div style={{ textAlign: "center", padding: "24px 0 8px" }}>
                    <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#1B4D35", border: "2px solid #2CC263", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
                      <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                        <path d="M5 14L11 20L23 8" stroke="#2CC263" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <p style={{ color: "#fff", fontWeight: 800, fontSize: 22, margin: "0 0 6px" }}>Payment sent! 🎉</p>
                    <p style={{ color: "#7A7A7A", fontSize: 14, margin: "0 0 20px", lineHeight: 1.5 }}>
                      You&apos;ve joined the pool for<br />
                      <span style={{ color: "#fff", fontWeight: 600 }}>{payModal.title}</span>
                    </p>
                    <div style={{ background: "#1B4D35", border: "1px solid #2CC26330", borderRadius: 14, padding: "14px 16px", marginBottom: 20, textAlign: "center" }}>
                      <p style={{ color: "#66D490", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 4px" }}>Contributed</p>
                      <p style={{ color: "#2CC263", fontSize: 28, fontWeight: 900, margin: 0, fontVariantNumeric: "tabular-nums" }}>
                        {formatCents(payModal.target_contribution_cents)}
                      </p>
                    </div>
                    <button
                      onClick={() => { window.location.href = "/pool"; }}
                      style={{ width: "100%", padding: 15, borderRadius: 14, background: "#2CC263", color: "#fff", fontWeight: 700, fontSize: 16, border: "none", cursor: "pointer" }}
                    >
                      Back to Nights Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
