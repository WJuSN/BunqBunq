"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api, type NightOut } from "@/lib/api";
import { formatCents, formatDate } from "@/lib/utils";
import { WireBox, Pill, WireAvatar } from "@/components/ui/wire";

const STATUS_LABEL: Record<string, string> = {
  draft: "draft",
  collecting: "collecting",
  planning: "planning",
  awaiting_confirm: "awaiting",
  confirmed: "confirmed",
  live: "live",
  settling: "settling",
  done: "done",
};

export default function HomePage() {
  const [nights, setNights] = useState<NightOut[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.nightOuts.list().then(setNights).finally(() => setLoading(false));
  }, []);

  const active = nights.filter((n) => !["done", "draft"].includes(n.status));
  const past = nights.filter((n) => n.status === "done");

  return (
    <main className="flex flex-col flex-1">
      {/* ── Header ── */}
      <div
        className="wire-topbar"
        style={{ borderBottom: "2px solid var(--ink)", padding: "16px 16px 12px" }}
      >
        <span
          style={{
            fontFamily: "var(--font-caveat)",
            fontSize: 22,
            fontWeight: 700,
            color: "var(--ink)",
          }}
        >
          Night Out Pool
        </span>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link href="/bunq">
            <span className="tiny" style={{ cursor: "pointer", color: "var(--ink-2)" }}>
              bunq ↗
            </span>
          </Link>
        </div>
      </div>

      {/* ── Hero ── */}
      <div
        style={{
          background: "var(--accent-soft)",
          borderBottom: "1.8px solid var(--ink)",
          padding: "20px 16px 16px",
        }}
      >
        <h1
          style={{
            fontFamily: "var(--font-caveat)",
            fontSize: 32,
            fontWeight: 700,
            lineHeight: 1.1,
            color: "var(--ink)",
          }}
        >
          Split nights.<br />Not friendships.
        </h1>
        <p className="muted" style={{ marginTop: 6 }}>
          Pool money, plan with AI, settle fairly — powered by Bunq.
        </p>
        <Link href="/create" style={{ display: "block", marginTop: 14 }}>
          <button className="wire-btn primary full" style={{ fontSize: 16 }}>
            + Plan a Night Out
          </button>
        </Link>
      </div>

      {/* ── Content ── */}
      <div className="page-scroll">
        {loading && (
          <div style={{ textAlign: "center", padding: "32px 0" }}>
            <Loader2 className="animate-spin mx-auto" style={{ color: "var(--accent)", width: 28, height: 28 }} />
          </div>
        )}

        {!loading && nights.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>🌙</div>
            <p style={{ fontFamily: "var(--font-caveat)", fontSize: 20, color: "var(--ink-2)" }}>
              No nights yet
            </p>
            <p className="muted" style={{ marginTop: 4 }}>Create your first one above!</p>
          </div>
        )}

        {active.length > 0 && (
          <>
            <div className="tiny" style={{ marginBottom: 2 }}>Active</div>
            {active.map((n, i) => (
              <NightCard key={n.id} night={n} index={i} />
            ))}
          </>
        )}

        {past.length > 0 && (
          <>
            <div className="tiny" style={{ marginTop: 8, marginBottom: 2 }}>
              Past nights
            </div>
            {past.map((n, i) => (
              <NightCard key={n.id} night={n} index={i} past />
            ))}
          </>
        )}
      </div>
    </main>
  );
}

function NightCard({ night: n, index, past }: { night: NightOut; index: number; past?: boolean }) {
  const status = STATUS_LABEL[n.status] ?? n.status;

  return (
    <Link href={`/night/${n.id}`} className="night-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontFamily: "var(--font-caveat)",
              fontSize: 18,
              fontWeight: 700,
              color: "var(--ink)",
              lineHeight: 1.2,
            }}
          >
            {n.title}
          </div>
          <div className="muted" style={{ marginTop: 2 }}>
            by {n.organiser_name} · {formatDate(n.created_at)}
          </div>
        </div>
        <Pill active={n.status === "live"} ok={n.status === "confirmed" || n.status === "done"}>
          {status}
        </Pill>
      </div>

      <div
        style={{
          display: "flex",
          gap: 12,
          marginTop: 10,
          alignItems: "center",
        }}
      >
        {/* Avatars */}
        <div style={{ display: "flex", gap: -4 }}>
          {n.participants.slice(0, 4).map((p, pi) => (
            <WireAvatar
              key={p.id}
              letter={p.name[0]?.toUpperCase() ?? "?"}
              size={24}
              index={pi}
            />
          ))}
          {n.participants.length > 4 && (
            <div
              className="wire-avatar"
              style={{
                width: 24,
                height: 24,
                fontSize: 10,
                background: "var(--paper-2)",
              }}
            >
              +{n.participants.length - 4}
            </div>
          )}
        </div>

        <div style={{ flex: 1, display: "flex", gap: 10 }}>
          <div>
            <span className="eur" style={{ fontSize: 14 }}>
              {formatCents(n.pool_balance_cents)}
            </span>
            <span className="muted"> pool</span>
          </div>
          <div>
            <span className="muted">{n.participants.length} people</span>
          </div>
        </div>

        {!past && (
          <span
            className="tiny"
            style={{ color: "var(--accent)", fontSize: 10 }}
          >
            {formatCents(n.target_contribution_cents)} pp
          </span>
        )}
      </div>
    </Link>
  );
}
