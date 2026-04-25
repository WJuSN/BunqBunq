"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api, type Plan, type PlanEvent } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import {
  WireBox, WireBtn, WireTopBar, WireInput, WireHr, WireBubble,
} from "@/components/ui/wire";

function EventCard({ event, index }: { event: PlanEvent; index: number }) {
  return (
    <div
      style={{
        borderBottom: "1px solid var(--paper-3)",
        paddingBottom: 10,
        marginBottom: 10,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <div
            style={{
              fontFamily: "var(--font-caveat)",
              fontSize: 16,
              fontWeight: 700,
              color: "var(--ink)",
            }}
          >
            {String.fromCharCode(9312 + index)} {event.venue_name}
          </div>
          <div className="muted" style={{ marginTop: 2 }}>
            {event.time} · {event.venue_type} · {event.address}
          </div>
          {event.notes && (
            <div className="muted" style={{ marginTop: 2, fontStyle: "italic" }}>
              {event.notes}
            </div>
          )}
        </div>
        <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 8 }}>
          <div className="eur" style={{ fontSize: 15 }}>
            {formatCents(event.estimated_spend_pp_cents)}
          </div>
          <div className="muted">pp</div>
        </div>
      </div>
      {event.maps_url && (
        <a
          href={event.maps_url}
          target="_blank"
          rel="noopener noreferrer"
          className="tiny"
          style={{
            marginTop: 6,
            display: "inline-block",
            color: "var(--accent-2)",
            textDecoration: "underline",
            cursor: "pointer",
          }}
        >
          open in maps ↗
        </a>
      )}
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
    <main className="flex flex-col flex-1">
      <WireTopBar
        title="Tonight's plan"
        back={
          <Link href={`/night/${id}`} className="tiny" style={{ color: "var(--ink-2)" }}>
            ← back
          </Link>
        }
        right={
          version > 0 ? (
            <span className="tiny" style={{ color: "var(--ink-3)" }}>
              v{version}
            </span>
          ) : null
        }
      />

      <div className="page-scroll">
        {/* Agent intro bubble */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <WireBubble from="agent">
            {plan
              ? `Here's plan A for ${plan.city || form.city}:`
              : "Tell me where, and I'll plan the perfect night out."}
          </WireBubble>
        </div>

        {/* Map sketch (decorative when plan exists) */}
        {plan && plan.events.length > 0 && (
          <div className="map-sketch" style={{ height: 110, borderRadius: 10 }}>
            <svg
              width="100%"
              height="100%"
              viewBox="0 0 280 110"
              style={{ position: "absolute", inset: 0 }}
            >
              <path
                d="M 30 25 Q 100 40 150 60 T 250 90"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                fill="none"
              />
              {plan.events.slice(0, 3).map((_, i) => {
                const pts = [
                  [30, 25],
                  [150, 60],
                  [250, 90],
                ];
                const [cx, cy] = pts[i] ?? pts[0];
                return (
                  <g key={i}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="7"
                      fill="var(--accent)"
                      stroke="var(--ink)"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={cy + 4}
                      textAnchor="middle"
                      fontSize="8"
                      fontFamily="var(--font-caveat)"
                      fill="#fff"
                      fontWeight="700"
                    >
                      {i + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {/* Plan summary */}
        {loading ? (
          <div style={{ textAlign: "center", padding: 24 }}>
            <Loader2 className="animate-spin mx-auto" style={{ width: 24, height: 24, color: "var(--accent)" }} />
          </div>
        ) : plan ? (
          <>
            <WireBox accent>
              <div
                style={{
                  fontFamily: "var(--font-caveat)",
                  fontSize: 20,
                  fontWeight: 700,
                }}
              >
                {plan.title}
              </div>
              <div className="muted">{plan.city}</div>
              {plan.highlights && (
                <p style={{ fontSize: 13, marginTop: 6, color: "var(--ink-2)" }}>
                  {plan.highlights}
                </p>
              )}
              <WireHr />
              <div className="kv">
                <span className="tiny">EST. TOTAL PP</span>
                <span className="eur" style={{ fontSize: 18, color: "var(--accent)" }}>
                  {formatCents(plan.estimated_total_per_person_cents)}
                </span>
              </div>
            </WireBox>

            {plan.events.length > 0 && (
              <WireBox>
                <div className="tiny" style={{ marginBottom: 10 }}>ITINERARY</div>
                {plan.events
                  .sort((a, b) => a.order - b.order)
                  .map((event, i) => (
                    <EventCard key={i} event={event} index={i} />
                  ))}
              </WireBox>
            )}

            {plan.booking_links && plan.booking_links.length > 0 && (
              <WireBox dashed>
                <div className="tiny" style={{ marginBottom: 6 }}>BOOKING LINKS</div>
                {plan.booking_links.map((link, i) => (
                  <a
                    key={i}
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "block",
                      fontSize: 12,
                      color: "var(--accent-2)",
                      marginBottom: 4,
                      wordBreak: "break-all",
                    }}
                  >
                    ↗ {link}
                  </a>
                ))}
              </WireBox>
            )}
          </>
        ) : null}

        {/* Generate form */}
        <WireBox>
          <div className="tiny" style={{ marginBottom: 10 }}>
            {plan ? "REGENERATE PLAN" : "GENERATE PLAN"}
          </div>
          <WireInput
            label="CITY"
            value={form.city}
            onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            placeholder="Amsterdam"
          />
          <div style={{ marginTop: 10 }}>
            <WireInput
              label="EXTRA NOTES"
              value={form.extra_notes}
              onChange={(e) => setForm((f) => ({ ...f, extra_notes: e.target.value }))}
              placeholder="e.g. avoid clubs, prefer outdoor"
            />
          </div>
          {error && (
            <p style={{ color: "var(--accent)", fontSize: 12, marginTop: 6 }}>{error}</p>
          )}
        </WireBox>

        <WireBtn primary full onClick={generatePlan} disabled={generating}>
          {generating ? (
            <>
              <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} />
              Generating plan…
            </>
          ) : (
            <>✨ Generate with AI</>
          )}
        </WireBtn>

        <WireBox dashed>
          <p className="muted">
            Planner reads everyone&apos;s prefs (location + vibes) then picks 3 venues via AI.
            Budget is drawn from the pool.
          </p>
        </WireBox>
      </div>
    </main>
  );
}
