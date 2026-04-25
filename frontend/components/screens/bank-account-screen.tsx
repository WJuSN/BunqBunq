"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Search, ArrowUpRight, ArrowDownLeft, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, type LedgerEntry, type NightOut } from "@/lib/api";
import { transactions as mockTransactions } from "@/lib/mock-data";

// ── Types ──────────────────────────────────────────────────────────────────────

type BunqAccount = {
  user_id: number;
  account_id: number;
  iban: string | null;
  balance_cents: number;
  currency: string;
  display_name: string;
};

type TxnRow = {
  id: string;
  label: string;
  sub: string;
  amount_cents: number;
  emoji: string;
  iconBg: string;
  isBunq: boolean;
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function Amount({ cents }: { cents: number }) {
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toLocaleString("nl-NL");
  const dec = String(abs % 100).padStart(2, "0");
  return (
    <span className={cn("font-bold tabular-nums text-[15px]", neg ? "text-white" : "text-[#4A8FF5]")}>
      {neg ? "−" : "+"}€{whole}
      <span className="text-[10px] align-super">,{dec}</span>
    </span>
  );
}

function BunqCircle() {
  return (
    <div
      className="w-[42px] h-[42px] rounded-full flex items-center justify-center flex-shrink-0"
      style={{ background: "linear-gradient(135deg,#e63946 0%,#f4a261 18%,#e9c46a 36%,#2a9d8f 54%,#457b9d 72%,#a8dadc 90%)" }}
    >
      <span className="font-extrabold text-white text-[11px] tracking-tight">bunq</span>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function BankAccountScreen() {
  const router = useRouter();
  const [account, setAccount] = useState<BunqAccount | null>(null);
  const [txns, setTxns] = useState<TxnRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      // 1. Fetch real Bunq account
      const accData = await api.bunq.accounts().catch(() => ({ accounts: [] }));
      const acc = accData.accounts[0] ?? null;
      setAccount(acc);

      // 2. Fetch real Bunq payment history
      const payData = await api.bunq.payments(30).catch(() => ({ payments: [] }));
      const bunqRows: TxnRow[] = payData.payments.map(p => ({
        id: p.id,
        label: p.counterparty_name || p.description || "Payment",
        sub: `${p.type ? p.type + " · " : ""}${fmtDate(p.created_at)}`,
        amount_cents: p.amount_cents,
        emoji: "💳",
        iconBg: "#1A1A2A",
        isBunq: true,
      }));

      // 3. Fetch pool ledger entries from active night outs
      const nights = await api.nightOuts.list().catch(() => [] as NightOut[]);
      const active = nights.filter(n => ["collecting", "planning", "confirmed", "active", "live", "settling"].includes(n.status));
      const poolRows: TxnRow[] = [];

      await Promise.all(active.map(async (night) => {
        const entries: LedgerEntry[] = await api.nightOuts.ledger(night.id).catch(() => []);
        for (const e of entries) {
          const isInflow = e.entry_type === "pool_inflow" || e.entry_type === "pool_topup";
          const isRefund = e.entry_type === "pool_refund";
          const isSpend  = e.entry_type === "pool_spend";
          poolRows.push({
            id: e.id,
            label: night.title,
            sub: `${isInflow ? "Pool contribution" : isRefund ? "Refund" : isSpend ? "Pool spend" : e.entry_type} · ${fmtDate(e.created_at)}`,
            amount_cents: isSpend ? -e.amount_cents : e.amount_cents,
            emoji: isInflow ? "🌙" : isRefund ? "💰" : isSpend ? "🍽️" : "💳",
            iconBg: isInflow ? "#1B4D35" : isRefund ? "#1A2E5A" : isSpend ? "#3A1010" : "#2A2A2A",
            isBunq: false,
          });
        }
      }));

      // 4. Merge: real Bunq payments first, then pool entries, then mock fallback if empty
      const merged: TxnRow[] = [
        ...bunqRows,
        ...poolRows.sort((a, b) => b.id.localeCompare(a.id)),
      ];

      if (merged.length === 0) {
        // Fallback to mock transactions so screen isn't blank during demo
        const fallback: TxnRow[] = mockTransactions.map(t => ({
          id: t.id,
          label: t.merchant,
          sub: t.category + (t.date ? " · " + t.date : ""),
          amount_cents: Math.round(t.amount * 100),
          emoji: t.emoji ?? "💳",
          iconBg: t.iconBg ?? "#1A1A2A",
          isBunq: t.type === "bunq",
        }));
        setTxns(fallback);
      } else {
        setTxns(merged);
      }

      setLoading(false);
    }
    load();
  }, []);

  const ibanDisplay = account?.iban ?? "NL** BUNQ **** **** **";
  const balanceCents = account?.balance_cents ?? 0;
  const balanceWhole = Math.floor(Math.abs(balanceCents) / 100).toLocaleString("nl-NL");
  const balanceDec = String(Math.abs(balanceCents) % 100).padStart(2, "0");

  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />

      {/* Header */}
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <button className="w-8 h-8 flex items-center justify-center" onClick={() => router.back()}>
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="text-[17px] font-semibold">
          {account?.display_name || "Bank Account"}
        </h1>
        <button className="w-8 h-8 flex items-center justify-center">
          <Search className="w-5 h-5 text-white" strokeWidth={1.8} />
        </button>
      </header>

      {/* Account card */}
      <div className="px-4 mb-5">
        <div
          className="rounded-3xl p-5"
          style={{ background: "linear-gradient(135deg, #3A1A00 0%, #1A0D00 100%)" }}
        >
          <p className="text-[13px] font-medium mb-1" style={{ color: "#E07800" }}>
            {account ? "Bunq Sandbox Balance" : "Balance"}
          </p>
          {loading ? (
            <div className="flex items-center gap-2 mb-3 h-[48px]">
              <Loader2 className="w-6 h-6 animate-spin" style={{ color: "#E07800" }} />
            </div>
          ) : (
            <div className="flex items-baseline gap-1 mb-3">
              <span className="text-[38px] font-black text-white leading-none">
                €{balanceWhole}
              </span>
              <span className="text-[20px] font-black text-white opacity-60">,{balanceDec}</span>
            </div>
          )}
          <p className="font-mono text-[12px] tracking-wide mb-4" style={{ color: "#E07800" }}>
            {ibanDisplay}
          </p>
          <div className="flex gap-3">
            <Link href="/pay" className="flex-1 rounded-xl py-3 flex items-center justify-center gap-2" style={{ backgroundColor: "#E07800" }}>
              <ArrowUpRight className="w-4 h-4 text-white" strokeWidth={2.5} />
              <span className="text-white font-bold text-[14px]">Pay</span>
            </Link>
            <Link href="/request" className="flex-1 rounded-xl py-3 flex items-center justify-center gap-2 border" style={{ backgroundColor: "#E0780015", borderColor: "#E0780050" }}>
              <ArrowDownLeft className="w-4 h-4" style={{ color: "#E07800" }} strokeWidth={2.5} />
              <span className="font-bold text-[14px]" style={{ color: "#E07800" }}>Request</span>
            </Link>
          </div>
        </div>
      </div>

      {/* BIC / account info row */}
      {account && (
        <div className="px-4 mb-5">
          <div className="bg-[#1C1C1E] rounded-2xl px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[#7A7A7A] text-[12px]">BIC</p>
              <p className="text-white font-mono text-[13px]">BUNQNL2A</p>
            </div>
            <div className="text-right">
              <p className="text-[#7A7A7A] text-[12px]">Account ID</p>
              <p className="text-white font-mono text-[13px]">{account.account_id}</p>
            </div>
            <div className="text-right">
              <p className="text-[#7A7A7A] text-[12px]">Currency</p>
              <p className="text-white text-[13px] font-semibold">{account.currency}</p>
            </div>
          </div>
        </div>
      )}

      {/* Transactions */}
      <div className="px-4">
        <h2 className="text-white font-bold text-[17px] mb-3">Transactions</h2>
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 animate-spin text-[#444]" />
          </div>
        ) : (
          <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
            {txns.map((txn, i) => (
              <div key={txn.id}>
                <div className="flex items-center gap-3 px-4 py-[13px]">
                  {txn.isBunq ? (
                    <BunqCircle />
                  ) : (
                    <div
                      className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-xl flex-shrink-0"
                      style={{ backgroundColor: txn.iconBg }}
                    >
                      {txn.emoji}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold text-[15px] leading-snug truncate">{txn.label}</p>
                    <p className="text-[#7A7A7A] text-[13px] leading-snug truncate">{txn.sub}</p>
                  </div>
                  <Amount cents={txn.amount_cents} />
                </div>
                {i < txns.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
