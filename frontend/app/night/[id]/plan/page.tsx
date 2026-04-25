"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ChevronLeft } from "lucide-react";
import { api, type Plan, type PlanEvent } from "@/lib/api";
import { formatCents } from "@/lib/utils";

function EventCard({ event, index }: { event: PlanEvent; index: number }) {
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
          {event.maps_url && (
            <a
              href={event.maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[12px] font-semibold underline mt-1 inline-block"
              style={{ color: "#4A8FF5" }}
            >
              open in maps ↗
            </a>
          )}
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-white font-bold text-[15px] tabular-nums">{formatCents(event.estimated_spend_pp_cents)}</p>
          <p className="text-[#7A7A7A] text-[11px]">pp</p>
        </div>
      </div>
    </div>
  );
}

export default function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ city: "Amsterdam", extra_notes: "" });

  useEffect(() => {
    api.nightOuts
      .getPlan(id)
      .then(({ plan, version }) => {
        setPlan(plan);
        setVersion(version);
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function generatePlan() {
    setGenerating(true);
    setError("");
    try {
      const result = await api.nightOuts.generatePlan(id, form);
      setPlan(result.plan);
      setVersion(result.version);
    } catch (err: unknown) {
      const apiErr = err as { detail?: string };
      setError(apiErr?.detail ?? "Failed to generate plan. Check ANTHROPIC_API_KEY.");
    } finally {
      setGenerating(false);
    }
  }

  return (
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
        {plan && plan.events.length > 0 && (
          <div
            className="rounded-2xl overflow-hidden relative"
            style={{ height: 110, background: "linear-gradient(135deg, #0a0f1a 0%, #0d1829 50%, #0a1220 100%)" }}
          >
            <svg width="100%" height="100%" viewBox="0 0 280 110" style={{ position: "absolute", inset: 0 }}>
              <path
                d="M 30 25 Q 100 40 150 60 T 250 90"
                stroke="#2CC263"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                fill="none"
              />
              {plan.events.slice(0, 3).map((_, i) => {
                const pts = [[30, 25], [150, 60], [250, 90]];
                const [cx, cy] = pts[i] ?? pts[0];
                return (
                  <g key={i}>
                    <circle cx={cx} cy={cy} r="7" fill="#2CC263" stroke="#000" strokeWidth="1.5" />
                    <text x={cx} y={cy + 4} textAnchor="middle" fontSize="8" fill="#fff" fontWeight="700">
                      {i + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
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

            {plan.events.length > 0 && (
              <div className="bg-[#1C1C1E] rounded-2xl p-4">
                <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-1">Itinerary</p>
                {plan.events
                  .sort((a, b) => a.order - b.order)
                  .map((event, i) => (
                    <EventCard key={i} event={event} index={i} />
                  ))}
              </div>
            )}

            {plan.booking_links && plan.booking_links.length > 0 && (
              <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
                <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-3">Booking links</p>
                {plan.booking_links.map((link, i) => (
                  <a
                    key={i}
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-[12px] mb-1.5 break-all"
                    style={{ color: "#4A8FF5" }}
                  >
                    ↗ {link}
                  </a>
                ))}
              </div>
            )}
          </>
        )}

        {/* Generate form */}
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

        <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
          <p className="text-[13px] text-[#7A7A7A] leading-snug">
            Planner reads everyone&apos;s prefs (location + vibes) then picks 3 venues via AI.
            Budget is drawn from the pool.
          </p>
        </div>
      </div>
    </div>
  );
}
