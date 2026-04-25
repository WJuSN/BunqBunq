"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Copy, Check, ChevronLeft, Trash2, Mic, MicOff } from "lucide-react";
import { api, type NightOut, type Participant } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { WireAvatar } from "@/components/ui/wire";
import { t } from "@/lib/toast";
import { PageTransition } from "@/components/motion/page-transition";
import { FadeList, FadeItem } from "@/components/motion/fade-stagger";

const PARTICIPANT_COLORS: Record<string, string> = {
  confirmed:      "#2CC26330",
  joined:         "#4A8FF530",
  invited:        "#2A2A2A",
  withdrawn:      "#E6394620",
  balance_blocked:"#E0780020",
};

function StatusBadge({ status }: { status: string }) {
  const isGreen  = status === "confirmed" || status === "live";
  const isBlue   = status === "done";
  const isOrange = status === "balance_blocked";
  const isRed    = status === "withdrawn";
  return (
    <span
      className="text-[11px] font-semibold px-2.5 py-1 rounded-full flex-shrink-0"
      style={{
        backgroundColor: isGreen ? "#2CC26320" : isBlue ? "#4A8FF520" : isOrange ? "#E0780020" : isRed ? "#E6394620" : "#2A2A2A",
        color: isGreen ? "#2CC263" : isBlue ? "#4A8FF5" : isOrange ? "#E07800" : isRed ? "#E63946" : "#7A7A7A",
      }}
    >
      {status.replace("_", " ")}
    </span>
  );
}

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
    if (status === "confirmed") t.confirmed(p.name);
    if (status === "withdrawn") t.withdrawn(p.name);
    setBusy(false);
  }

  const color = PARTICIPANT_COLORS[p.status] ?? "#2A2A2A";

  return (
    <div className="flex items-center gap-3 py-3 border-b border-[#2C2C2E] last:border-0">
      <WireAvatar letter={p.name[0]?.toUpperCase() ?? "?"} size={36} color={color} />
      <div className="flex-1 min-w-0">
        <p className="text-white font-semibold text-[15px] leading-snug">{p.name}</p>
        <p className="text-[#7A7A7A] text-[12px]">{formatCents(p.contributed_cents)} contributed</p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={p.status} />
        {busy ? (
          <Loader2 className="animate-spin w-[14px] h-[14px] text-[#555]" />
        ) : (
          <>
            {p.status === "joined" && (
              <button onClick={() => act("confirmed")} className="text-[#4A8FF5] text-[14px] font-bold px-1">✓</button>
            )}
            {(p.status === "joined" || p.status === "confirmed") && (
              <button onClick={() => act("withdrawn")} className="text-[#555] text-[14px] px-1">✕</button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function NightPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [night, setNight] = useState<NightOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [topupNeeded, setTopupNeeded] = useState(false);
  const [spendLoading, setSpendLoading] = useState(false);
  const [spendForm, setSpendForm] = useState({ amount: "", description: "" });
  const [sttActive, setSttActive] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sttRef = useRef<any>(null);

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

  function inviteUrl() {
    return night?.bunq_me_tab_url ?? `${window.location.origin}/join/${id}`;
  }

  async function copyInvite() {
    await navigator.clipboard.writeText(inviteUrl());
    setCopied(true);
    t.copied();
    setTimeout(() => setCopied(false), 2000);
  }

  async function deletePool() {
    if (!window.confirm(`Delete "${night?.title}"? This cannot be undone.`)) return;
    try {
      await api.nightOuts.delete(id);
      router.push("/pool");
    } catch (e: unknown) {
      const detail = (e as { detail?: string })?.detail ?? "Failed to delete pool";
      alert(detail);
    }
  }

  function toggleSTT() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert("Speech recognition not supported in this browser."); return; }

    if (sttActive) {
      sttRef.current?.stop();
      setSttActive(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec: any = new SR();
    rec.lang = "en-US";
    rec.continuous = false;
    rec.interimResults = false;
    sttRef.current = rec;

    rec.onresult = (e: SpeechRecognitionEvent) => {
      const text = e.results[0]?.[0]?.transcript ?? "";
      setSpendForm((f) => ({
        ...f,
        description: f.description ? `${f.description} ${text}` : text,
      }));
      setSttActive(false);
    };
    rec.onerror = () => setSttActive(false);
    rec.onend = () => setSttActive(false);

    rec.start();
    setSttActive(true);
  }

  async function recordSpend(e: React.FormEvent) {
    e.preventDefault();
    if (!spendForm.amount) return;
    setSpendLoading(true);
    const desc = spendForm.description || "Pool spend";
    try {
      await api.nightOuts.spend(id, {
        amount_cents: Math.round(Number(spendForm.amount) * 100),
        description: desc,
      });
      setSpendForm({ amount: "", description: "" });
      load();
      t.spendRecorded(desc);
    } catch {
      t.networkErr();
    } finally {
      setSpendLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-black min-h-full">
        <Loader2 className="animate-spin w-8 h-8" style={{ color: "#2CC263" }} />
      </div>
    );
  }

  if (!night) {
    return (
      <div className="flex-1 flex items-center justify-center bg-black min-h-full">
        <p className="text-[#7A7A7A]">Night not found.</p>
      </div>
    );
  }

  const activeParticipants = night.participants.filter(
    (p) => p.status !== "withdrawn" && p.status !== "balance_blocked"
  );
  const confirmedCount = night.participants.filter((p) => p.status === "confirmed").length;

  return (
    <PageTransition>
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center gap-3 h-12 mb-2">
        <Link href="/pool" className="w-8 h-8 flex items-center justify-center flex-shrink-0">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="flex-1 text-[17px] font-semibold truncate">{night.title}</h1>
        <StatusBadge status={night.status} />
      </header>

      <div className="px-4 pb-8 flex flex-col gap-3">
        {/* Pool balance hero */}
        <div
          className="rounded-2xl p-5 text-center"
          style={{
            background: topupNeeded ? "#2D1500" : "#1B4D35",
            border: `1px solid ${topupNeeded ? "#E0780040" : "#2CC26330"}`,
          }}
        >
          <p
            className="text-[11px] font-semibold uppercase tracking-wider mb-2"
            style={{ color: topupNeeded ? "#E07800" : "#66D490" }}
          >
            {topupNeeded ? "⚠ Pool Low" : "Pool Balance"}
          </p>
          <p
            className="text-[40px] font-black leading-none mb-2 tabular-nums"
            style={{ color: topupNeeded ? "#E07800" : "#2CC263" }}
          >
            {formatCents(night.pool_balance_cents)}
          </p>
          <p className="text-[#7A7A7A] text-[13px]">
            target {formatCents(night.target_contribution_cents)} pp · {activeParticipants.length} people
          </p>
          {topupNeeded && (
            <p className="text-[13px] mt-1" style={{ color: "#E07800" }}>below threshold — time to top up!</p>
          )}
        </div>

        {/* Quick nav */}
        <div className="grid grid-cols-5 gap-2">
          {[
            { href: `/night/${id}/plan`,         emoji: "🗺",  label: "Plan"    },
            { href: `/night/${id}/reservations`, emoji: "📅",  label: "Reserve" },
            { href: `/night/${id}/receipts`,     emoji: "🧾",  label: "Receipts"},
            { href: `/night/${id}/settle`,       emoji: "💸",  label: "Settle"  },
            { href: `/night/${id}/chat`,         emoji: "💬",  label: "Chat"    },
          ].map((item) => (
            <Link key={item.href} href={item.href}>
              <div className="bg-[#1C1C1E] rounded-2xl py-[14px] flex flex-col items-center gap-1 active:bg-[#252525] transition-colors">
                <span className="text-[22px]">{item.emoji}</span>
                <span className="text-[11px] font-semibold text-[#7A7A7A]">{item.label}</span>
              </div>
            </Link>
          ))}
        </div>

        {/* Participants */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider">Roll call</p>
            <span
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: confirmedCount === activeParticipants.length && activeParticipants.length > 0 ? "#2CC26320" : "#2A2A2A",
                color: confirmedCount === activeParticipants.length && activeParticipants.length > 0 ? "#2CC263" : "#7A7A7A",
              }}
            >
              {confirmedCount}/{activeParticipants.length} confirmed
            </span>
          </div>
          {night.participants.length === 0 ? (
            <p className="text-[13px] text-[#7A7A7A]">No participants yet. Share the invite link!</p>
          ) : (
            <FadeList>
            {night.participants.map((p) => (
              <FadeItem key={p.id}>
                <ParticipantRow p={p} nightId={id} onUpdate={load} />
              </FadeItem>
            ))}
            </FadeList>
          )}
        </div>

        {/* Invite link */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider">Invite link</p>
            {night.bunq_me_tab_url && (
              <span
                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: "#2CC26320", color: "#2CC263" }}
              >
                bunq.me
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              readOnly
              value={night.bunq_me_tab_url ?? `${typeof window !== "undefined" ? window.location.origin : ""}/join/${id}`}
              className="wire-input flex-1 text-[12px]"
            />
            <button
              onClick={copyInvite}
              className="bg-[#2A2A2A] rounded-xl px-4 flex-shrink-0 flex items-center justify-center min-h-[48px]"
            >
              {copied ? (
                <Check className="w-4 h-4" style={{ color: "#2CC263" }} />
              ) : (
                <Copy className="w-4 h-4 text-[#7A7A7A]" />
              )}
            </button>
          </div>
          {night.bunq_me_tab_url && (
            <p className="text-[11px] text-[#7A7A7A] mt-2">
              Opens the bunq.me payment page — participants pay, then land on the join form.
            </p>
          )}
        </div>

        {/* Record spend */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-3">Record pool spend</p>
          <form onSubmit={recordSpend} className="flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="€ amount"
                value={spendForm.amount}
                onChange={(e) => setSpendForm((f) => ({ ...f, amount: e.target.value }))}
                className="wire-input w-28"
              />
              <input
                placeholder="Description (e.g. Bar Brouw)"
                value={spendForm.description}
                onChange={(e) => setSpendForm((f) => ({ ...f, description: e.target.value }))}
                className="wire-input flex-1"
              />
            </div>
            {/* STT row */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSTT}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-semibold transition-colors flex-shrink-0"
                style={{
                  backgroundColor: sttActive ? "#E6394620" : "#2A2A2A",
                  color: sttActive ? "#E63946" : "#7A7A7A",
                  border: sttActive ? "1px solid #E6394640" : "1px solid #333",
                }}
              >
                {sttActive ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
                {sttActive ? "Stop" : "Dictate"}
              </button>
              {sttActive && (
                <span className="text-[11px] text-[#E63946] animate-pulse">● Listening…</span>
              )}
            </div>
            <button
              type="submit"
              disabled={spendLoading}
              className="py-3 rounded-xl bg-[#2A2A2A] text-[13px] font-semibold text-white disabled:opacity-40"
            >
              {spendLoading ? <Loader2 className="animate-spin w-4 h-4 mx-auto" /> : "Record spend"}
            </button>
          </form>
        </div>

        {/* Pool summary */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-3">Pool summary</p>
          {[
            { label: "Pool balance",    value: formatCents(night.pool_balance_cents) },
            { label: "Target (all in)", value: formatCents(night.target_contribution_cents * activeParticipants.length) },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between items-center py-2 border-b border-[#2C2C2E] last:border-0">
              <span className="text-[13px] text-[#7A7A7A]">{label}</span>
              <span className="text-[14px] font-bold text-white tabular-nums">{value}</span>
            </div>
          ))}
          <div className="flex justify-between items-center py-2">
            <span className="text-[13px] text-[#7A7A7A]">Threshold X</span>
            <span className="text-[14px] font-bold text-white tabular-nums">{formatCents(night.low_balance_threshold_cents)}</span>
          </div>
          <p className="text-[12px] text-[#7A7A7A] mt-2 leading-snug">
            Pool drops below threshold → top-up prompt sent to all friends.
          </p>
        </div>

        {/* Delete pool */}
        <button
          onClick={deletePool}
          className="w-full py-[14px] rounded-2xl bg-[#1C1C1E] flex items-center justify-center gap-2 font-semibold text-[15px] mt-2"
          style={{ color: "#E63946" }}
        >
          <Trash2 className="w-4 h-4" strokeWidth={2} />
          Delete pool
        </button>
      </div>
    </div>
    </PageTransition>
  );
}
