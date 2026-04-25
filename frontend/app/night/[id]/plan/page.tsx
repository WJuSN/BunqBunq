"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ChevronLeft, ThumbsUp, ThumbsDown, ChevronDown, ChevronUp } from "lucide-react";
import { api, type Plan, type PlanEvent } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { t } from "@/lib/toast";
import { PageTransition } from "@/components/motion/page-transition";
import { FadeList, FadeItem } from "@/components/motion/fade-stagger";

type Vote = "up" | "down" | null;

function MapSketch({ events }: { events: PlanEvent[] }) {
  const count = Math.min(events.length, 5);
  if (count === 0) return null;

  const pts: [number, number][] = events.slice(0, count).map((_, i) => {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = 25 + t * 230;
    const y = 80 - t * 55 + Math.sin(t * Math.PI) * 15;
    return [Math.round(x), Math.round(y)];
  });

  const pathD = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ");

  return (
    <div
      className="rounded-2xl overflow-hidden relative"
      style={{ height: 110, background: "linear-gradient(135deg, #0a0f1a 0%, #0d1829 50%, #0a1220 100%)" }}
    >
      <svg width="100%" height="100%" viewBox="0 0 280 110" style={{ position: "absolute", inset: 0 }}>
        <path
          d={pathD}
          stroke="#2CC263"
          strokeWidth="2.5"
          strokeDasharray="5 4"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r="7" fill="#2CC263" stroke="#000" strokeWidth="1.5" />
            <text x={cx} y={cy + 4} textAnchor="middle" fontSize="8" fill="#fff" fontWeight="700">
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function EventCard({
  event,
  index,
  vote,
  onVote,
}: {
  event: PlanEvent;
  index: number;
  vote: Vote;
  onVote: (v: Vote) => void;
}) {
  return (
    <div className="py-3 border-b border-[#2C2C2E] last:border-0">
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-[15px] leading-snug">
            {String.fromCharCode(9312 + index)} {event.venue_name}
          </p>
          <p className="text-[#7A7A7A] text-[12px] mt-0.5">
            {event.time} · {event.venue_type} · {event.address}
          </p>
          {event.notes && (
            <p className="text-[12px] text-[#7A7A7A] mt-0.5 italic">{event.notes}</p>
          )}
          <div className="flex flex-wrap gap-3 mt-1.5 items-center">
            {event.maps_url && (
              <a
                href={event.maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[12px] font-semibold underline"
                style={{ color: "#4A8FF5" }}
              >
                maps ↗
              </a>
            )}
            {event.website && (
              <a
                href={event.website}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[12px] font-semibold underline"
                style={{ color: "#4A8FF5" }}
              >
                website ↗
              </a>
            )}
            {event.phone && (
              <a
                href={`tel:${event.phone}`}
                className="text-[12px]"
                style={{ color: "#7A7A7A" }}
              >
                📞 {event.phone}
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2 flex-shrink-0">
          <div className="text-right">
            <p className="text-white font-bold text-[15px] tabular-nums">{formatCents(event.estimated_spend_pp_cents)}</p>
            <p className="text-[#7A7A7A] text-[11px]">pp</p>
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => onVote(vote === "up" ? null : "up")}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
              style={{
                backgroundColor: vote === "up" ? "#2CC26320" : "#2A2A2A",
                color: vote === "up" ? "#2CC263" : "#555",
              }}
            >
              <ThumbsUp className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
            <button
              onClick={() => onVote(vote === "down" ? null : "down")}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
              style={{
                backgroundColor: vote === "down" ? "#E6394620" : "#2A2A2A",
                color: vote === "down" ? "#E63946" : "#555",
              }}
            >
              <ThumbsDown className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ city: "Amsterdam", extra_notes: "" });
  const [showRegenerate, setShowRegenerate] = useState(false);
  const [votes, setVotes] = useState<Record<number, Vote>>({});

  useEffect(() => {
    api.nightOuts
      .getPlan(id)
      .then(({ plan, version }) => {
        setPlan(plan);
        setVersion(version);
        setShowRegenerate(!plan);
      })
      .finally(() => setLoading(false));
  }, [id]);

  function setVote(index: number, v: Vote) {
    setVotes((prev) => ({ ...prev, [index]: v }));
  }

  async function proceedToReservations() {
    setSyncing(true);
    try {
      await api.reservations.sync(id);
    } catch {
      // Already synced or no plan — navigate anyway
    } finally {
      setSyncing(false);
    }
    router.push(`/night/${id}/reservations`);
  }

  async function generatePlan() {
    setGenerating(true);
    setError("");
    t.planGenerating();
    try {
      const result = await api.nightOuts.generatePlan(id, form);
      setPlan(result.plan);
      setVersion(result.version);
      setShowRegenerate(false);
      setVotes({});
      t.planReady();
    } catch (err: unknown) {
      const apiErr = err as { detail?: string };
      setError(apiErr?.detail ?? "Failed to generate plan. Check ANTHROPIC_API_KEY.");
      t.planFailed();
    } finally {
      setGenerating(false);
    }
  }

  const sortedEvents = plan?.events.slice().sort((a, b) => a.order - b.order) ?? [];
  const upvotes = Object.values(votes).filter((v) => v === "up").length;
  const downvotes = Object.values(votes).filter((v) => v === "down").length;

  return (
    <PageTransition>
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <Link href={`/night/${id}`} className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="text-[17px] font-semibold">Tonight&apos;s plan</h1>
        {version > 0 ? (
          <span className="text-[11px] font-semibold text-[#7A7A7A]">v{version}</span>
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
            {plan
              ? `Here's plan A for ${plan.city || form.city}:`
              : "Tell me where, and I'll plan the perfect night out."}
          </p>
        </div>

        {/* Map sketch */}
        {plan && sortedEvents.length > 0 && (
          <MapSketch events={sortedEvents} />
        )}

        {/* Plan loading */}
        {loading && (
          <div className="text-center py-8">
            <Loader2 className="animate-spin mx-auto w-6 h-6" style={{ color: "#2CC263" }} />
          </div>
        )}

        {/* Plan content */}
        {!loading && plan && (
          <>
            <div
              className="rounded-2xl p-4"
              style={{ background: "#1B4D35", border: "1px solid #2CC26330" }}
            >
              <p className="text-white font-black text-[20px] leading-snug">{plan.title}</p>
              <p className="text-[13px] mt-0.5" style={{ color: "#66D490" }}>{plan.city}</p>
              {plan.highlights && (
                <p className="text-[13px] text-[#7A7A7A] mt-2 leading-snug">{plan.highlights}</p>
              )}
              <div className="h-px bg-[#2CC26330] my-3" />
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider">Est. total pp</span>
                <span className="text-[22px] font-black tabular-nums" style={{ color: "#2CC263" }}>
                  {formatCents(plan.estimated_total_per_person_cents)}
                </span>
              </div>
            </div>

            {/* Itinerary with voting */}
            {sortedEvents.length > 0 && (
              <div className="bg-[#1C1C1E] rounded-2xl p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider">Itinerary</p>
                  {(upvotes > 0 || downvotes > 0) && (
                    <div className="flex gap-2 text-[11px]">
                      {upvotes > 0 && <span style={{ color: "#2CC263" }}>👍 {upvotes}</span>}
                      {downvotes > 0 && <span style={{ color: "#E63946" }}>👎 {downvotes}</span>}
                    </div>
                  )}
                </div>
                <FadeList>
                {sortedEvents.map((event, i) => (
                  <FadeItem key={i}>
                  <EventCard
                    event={event}
                    index={i}
                    vote={votes[i] ?? null}
                    onVote={(v) => setVote(i, v)}
                  />
                  </FadeItem>
                ))}
                </FadeList>
              </div>
            )}

            {/* Proceed to reservations */}
            <button
              onClick={proceedToReservations}
              disabled={syncing}
              className="w-full py-[16px] rounded-2xl font-bold text-[16px] text-white disabled:opacity-40 active:scale-[0.97] transition-transform flex items-center justify-center gap-2"
              style={{ backgroundColor: "#4A8FF5" }}
            >
              {syncing ? (
                <><Loader2 className="animate-spin w-5 h-5" /> Setting up reservations…</>
              ) : (
                "📅 Book venues →"
              )}
            </button>

            {/* Regenerate toggle */}
            <button
              onClick={() => setShowRegenerate((s) => !s)}
              className="flex items-center justify-between w-full bg-[#1C1C1E] rounded-2xl px-4 py-3"
            >
              <span className="text-[13px] font-semibold text-[#7A7A7A]">Regenerate plan</span>
              {showRegenerate
                ? <ChevronUp className="w-4 h-4 text-[#555]" />
                : <ChevronDown className="w-4 h-4 text-[#555]" />
              }
            </button>
          </>
        )}

        {/* Generate / Regenerate form */}
        {(!plan || showRegenerate) && !loading && (
          <>
            <div className="bg-[#1C1C1E] rounded-2xl p-4">
              <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-4">
                {plan ? "Regenerate plan" : "Generate plan"}
              </p>
              <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">City</label>
              <input
                className="wire-input mb-3"
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder="Amsterdam"
              />
              <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">Extra notes</label>
              <input
                className="wire-input"
                value={form.extra_notes}
                onChange={(e) => setForm((f) => ({ ...f, extra_notes: e.target.value }))}
                placeholder="e.g. avoid clubs, prefer outdoor"
              />
              {error && <p className="text-[12px] mt-2" style={{ color: "#E07800" }}>{error}</p>}
            </div>

            <button
              onClick={generatePlan}
              disabled={generating}
              className="w-full py-[16px] rounded-2xl font-bold text-[16px] text-white disabled:opacity-40 active:scale-[0.97] transition-transform flex items-center justify-center gap-2"
              style={{ backgroundColor: "#2CC263" }}
            >
              {generating ? (
                <>
                  <Loader2 className="animate-spin w-5 h-5" />
                  Generating plan…
                </>
              ) : (
                "✨ Generate with AI"
              )}
            </button>

            {!plan && (
              <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
                <p className="text-[13px] text-[#7A7A7A] leading-snug">
                  Planner reads everyone&apos;s prefs (location + vibes) then picks 3 venues via AI.
                  Budget is drawn from the pool.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
    </PageTransition>
  );
}
