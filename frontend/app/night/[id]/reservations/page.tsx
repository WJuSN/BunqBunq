"use client";

import { use, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Loader2, ChevronLeft, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { api, type Reservation, type NightOut } from "@/lib/api";

const OsmMap = dynamic(() => import("@/components/ui/osm-map"), { ssr: false });

function StatusBadge({ status }: { status: string }) {
  const isGreen = status === "confirmed";
  const isRed = status === "failed" || status === "cancelled";
  return (
    <span
      className="text-[11px] font-semibold px-2.5 py-1 rounded-full flex-shrink-0"
      style={{
        backgroundColor: isGreen ? "#2CC26320" : isRed ? "#E6394620" : "#2A2A2A",
        color: isGreen ? "#2CC263" : isRed ? "#E63946" : "#7A7A7A",
      }}
    >
      {status}
    </span>
  );
}

function BookingLinks({ links }: { links: Reservation["booking_links"] }) {
  if (!links) return null;
  const entries: { label: string; href: string; icon: string }[] = [];
  if (links.opentable) entries.push({ label: "OpenTable", href: links.opentable, icon: "🍽" });
  if (links.thefork)   entries.push({ label: "TheFork",   href: links.thefork,   icon: "🍴" });
  if (links.website)   entries.push({ label: "Website",   href: links.website,   icon: "🌐" });
  if (links.google)    entries.push({ label: "Google",    href: links.google,    icon: "🔍" });
  if (links.maps)      entries.push({ label: "Maps",      href: links.maps,      icon: "📍" });

  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {entries.map((e) => (
        <a
          key={e.label}
          href={e.href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold"
          style={{ backgroundColor: "#2A2A2A", color: "#7A7A7A" }}
        >
          {e.icon} {e.label} ↗
        </a>
      ))}
      {links.phone && (
        <a
          href={`tel:${links.phone}`}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold"
          style={{ backgroundColor: "#2A2A2A", color: "#7A7A7A" }}
        >
          📞 {links.phone}
        </a>
      )}
    </div>
  );
}

function ReservationCard({
  res,
  nightId,
  onUpdate,
}: {
  res: Reservation;
  nightId: string;
  onUpdate: (updated: Reservation) => void;
}) {
  const [showMessage, setShowMessage] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [generatingMsg, setGeneratingMsg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmNum, setConfirmNum] = useState(res.confirmation_number ?? "");
  const [notes, setNotes] = useState(res.notes ?? "");

  async function generateMessage() {
    setGeneratingMsg(true);
    try {
      const result = await api.reservations.generateMessage(nightId, res.id);
      onUpdate(result.reservation);
      setShowMessage(true);
    } finally {
      setGeneratingMsg(false);
    }
  }

  async function copyMessage() {
    if (!res.agent_message) return;
    await navigator.clipboard.writeText(res.agent_message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function markConfirmed() {
    setSaving(true);
    try {
      const updated = await api.reservations.update(nightId, res.id, {
        status: "confirmed",
        confirmation_number: confirmNum || null,
        notes: notes || null,
        booking_method: res.booking_method ?? "manual",
      });
      onUpdate(updated);
      setShowConfirm(false);
    } finally {
      setSaving(false);
    }
  }

  async function markFailed() {
    const updated = await api.reservations.update(nightId, res.id, { status: "failed" });
    onUpdate(updated);
  }

  const isConfirmed = res.status === "confirmed";

  return (
    <div
      className="rounded-2xl p-4"
      style={{
        backgroundColor: "#1C1C1E",
        border: isConfirmed ? "1px solid #2CC26330" : "none",
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-[15px] leading-snug">
            {String.fromCharCode(9312 + (res.event_order - 1))} {res.venue_name}
          </p>
          <p className="text-[#7A7A7A] text-[12px] mt-0.5">
            {[res.reservation_time, res.venue_type, res.address].filter(Boolean).join(" · ")}
          </p>
          {res.confirmation_number && (
            <p className="text-[11px] mt-0.5 font-semibold" style={{ color: "#2CC263" }}>
              ✓ Ref: {res.confirmation_number}
            </p>
          )}
        </div>
        <StatusBadge status={res.status} />
      </div>

      {/* Booking platform links */}
      <BookingLinks links={res.booking_links} />

      <div className="h-px bg-[#2C2C2E] my-3" />

      {/* AI message section */}
      <div>
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider">
            AI Reservation Message
          </p>
          <button
            onClick={() => res.agent_message ? setShowMessage((s) => !s) : generateMessage()}
            disabled={generatingMsg}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold disabled:opacity-40"
            style={{ backgroundColor: "#0D1F3C", color: "#4A8FF5", border: "1px solid #4A8FF530" }}
          >
            {generatingMsg ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : res.agent_message ? (
              showMessage ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
            ) : (
              "✨"
            )}
            {generatingMsg ? "Drafting…" : res.agent_message ? (showMessage ? "Hide" : "Show") : "Draft message"}
          </button>
        </div>

        {showMessage && res.agent_message && (
          <div className="mt-2 rounded-xl p-3 relative" style={{ backgroundColor: "#0D1F3C", border: "1px solid #4A8FF520" }}>
            <p className="text-[12px] leading-relaxed pr-8" style={{ color: "#A8C8FF" }}>
              {res.agent_message}
            </p>
            <button
              onClick={copyMessage}
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: "#1A3060" }}
            >
              {copied
                ? <Check className="w-3.5 h-3.5" style={{ color: "#2CC263" }} />
                : <Copy className="w-3.5 h-3.5 text-[#4A8FF5]" />
              }
            </button>
          </div>
        )}
      </div>

      {/* Confirmation section */}
      {!isConfirmed && (
        <>
          <div className="h-px bg-[#2C2C2E] my-3" />
          <button
            onClick={() => setShowConfirm((s) => !s)}
            className="flex items-center justify-between w-full"
          >
            <span className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider">
              Mark as confirmed
            </span>
            {showConfirm
              ? <ChevronUp className="w-3.5 h-3.5 text-[#555]" />
              : <ChevronDown className="w-3.5 h-3.5 text-[#555]" />
            }
          </button>

          {showConfirm && (
            <div className="mt-3 flex flex-col gap-2">
              <input
                className="wire-input text-[12px]"
                placeholder="Confirmation / reference number (optional)"
                value={confirmNum}
                onChange={(e) => setConfirmNum(e.target.value)}
              />
              <input
                className="wire-input text-[12px]"
                placeholder="Notes (e.g. table for 19:00, outdoor pref.)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className="flex gap-2">
                <button
                  onClick={markConfirmed}
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl text-[13px] font-bold text-white disabled:opacity-40"
                  style={{ backgroundColor: "#2CC263" }}
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "✓ Confirmed"}
                </button>
                <button
                  onClick={markFailed}
                  className="px-4 py-2.5 rounded-xl text-[13px] font-semibold"
                  style={{ backgroundColor: "#2A2A2A", color: "#7A7A7A" }}
                >
                  Not available
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {isConfirmed && res.notes && (
        <p className="text-[12px] text-[#7A7A7A] mt-2 italic">{res.notes}</p>
      )}
    </div>
  );
}

export default function ReservationsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [night, setNight] = useState<NightOut | null>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [n, list] = await Promise.all([
        api.nightOuts.get(id),
        api.reservations.list(id),
      ]);
      setNight(n);
      setReservations(list);
    } catch {
      setError("Could not load reservations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  async function syncFromPlan() {
    setSyncing(true);
    setError("");
    try {
      const list = await api.reservations.sync(id);
      setReservations(list);
    } catch (err: unknown) {
      const apiErr = err as { detail?: string };
      setError(apiErr?.detail ?? "Failed to sync — generate a plan first.");
    } finally {
      setSyncing(false);
    }
  }

  function updateReservation(updated: Reservation) {
    setReservations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }

  const confirmedCount = reservations.filter((r) => r.status === "confirmed").length;
  const allConfirmed = reservations.length > 0 && confirmedCount === reservations.length;

  return (
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <Link href={`/night/${id}`} className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="text-[17px] font-semibold">Reservations</h1>
        {reservations.length > 0 ? (
          <span
            className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
            style={{
              backgroundColor: allConfirmed ? "#2CC26320" : "#2A2A2A",
              color: allConfirmed ? "#2CC263" : "#7A7A7A",
            }}
          >
            {confirmedCount}/{reservations.length}
          </span>
        ) : (
          <div className="w-8" />
        )}
      </header>

      <div className="px-4 pb-8 flex flex-col gap-3">
        {/* Agent bubble */}
        <div
          className="rounded-2xl p-4 self-start max-w-[85%]"
          style={{ background: "#0D1F3C", border: "1px solid #4A8FF530" }}
        >
          <p className="text-[13px] leading-snug" style={{ color: "#A8C8FF" }}>
            {reservations.length > 0
              ? allConfirmed
                ? "All venues booked — you're all set! 🎉"
                : "I've drafted messages you can send to each venue. Tap a booking platform or copy the message."
              : "Once your plan is ready, I'll help you book each venue — platform links, AI messages, and confirmation tracking."
            }
          </p>
        </div>

        {loading && (
          <div className="text-center py-8">
            <Loader2 className="animate-spin mx-auto w-6 h-6" style={{ color: "#2CC263" }} />
          </div>
        )}

        {error && (
          <div className="rounded-2xl p-4" style={{ background: "#2D1500", border: "1px solid #E0780040" }}>
            <p className="text-[13px]" style={{ color: "#E07800" }}>{error}</p>
          </div>
        )}

        {/* Empty state / sync CTA */}
        {!loading && reservations.length === 0 && !error && (
          <div className="bg-[#1C1C1E] rounded-2xl p-6 text-center border border-dashed border-[#2C2C2E]">
            <div className="text-[36px] mb-3">📅</div>
            <p className="text-white font-bold text-[15px] mb-1">No reservations yet</p>
            <p className="text-[13px] text-[#7A7A7A] mb-4 leading-snug">
              {night?.plan_json
                ? "Sync your itinerary to start booking each venue."
                : "Generate a plan first, then come back here to book each stop."}
            </p>
            {night?.plan_json ? (
              <button
                onClick={syncFromPlan}
                disabled={syncing}
                className="px-6 py-3 rounded-xl font-bold text-[14px] text-white disabled:opacity-40"
                style={{ backgroundColor: "#2CC263" }}
              >
                {syncing ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "Set up reservations"}
              </button>
            ) : (
              <Link href={`/night/${id}/plan`}>
                <button className="px-6 py-3 rounded-xl font-bold text-[14px]" style={{ backgroundColor: "#2A2A2A", color: "#4A8FF5" }}>
                  Go to Plan →
                </button>
              </Link>
            )}
          </div>
        )}

        {/* Map of reservation venues */}
        {reservations.length > 0 && (
          <OsmMap
            height={260}
            pins={reservations
              .filter((r) => r.address)
              .sort((a, b) => a.event_order - b.event_order)
              .map((r) => ({
                order: r.event_order,
                name: r.venue_name,
                address: r.address!,
                type: r.venue_type ?? undefined,
              }))}
          />
        )}

        {/* Reservation cards */}
        {reservations.map((res) => (
          <ReservationCard
            key={res.id}
            res={res}
            nightId={id}
            onUpdate={updateReservation}
          />
        ))}

        {/* Re-sync button (shown when reservations exist) */}
        {reservations.length > 0 && (
          <button
            onClick={syncFromPlan}
            disabled={syncing}
            className="py-3 rounded-2xl text-[13px] font-semibold disabled:opacity-40"
            style={{ backgroundColor: "#1C1C1E", color: "#7A7A7A" }}
          >
            {syncing ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "↻ Sync from plan"}
          </button>
        )}

        {/* All confirmed celebration */}
        {allConfirmed && (
          <div
            className="rounded-2xl p-5 text-center"
            style={{ background: "#1B4D35", border: "1px solid #2CC26330" }}
          >
            <div className="text-[32px] mb-2">🎉</div>
            <p className="text-white font-bold text-[18px] mb-1">All venues booked!</p>
            <p className="text-[13px] text-[#7A7A7A]">
              {reservations.length} reservation{reservations.length !== 1 ? "s" : ""} confirmed. Tonight&apos;s on.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
