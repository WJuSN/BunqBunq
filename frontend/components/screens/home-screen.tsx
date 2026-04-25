"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Scan,
  Smile,
  Search,
  Clock,
} from "lucide-react";
import { cn, formatCents } from "@/lib/utils";
import { api, type NightOut, type LedgerEntry } from "@/lib/api";
import { transactions as mockTransactions } from "@/lib/mock-data";
import { useMeme } from "@/components/meme-popup";
import { useUser } from "@/lib/user-context";

type BunqPayment = {
  id: string;
  amount_cents: number;
  currency: string;
  description: string;
  type: string;
  created_at: string;
  counterparty_name: string;
  counterparty_iban: string | null;
};

// ── Types ─────────────────────────────────────────────────────────────────────

type BunqAccount = {
  user_id: number;
  account_id: number;
  iban: string | null;
  balance_str: string;
  balance_cents: number;
  currency: string;
  display_name: string;
};

type PoolTxn = {
  id: string;
  nightId: string;
  nightTitle: string;
  kind: "inflow" | "spend" | "refund" | "topup" | "buffer_pending";
  amount_cents: number;
  description: string;
  created_at: string;
};

// ── Sub-components ─────────────────────────────────────────────────────────────

function BunqCircle({ size = 42 }: { size?: number }) {
  return (
    <div
      className="flex-shrink-0 rounded-full flex items-center justify-center"
      style={{
        width: size, height: size,
        background: "linear-gradient(135deg,#e63946 0%,#f4a261 18%,#e9c46a 36%,#2a9d8f 54%,#457b9d 72%,#a8dadc 90%)",
      }}
    >
      <span className="font-extrabold text-white" style={{ fontSize: size * 0.28, letterSpacing: "-0.3px" }}>
        bunq
      </span>
    </div>
  );
}

function FinnButton() {
  return (
    <button
      className="flex-shrink-0 rounded-full p-[2px]"
      style={{ background: "conic-gradient(from 0deg,#ff0066,#ff9900,#ffff00,#00ff99,#00aaff,#cc00ff,#ff0066)", width: 40, height: 40 }}
    >
      <div className="w-full h-full rounded-full bg-[#1A1A1A] flex items-center justify-center">
        <Smile className="w-5 h-5 text-white" strokeWidth={1.5} />
      </div>
    </button>
  );
}

function AccountIcon() {
  return (
    <div className="w-10 h-10 rounded-full bg-[#2A2A2A] flex items-center justify-center flex-shrink-0">
      <div className="w-[26px] h-[26px] rounded-full border-[2px] border-[#777] flex items-center justify-center">
        <div className="w-[12px] h-[12px] rounded-full border-[1.5px] border-[#777] flex items-center justify-center">
          <div className="w-[4px] h-[4px] rounded-full bg-[#777]" />
        </div>
      </div>
    </div>
  );
}

function fmtCents(cents: number) {
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100).toLocaleString("nl-NL");
  const c = String(abs % 100).padStart(2, "0");
  return { euros, c };
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const TXN_META: Record<PoolTxn["kind"], { emoji: string; bg: string; label: string; amountColor: string }> = {
  inflow:         { emoji: "🌙", bg: "#1B4D35", label: "Paid to pool",     amountColor: "#2CC263" },
  spend:          { emoji: "🍽️", bg: "#3A1010", label: "Pool spend",       amountColor: "#FF453A" },
  refund:         { emoji: "💰", bg: "#1A2E5A", label: "Refund received",  amountColor: "#4A8FF5" },
  topup:          { emoji: "💳", bg: "#1B3A2A", label: "Pool top-up",      amountColor: "#2CC263" },
  buffer_pending: { emoji: "⏳", bg: "#3A2810", label: "Buffer reserved",  amountColor: "#E07500" },
};

const ACTION_BUTTONS = [
  { label: "Pay",       Icon: ArrowUpRight,  border: "#C85000", bg: "linear-gradient(180deg,#1C0A00 0%,#110600 100%)", circle: "#C85000", href: "/pay"       },
  { label: "Request",   Icon: ArrowDownLeft, border: "#1845CC", bg: "linear-gradient(180deg,#060A1E 0%,#030611 100%)", circle: "#1845CC", href: "/request"   },
  { label: "Add Money", Icon: Plus,          border: "#8825CC", bg: "linear-gradient(180deg,#0D0018 0%,#07000F 100%)", circle: "#8825CC", href: "/add-money" },
];

// ── Main screen ────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const [bunqAccounts, setBunqAccounts] = useState<BunqAccount[]>([]);
  const [nightOuts, setNightOuts] = useState<NightOut[]>([]);
  const [poolTxns, setPoolTxns] = useState<PoolTxn[]>([]);
  const [bunqPayments, setBunqPayments] = useState<BunqPayment[]>([]);
  const { showMeme } = useMeme();
  const { user } = useUser();
  const memeTriggered = useRef(false);

  useEffect(() => {
    const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

    // Bunq account balance
    fetch(`${BASE}/api/bunq/accounts`)
      .then(r => r.json())
      .then(d => setBunqAccounts(d.accounts ?? []))
      .catch(() => null);

    // Real Bunq payment history
    fetch(`${BASE}/api/bunq/payments?count=10`)
      .then(r => r.json())
      .then(d => setBunqPayments(d.payments ?? []))
      .catch(() => null);

    // Night outs + ledger entries
    api.nightOuts.list().then(async (nights) => {
      setNightOuts(nights);

      const active = nights.filter(n => ["collecting", "planning", "confirmed", "active"].includes(n.status));
      const allTxns: PoolTxn[] = [];

      await Promise.all(
        active.map(async (night) => {
          // Ledger entries
          try {
            const entries: LedgerEntry[] = await api.nightOuts.ledger(night.id);
            for (const e of entries) {
              const kind: PoolTxn["kind"] =
                e.entry_type === "pool_inflow"  ? "inflow"  :
                e.entry_type === "pool_spend"   ? "spend"   :
                e.entry_type === "pool_refund"  ? "refund"  :
                e.entry_type === "pool_topup"   ? "topup"   : "inflow";
              allTxns.push({
                id: e.id,
                nightId: night.id,
                nightTitle: night.title,
                kind,
                amount_cents: e.amount_cents,
                description: e.description,
                created_at: e.created_at,
              });
            }
          } catch { /* ignore */ }

          // Pending buffer holds (one per participant with a buffer)
          for (const p of night.participants) {
            if (p.pending_buffer_cents > 0 && ["joined", "confirmed"].includes(p.status)) {
              allTxns.push({
                id: `buf_${p.id}`,
                nightId: night.id,
                nightTitle: night.title,
                kind: "buffer_pending",
                amount_cents: p.pending_buffer_cents,
                description: `${p.name} – ${p.buffer_pct}% buffer hold`,
                created_at: new Date(0).toISOString(), // sort to end
              });
            }
          }
        })
      );

      // Sort newest first; buffer_pending rows always at the end
      allTxns.sort((a, b) => {
        if (a.kind === "buffer_pending" && b.kind !== "buffer_pending") return 1;
        if (b.kind === "buffer_pending" && a.kind !== "buffer_pending") return -1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
      setPoolTxns(allTxns);
    }).catch(() => null);
  }, []);

  // ── Meme agent trigger ───────────────────────────────────────────────────────
  // Fires once after boot screen finishes (~4 s). Picks the most relevant
  // financial event from loaded data and fetches a GIF via the meme agent.
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (memeTriggered.current) return;
      memeTriggered.current = true;

      // Build candidate events from whatever data we have
      type Candidate = { type: string; context: Record<string, string> };
      const candidates: Candidate[] = [];

      const acc = bunqAccounts[0];
      if (acc && acc.balance_cents < 5000) {
        candidates.push({ type: "low_balance", context: { balance: formatCents(acc.balance_cents) } });
      }

      const recentIn = bunqPayments.find((p) => p.amount_cents > 0);
      if (recentIn) {
        candidates.push({
          type: "cash_in",
          context: { amount: formatCents(recentIn.amount_cents), from: recentIn.counterparty_name || "someone" },
        });
      }

      const recentOut = bunqPayments.find((p) => p.amount_cents < -1000);
      if (recentOut) {
        candidates.push({
          type: "cash_out",
          context: { amount: formatCents(Math.abs(recentOut.amount_cents)), merchant: recentOut.counterparty_name || "a merchant" },
        });
      }

      const activeNight = nightOuts.find((n) => ["collecting", "planning", "active"].includes(n.status));
      if (activeNight) {
        candidates.push({ type: "night_out", context: { title: activeNight.title } });
      }

      const inflow = poolTxns.find((t) => t.kind === "inflow");
      if (inflow) {
        candidates.push({ type: "pool_inflow", context: { amount: formatCents(inflow.amount_cents), pool: inflow.nightTitle } });
      }

      // Always have a fallback so demos always show something
      if (candidates.length === 0) {
        candidates.push({ type: "night_out", context: {} });
      }

      const pick = candidates[Math.floor(Math.random() * candidates.length)];

      try {
        const result = await api.meme.suggest(pick.type, pick.context);
        showMeme(result);
      } catch {
        // Silently skip if the meme agent is unavailable
      }
    }, 4500); // wait for boot screen to finish

    return () => clearTimeout(timer);
  }, [bunqAccounts, bunqPayments, nightOuts, poolTxns, showMeme]);

  const bunqAcc = bunqAccounts[0];
  const totalPoolBalance = nightOuts.reduce((s, n) => s + n.pool_balance_cents, 0);
  const totalPendingBuffer = nightOuts
    .flatMap(n => n.participants)
    .reduce((s, p) => s + p.pending_buffer_cents, 0);

  const mainIban = bunqAcc?.iban ?? "NL** BUNQ **** **** **";
  const mainBalance = bunqAcc ? bunqAcc.balance_cents : null;

  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-4">
      <div className="h-11" />

      {/* Header */}
      <header className="px-4 flex items-center justify-between h-12 mb-1">
        <Link href="/login" title="Switch user">
          <div
            className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center text-[22px] select-none"
            style={{
              background: user ? `${user.accent}20` : "#2A2A2A",
              border: user ? `1.5px solid ${user.accent}50` : "1.5px solid #333",
            }}
          >
            {user ? user.emoji : "🐜"}
          </div>
        </Link>
        <div className="flex items-center gap-3">
          <button className="w-8 h-8 flex items-center justify-center">
            <Scan className="w-[22px] h-[22px] text-white" strokeWidth={1.6} />
          </button>
          <FinnButton />
        </div>
      </header>

      {/* Title */}
      <div className="px-4 mb-5 mt-1">
        <h1 className="text-[38px] font-black text-white leading-none tracking-[-0.5px]">Home</h1>
      </div>

      {/* Spending summary */}
      <div className="px-4 mb-4">
        <div className="bg-[#1C1C1E] rounded-2xl px-4 py-[14px] flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#2C2C2E] flex items-center justify-center flex-shrink-0 text-[18px]">
            🌙
          </div>
          <div className="flex-1 min-w-0">
            {totalPoolBalance > 0 ? (
              <>
                <p className="text-white font-semibold text-[14px] leading-snug">
                  Pool balance: {formatCents(totalPoolBalance)}
                </p>
                <p className="text-[#7A7A7A] text-[13px] leading-snug mt-0.5">
                  {totalPendingBuffer > 0
                    ? `${formatCents(totalPendingBuffer)} buffer reserved across ${nightOuts.length} night${nightOuts.length !== 1 ? "s" : ""}`
                    : `${nightOuts.length} active night${nightOuts.length !== 1 ? "s" : ""} in progress`}
                </p>
              </>
            ) : (
              <>
                <p className="text-white font-semibold text-[14px] leading-snug">No active pool yet</p>
                <p className="text-[#7A7A7A] text-[13px] leading-snug mt-0.5">Create a night out to start pooling</p>
              </>
            )}
          </div>
          <Link href="/pool">
            <ChevronRight className="w-4 h-4 text-[#444] flex-shrink-0" strokeWidth={2} />
          </Link>
        </div>
      </div>

      {/* Action buttons */}
      <div className="px-4 mb-6">
        <div className="flex gap-[10px]">
          {ACTION_BUTTONS.map(({ label, Icon, border, bg, circle, href }) => (
            <Link
              key={label}
              href={href}
              className="flex-1 flex flex-col items-center justify-center gap-[10px] rounded-2xl py-[18px] border-[1.5px] active:opacity-80 transition-opacity"
              style={{ borderColor: border, background: bg }}
            >
              <div className="w-[38px] h-[38px] rounded-full flex items-center justify-center" style={{ backgroundColor: circle }}>
                <Icon className="w-5 h-5 text-white" strokeWidth={2.5} />
              </div>
              <span className="text-white font-bold text-[14px] leading-none">{label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Afterglow Card */}
      <div className="px-4 mb-4">
        <Link href="/afterglow">
          <div
            className="rounded-2xl p-5 flex items-center gap-4 active:opacity-80 transition-opacity"
            style={{ background: "linear-gradient(135deg, #1a0033 0%, #0a001a 100%)", border: "1px solid #a78bfa30" }}
          >
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl flex-shrink-0"
              style={{ background: "linear-gradient(135deg, #4c1d95, #1e0040)" }}
            >
              ✦
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-bold text-[16px] leading-snug">Afterglow</p>
              <p className="text-[13px] mt-0.5" style={{ color: "#a78bfa" }}>Your year in friends, funds, and questionable decisions.</p>
            </div>
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: "#a78bfa" }}
            >
              <ChevronRight className="w-5 h-5 text-white" strokeWidth={2.5} />
            </div>
          </div>
        </Link>
      </div>

      {/* Night Out Pool Card */}
      <div className="px-4 mb-5">
        <Link href="/pool">
          <div
            className="rounded-2xl p-5 flex items-center gap-4 active:opacity-80 transition-opacity"
            style={{ background: "linear-gradient(135deg, #0D1F3C 0%, #071020 100%)", border: "1px solid #4A8FF530" }}
          >
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl flex-shrink-0"
              style={{ background: "linear-gradient(135deg, #1B4D35, #0D2518)" }}
            >
              🌙
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-bold text-[16px] leading-snug">Night Out Pool</p>
              <p className="text-[#4A8FF5] text-[13px] mt-0.5">Split nights · AI plan · Settle fairly</p>
            </div>
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: "#2CC263" }}
            >
              <ChevronRight className="w-5 h-5 text-white" strokeWidth={2.5} />
            </div>
          </div>
        </Link>
      </div>

      {/* Bank Account */}
      <div className="px-4 mb-5">
        <div className="flex items-baseline justify-between mb-[10px]">
          <h2 className="text-white font-bold text-[17px]">Bank Account</h2>
          {mainBalance !== null && (
            <span className="font-bold text-[15px] tabular-nums text-white">
              €{Math.floor(Math.abs(mainBalance) / 100).toLocaleString("nl-NL")}
              <span className="text-[10px] align-super">,{String(Math.abs(mainBalance) % 100).padStart(2, "0")}</span>
            </span>
          )}
        </div>
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          <Link href="/bank-account" className="flex items-center gap-3 px-4 pt-4 pb-3 active:bg-[#252525] transition-colors">
            <AccountIcon />
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-[15px] leading-snug">
                {bunqAcc ? "Bunq Sandbox Account" : "Bank Account"}
              </p>
              <p className="text-[#666] text-[12px] leading-snug font-mono tracking-wide">
                {mainIban}
              </p>
            </div>
            {mainBalance !== null ? (
              <span className="font-bold text-[15px] tabular-nums text-white">
                €{Math.floor(Math.abs(mainBalance) / 100).toLocaleString("nl-NL")}
                <span className="text-[10px] align-super">,{String(Math.abs(mainBalance) % 100).padStart(2, "0")}</span>
              </span>
            ) : (
              <span className="text-[#444] text-[13px]">—</span>
            )}
          </Link>
          <div className="mx-4 h-px bg-[#2C2C2E]" />
          <button className="w-full text-left px-4 py-3">
            <span className="text-[#4A8FF5] font-semibold text-[15px]">Add an Extra Bank Account</span>
          </button>
        </div>
      </div>

      {/* Pool Transactions */}
      <div className="px-4 mb-5">
        <div className="flex items-center justify-between mb-[10px]">
          <h2 className="text-white font-bold text-[17px]">Pool Activity</h2>
          <button className="w-8 h-8 flex items-center justify-center">
            <Search className="w-5 h-5 text-white" strokeWidth={1.8} />
          </button>
        </div>

        {poolTxns.length === 0 ? (
          <div className="bg-[#1C1C1E] rounded-2xl px-4 py-6 text-center">
            <p className="text-[#7A7A7A] text-[14px]">No pool activity yet</p>
            <p className="text-[#444] text-[12px] mt-1">Join or create a night out to see transactions here</p>
          </div>
        ) : (
          <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
            {poolTxns.slice(0, 6).map((txn, i, arr) => {
              const meta = TXN_META[txn.kind];
              const isPending = txn.kind === "buffer_pending";
              return (
                <div key={txn.id}>
                  <Link href={`/night/${txn.nightId}`} className="flex items-center gap-3 px-4 py-[13px] active:bg-[#252525] transition-colors">
                    <div
                      className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-[18px] flex-shrink-0"
                      style={{ backgroundColor: meta.bg }}
                    >
                      {meta.emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-white font-semibold text-[15px] leading-snug truncate">{txn.nightTitle}</p>
                        {isPending && (
                          <span className="flex-shrink-0 flex items-center gap-[3px] text-[11px] font-semibold px-[6px] py-[1px] rounded-full"
                            style={{ backgroundColor: "#3A2810", color: "#E07500" }}>
                            <Clock className="w-[9px] h-[9px]" />pending
                          </span>
                        )}
                      </div>
                      <p className="text-[#7A7A7A] text-[13px] leading-snug truncate">{txn.description}</p>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <p className="font-bold text-[15px] tabular-nums" style={{ color: meta.amountColor }}>
                        {isPending ? "~" : txn.kind === "spend" ? "−" : "+"}€{Math.floor(txn.amount_cents / 100)}
                        <span className="text-[10px] align-super">,{String(txn.amount_cents % 100).padStart(2, "0")}</span>
                      </p>
                      {!isPending && (
                        <p className="text-[#555] text-[11px]">{timeAgo(txn.created_at)}</p>
                      )}
                    </div>
                  </Link>
                  {i < arr.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
                </div>
              );
            })}
            {poolTxns.length > 6 && (
              <>
                <div className="mx-4 h-px bg-[#2C2C2E]" />
                <Link href="/pool" className="block px-4 py-3 text-center">
                  <span className="text-[#4A8FF5] font-semibold text-[14px]">
                    See all {poolTxns.length} transactions →
                  </span>
                </Link>
              </>
            )}
          </div>
        )}
      </div>

      {/* Buffer summary — only when there are pending buffers */}
      {totalPendingBuffer > 0 && (
        <div className="px-4 mb-5">
          <div
            className="rounded-2xl px-4 py-4"
            style={{ background: "#1C140A", border: "1px solid #E0750030" }}
          >
            <div className="flex items-center gap-3 mb-3">
              <span className="text-[22px]">⏳</span>
              <div>
                <p className="text-white font-semibold text-[14px] leading-snug">Buffer Reserved</p>
                <p className="text-[#7A7A7A] text-[12px]">Held against cost overruns — released at settlement</p>
              </div>
              <span className="ml-auto font-bold text-[15px] tabular-nums" style={{ color: "#E07500" }}>
                ~{formatCents(totalPendingBuffer)}
              </span>
            </div>
            <div className="h-px bg-[#2C1A08] mb-3" />
            {nightOuts.map(night => {
              const nightBuffer = night.participants.reduce((s, p) => s + p.pending_buffer_cents, 0);
              if (nightBuffer === 0) return null;
              const bufPct = night.participants[0]?.buffer_pct ?? 10;
              return (
                <Link key={night.id} href={`/night/${night.id}`}>
                  <div className="flex items-center justify-between py-[6px]">
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-[13px] font-medium truncate">{night.title}</p>
                      <p className="text-[#555] text-[11px]">{bufPct}% of target per person</p>
                    </div>
                    <span className="text-[13px] font-semibold tabular-nums" style={{ color: "#E07500" }}>
                      ~{formatCents(nightBuffer)}
                    </span>
                  </div>
                </Link>
              );
            })}
            <p className="text-[#555] text-[11px] mt-3 leading-relaxed">
              Buffer is not collected — it's a notional hold. Any surplus is refunded at settlement.
            </p>
          </div>
        </div>
      )}

      {/* Recent Transactions — real Bunq payments, fallback to mock */}
      <div className="px-4 mb-5">
        <div className="flex items-center justify-between mb-[10px]">
          <h2 className="text-white font-bold text-[17px]">Recent Transactions</h2>
          <button className="w-8 h-8 flex items-center justify-center">
            <Search className="w-5 h-5 text-white" strokeWidth={1.8} />
          </button>
        </div>
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {bunqPayments.length > 0
            ? bunqPayments.slice(0, 4).map((p, i, arr) => {
                const pos = p.amount_cents >= 0;
                const abs = Math.abs(p.amount_cents);
                return (
                  <div key={p.id}>
                    <div className="flex items-center gap-3 px-4 py-[13px]">
                      <div className="w-[42px] h-[42px] rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background: "linear-gradient(135deg,#e63946 0%,#f4a261 18%,#e9c46a 36%,#2a9d8f 54%,#457b9d 72%,#a8dadc 90%)" }}>
                        <span className="font-extrabold text-white text-[10px]">bunq</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-semibold text-[15px] leading-snug truncate">
                          {p.counterparty_name || p.description || "Payment"}
                        </p>
                        <p className="text-[#7A7A7A] text-[13px] leading-snug truncate">{p.description}</p>
                      </div>
                      <span className={cn("font-bold text-[15px] tabular-nums", pos ? "text-[#4A8FF5]" : "text-white")}>
                        {pos ? "+" : "−"}€{Math.floor(abs / 100).toLocaleString("nl-NL")}
                        <span className="text-[10px] align-super">,{String(abs % 100).padStart(2, "0")}</span>
                      </span>
                    </div>
                    {i < arr.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
                  </div>
                );
              })
            : mockTransactions.slice(0, 4).map((txn, i, arr) => (
                <div key={txn.id}>
                  <div className="flex items-center gap-3 px-4 py-[13px]">
                    <div className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-xl flex-shrink-0"
                      style={{ backgroundColor: txn.iconBg ?? "#2A2A2A" }}>
                      {txn.emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-semibold text-[15px] leading-snug truncate">{txn.merchant}</p>
                      <p className="text-[#7A7A7A] text-[13px] leading-snug">{txn.category}</p>
                    </div>
                    <span className={cn("font-bold text-[15px] tabular-nums", txn.amount > 0 ? "text-[#4A8FF5]" : "text-white")}>
                      {txn.amount < 0 ? "−" : "+"}€{Math.floor(Math.abs(txn.amount)).toLocaleString("nl-NL")}
                      <span className="text-[10px] align-super">,{((Math.abs(txn.amount) % 1) * 100).toFixed(0).padStart(2, "0")}</span>
                    </span>
                  </div>
                  {i < arr.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
                </div>
              ))
          }
        </div>
      </div>

      {/* Extras */}
      <div className="px-4">
        <h2 className="text-white font-bold text-[17px] mb-[10px]">Extras</h2>
        <div className="flex flex-col gap-3">
          {[
            { id: "groceries", title: "Win your groceries back!", description: "Get a chance to win every time you pay for groceries with your bunq card for the next 12 months", iconBg: "#1A3A7A", emoji: "🛒", highlight: null },
            { id: "spins", title: "Get 100 extra chances to get your groceries for free", description: "Invite a friend to bunq, you'll both get 100 extra spins for free groceries", iconBg: "#3A1A6A", emoji: "🎡", highlight: "1 left this month" },
          ].map((extra) => (
            <div key={extra.id} className="bg-[#1C1C1E] rounded-2xl px-4 py-[14px] flex items-start gap-3">
              <div className="w-12 h-12 rounded-full flex items-center justify-center text-[22px] flex-shrink-0" style={{ backgroundColor: extra.iconBg }}>
                {extra.emoji}
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <p className="text-white font-semibold text-[14px] leading-snug">{extra.title}</p>
                <p className="text-[#7A7A7A] text-[13px] leading-snug mt-[3px]">{extra.description}</p>
                {extra.highlight && <p className="text-[#E07500] text-[13px] font-semibold mt-[4px]">{extra.highlight}</p>}
              </div>
              <ChevronRight className="w-4 h-4 text-[#444] mt-[2px] flex-shrink-0" strokeWidth={2} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
