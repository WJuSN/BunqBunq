"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Copy, Check } from "lucide-react";
import { api, type NightOut, type Participant } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import {
  WireBox, Pill, WireBtn, WireAvatar, WireTopBar, WireInput, WireHr, KV,
} from "@/components/ui/wire";

const PARTICIPANT_COLORS: Record<string, string> = {
  confirmed: "#cfe6df",
  joined: "#e8d8c4",
  invited: "#e8e0c4",
  withdrawn: "#f3d2c4",
  balance_blocked: "#fde3d4",
};

function ParticipantRow({
  p,
  nightId,
  onUpdate,
}: {
  p: Participant;
  nightId: string;
  onUpdate: () => void;
}) {
  const [busy, setBusy] = useState(false);

  async function act(status: string) {
    if (status === "withdrawn" && !window.confirm("Withdraw from this night out?")) return;
    setBusy(true);
    await api.participants.patch(nightId, p.id, { status });
    onUpdate();
    setBusy(false);
  }

  const color = PARTICIPANT_COLORS[p.status] ?? "#e8d8c4";
  const isOut = p.status === "withdrawn" || p.status === "balance_blocked";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        paddingBottom: 8,
        marginBottom: 8,
        borderBottom: "1px solid var(--paper-3)",
      }}
    >
      <WireAvatar letter={p.name[0]?.toUpperCase() ?? "?"} size={32} color={color} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: "var(--ink)" }}>{p.name}</div>
        <div className="muted">{formatCents(p.contributed_cents)} contributed</div>
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <Pill
          active={p.status === "confirmed"}
          ok={p.status === "confirmed"}
          warn={isOut}
        >
          {p.status.replace("_", " ")}
        </Pill>
        {busy ? (
          <Loader2 className="animate-spin" style={{ width: 14, height: 14, color: "var(--ink-3)" }} />
        ) : (
          <>
            {p.status === "joined" && (
              <button
                onClick={() => act("confirmed")}
                className="tiny"
                style={{ color: "var(--accent-2)", cursor: "pointer" }}
              >
                ✓
              </button>
            )}
            {(p.status === "joined" || p.status === "confirmed") && (
              <button
                onClick={() => act("withdrawn")}
                className="tiny"
                style={{ color: "var(--ink-3)", cursor: "pointer" }}
              >
                ✕
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function NightPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [night, setNight] = useState<NightOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [topupNeeded, setTopupNeeded] = useState(false);
  const [spendLoading, setSpendLoading] = useState(false);
  const [spendForm, setSpendForm] = useState({ amount: "", description: "" });

  const load = () => {
    setLoading(true);
    Promise.all([api.nightOuts.get(id), api.nightOuts.topupNeeded(id)])
      .then(([n, topup]) => {
        setNight(n);
        setTopupNeeded(topup.needs_topup);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  async function copyInvite() {
    await navigator.clipboard.writeText(`${window.location.origin}/join/${id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function recordSpend(e: React.FormEvent) {
    e.preventDefault();
    if (!spendForm.amount) return;
    setSpendLoading(true);
    await api.nightOuts.spend(id, {
      amount_cents: Math.round(Number(spendForm.amount) * 100),
      description: spendForm.description || "Pool spend",
    });
    setSpendForm({ amount: "", description: "" });
    load();
    setSpendLoading(false);
  }

  if (loading) {
    return (
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Loader2 className="animate-spin" style={{ width: 32, height: 32, color: "var(--accent)" }} />
      </div>
    );
  }

  if (!night) {
    return <div style={{ padding: 24, textAlign: "center", color: "var(--ink-3)" }}>Night not found.</div>;
  }

  const activeParticipants = night.participants.filter(
    (p) => p.status !== "withdrawn" && p.status !== "balance_blocked"
  );
  const confirmedCount = night.participants.filter((p) => p.status === "confirmed").length;

  return (
    <main className="flex flex-col flex-1">
      <WireTopBar
        title={night.title}
        back={
          <Link href="/" className="tiny" style={{ color: "var(--ink-2)" }}>
            ← home
          </Link>
        }
        right={
          <Pill>{night.status.replace("_", " ")}</Pill>
        }
      />

      <div className="page-scroll">
        {/* Pool balance */}
        <WireBox accent={!topupNeeded} warn={topupNeeded} style={{ textAlign: "center", padding: 16 }}>
          <div className="tiny" style={{ marginBottom: 4 }}>
            {topupNeeded ? "⚠ POOL LOW" : "POOL BALANCE"}
          </div>
          <div className="eur" style={{ fontSize: 36, color: topupNeeded ? "var(--accent)" : "var(--ink)" }}>
            {formatCents(night.pool_balance_cents)}
          </div>
          <div className="muted">
            target {formatCents(night.target_contribution_cents)} pp ·{" "}
            {activeParticipants.length} people
          </div>
          {topupNeeded && (
            <div className="muted" style={{ marginTop: 4, color: "var(--accent)" }}>
              below threshold — time to top up!
            </div>
          )}
        </WireBox>

        {/* Quick nav */}
        <div style={{ display: "flex", gap: 8 }}>
          {[
            { href: `/night/${id}/plan`, label: "🗺 Plan" },
            { href: `/night/${id}/receipts`, label: "🧾 Receipts" },
            { href: `/night/${id}/settle`, label: "💸 Settle" },
            { href: `/night/${id}/chat`, label: "💬 Chat" },
          ].map((item) => (
            <Link key={item.href} href={item.href} style={{ flex: 1 }}>
              <div
                style={{
                  border: "1.5px solid var(--ink)",
                  borderRadius: 10,
                  background: "var(--paper)",
                  padding: "10px 4px",
                  textAlign: "center",
                  fontSize: 11,
                  fontFamily: "var(--font-inter)",
                  fontWeight: 600,
                  cursor: "pointer",
                  color: "var(--ink)",
                }}
              >
                {item.label}
              </div>
            </Link>
          ))}
        </div>

        {/* Roll call / participants */}
        <WireBox>
          <div
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}
          >
            <div className="tiny">ROLL CALL</div>
            <Pill ok={confirmedCount === activeParticipants.length && activeParticipants.length > 0}>
              {confirmedCount}/{activeParticipants.length} confirmed
            </Pill>
          </div>

          {night.participants.length === 0 ? (
            <p className="muted">No participants yet. Share the invite link!</p>
          ) : (
            night.participants.map((p) => (
              <ParticipantRow key={p.id} p={p} nightId={id} onUpdate={load} />
            ))
          )}
        </WireBox>

        {/* Invite link */}
        <WireBox>
          <div className="tiny" style={{ marginBottom: 8 }}>INVITE LINK</div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              readOnly
              value={`${typeof window !== "undefined" ? window.location.origin : ""}/join/${id}`}
              className="wire-input"
              style={{ flex: 1, fontSize: 12 }}
            />
            <button
              onClick={copyInvite}
              className="wire-btn"
              style={{ padding: "8px 14px", flexShrink: 0 }}
            >
              {copied ? (
                <Check style={{ width: 16, height: 16, color: "var(--accent-2)" }} />
              ) : (
                <Copy style={{ width: 16, height: 16 }} />
              )}
            </button>
          </div>
        </WireBox>

        {/* Record spend */}
        <WireBox>
          <div className="tiny" style={{ marginBottom: 8 }}>RECORD POOL SPEND</div>
          <form onSubmit={recordSpend} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="€ amount"
                value={spendForm.amount}
                onChange={(e) => setSpendForm((f) => ({ ...f, amount: e.target.value }))}
                className="wire-input"
                style={{ width: 100 }}
              />
              <input
                placeholder="Description (e.g. Bar Brouw)"
                value={spendForm.description}
                onChange={(e) => setSpendForm((f) => ({ ...f, description: e.target.value }))}
                className="wire-input"
                style={{ flex: 1 }}
              />
            </div>
            <WireBtn type="submit" disabled={spendLoading} small>
              {spendLoading ? (
                <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} />
              ) : (
                "Record spend"
              )}
            </WireBtn>
          </form>
        </WireBox>

        {/* Pool breakdown */}
        <WireBox dashed>
          <div className="tiny" style={{ marginBottom: 6 }}>POOL SUMMARY</div>
          <KV label="Pool balance" value={formatCents(night.pool_balance_cents)} />
          <KV
            label="Target (all in)"
            value={formatCents(
              night.target_contribution_cents * activeParticipants.length
            )}
          />
          <WireHr />
          <KV
            label="Threshold X"
            value={formatCents(night.low_balance_threshold_cents)}
          />
          <p className="muted" style={{ marginTop: 6 }}>
            Pool drops below threshold → top-up prompt sent to all friends.
          </p>
        </WireBox>
      </div>
    </main>
  );
}
