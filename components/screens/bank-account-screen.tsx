"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Settings,
  Smile,
  Link2,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Search,
} from "lucide-react";
import { accounts, transactions, Transaction } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────
   Shared sub-components
───────────────────────────────────────────── */

/** bunq rainbow-gradient logo circle — same as home screen */
function BunqCircle({ size = 42 }: { size?: number }) {
  return (
    <div
      className="flex-shrink-0 rounded-full flex items-center justify-center"
      style={{
        width: size,
        height: size,
        background:
          "linear-gradient(135deg,#e63946 0%,#f4a261 18%,#e9c46a 36%,#2a9d8f 54%,#457b9d 72%,#a8dadc 90%)",
      }}
    >
      <span
        className="font-extrabold text-white"
        style={{ fontSize: size * 0.28, letterSpacing: "-0.3px" }}
      >
        bunq
      </span>
    </div>
  );
}

/** Finn AI button — conic-gradient border ring */
function FinnButton() {
  return (
    <button
      className="flex-shrink-0 rounded-full p-[2px]"
      style={{
        background:
          "conic-gradient(from 0deg,#ff0066,#ff9900,#ffff00,#00ff99,#00aaff,#cc00ff,#ff0066)",
        width: 38,
        height: 38,
      }}
    >
      <div className="w-full h-full rounded-full bg-[#1A1A1A] flex items-center justify-center">
        <Smile className="w-4 h-4 text-white" strokeWidth={1.5} />
      </div>
    </button>
  );
}

/** bunq-style split amount:  € 500  ⁰⁰  */
function Amount({
  value,
  blue = false,
  wholeSize = "text-[54px]",
  centsSize = "text-[28px]",
}: {
  value: number;
  blue?: boolean;
  wholeSize?: string;
  centsSize?: string;
}) {
  const abs = Math.abs(value);
  const whole = Math.floor(abs).toLocaleString("nl-NL");
  const cents = (abs % 1).toFixed(2).slice(1); // ".00"
  return (
    <span
      className={cn("font-bold tabular-nums leading-none", blue ? "text-[#4A8FF5]" : "text-white")}
    >
      <span className={wholeSize}>€&nbsp;{whole}</span>
      <span className={cn(centsSize, "align-super")}>{cents}</span>
    </span>
  );
}

/* ─────────────────────────────────────────────
   Action button config (identical to home)
───────────────────────────────────────────── */
const ACTION_BUTTONS = [
  {
    label: "Pay",
    Icon: ArrowUpRight,
    border: "#C85000",
    bg: "linear-gradient(180deg,#1C0A00 0%,#110600 100%)",
    circle: "#C85000",
  },
  {
    label: "Request",
    Icon: ArrowDownLeft,
    border: "#1845CC",
    bg: "linear-gradient(180deg,#060A1E 0%,#030611 100%)",
    circle: "#1845CC",
  },
  {
    label: "Add money",
    Icon: Plus,
    border: "#8825CC",
    bg: "linear-gradient(180deg,#0D0018 0%,#07000F 100%)",
    circle: "#8825CC",
  },
];

/* ─────────────────────────────────────────────
   Main screen
───────────────────────────────────────────── */
export default function BankAccountScreen() {
  const router = useRouter();
  const account = accounts[0];

  const [searchQuery, setSearchQuery] = useState("");

  // Group transactions by dateGroup label
  const grouped = transactions.reduce<Record<string, Transaction[]>>(
    (acc, txn) => {
      const key = txn.dateGroup;
      if (!acc[key]) acc[key] = [];
      acc[key].push(txn);
      return acc;
    },
    {}
  );

  const filteredGroups = Object.entries(grouped).map(([group, txns]) => ({
    group,
    txns: txns.filter(
      (t) =>
        searchQuery === "" ||
        t.merchant.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.category.toLowerCase().includes(searchQuery.toLowerCase())
    ),
  })).filter(({ txns }) => txns.length > 0);

  return (
    <div className="flex flex-col bg-black min-h-full text-white relative">
      {/* ── Warm ambient gradient background ── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 160% 42% at 50% -4%, rgba(145,58,0,0.60) 0%, rgba(100,38,0,0.28) 44%, transparent 68%)",
        }}
      />

      {/* ── Status-bar spacer ── */}
      <div className="h-11 relative z-10" />

      {/* ── Header ── */}
      <header className="relative z-10 px-4 flex items-center h-[52px] mb-1">
        {/* Back */}
        <button
          onClick={() => router.back()}
          className="w-9 h-9 flex items-center justify-center mr-2"
        >
          <ArrowLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>

        {/* Title – centred between back and right icons */}
        <h1 className="flex-1 text-center text-[17px] font-bold text-white leading-none">
          Bank Account
        </h1>

        {/* Right icons */}
        <div className="flex items-center gap-2">
          <button className="w-9 h-9 flex items-center justify-center">
            <Settings className="w-[22px] h-[22px] text-white" strokeWidth={1.8} />
          </button>
          <FinnButton />
        </div>
      </header>

      {/* ── Large balance ── */}
      <div className="relative z-10 flex justify-center mt-5 mb-5">
        <Amount value={account.balance} wholeSize="text-[54px]" centsSize="text-[28px]" />
      </div>

      {/* ── "Create bunq.me link" pill ── */}
      <div className="relative z-10 flex justify-center mb-6">
        <button className="flex items-center gap-2 px-5 py-[10px] rounded-full bg-[#2A2A2A]">
          <Link2 className="w-4 h-4 text-[#888]" strokeWidth={1.8} />
          <span className="text-[14px] text-[#888] font-medium">
            Create bunq.me link
          </span>
        </button>
      </div>

      {/* ── Three action buttons ── */}
      <div className="relative z-10 px-4 mb-7">
        <div className="flex gap-[10px]">
          {ACTION_BUTTONS.map(({ label, Icon, border, bg, circle }) => (
            <button
              key={label}
              className="flex-1 flex flex-col items-center justify-center gap-[10px] rounded-2xl py-[18px] border-[1.5px] active:opacity-80 transition-opacity"
              style={{ borderColor: border, background: bg }}
            >
              <div
                className="w-[38px] h-[38px] rounded-full flex items-center justify-center"
                style={{ backgroundColor: circle }}
              >
                <Icon className="w-5 h-5 text-white" strokeWidth={2.5} />
              </div>
              <span className="text-white font-bold text-[14px] leading-none">
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* ── IBAN / BIC card ── */}
      <div className="relative z-10 px-4 mb-4">
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {/* IBAN row */}
          <div className="flex items-center justify-between px-4 py-[15px]">
            <span className="text-white text-[15px] font-normal">IBAN</span>
            <span className="text-white text-[14px] font-normal font-mono tracking-wider">
              {account.iban}
            </span>
          </div>
          {/* Separator */}
          <div className="mx-4 h-px bg-[#2C2C2E]" />
          {/* BIC row */}
          <div className="flex items-center justify-between px-4 py-[15px]">
            <span className="text-white text-[15px] font-normal">BIC</span>
            <span className="text-white text-[14px] font-normal font-mono tracking-wider">
              {account.bic}
            </span>
          </div>
        </div>
      </div>

      {/* ── Search bar ── */}
      <div className="relative z-10 px-4 mb-7">
        <div className="bg-[#1C1C1E] rounded-2xl flex items-center gap-3 px-4 py-[14px]">
          <Search className="w-5 h-5 text-[#666] flex-shrink-0" strokeWidth={1.8} />
          <input
            type="text"
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent text-[15px] text-white placeholder-[#555] outline-none"
          />
        </div>
      </div>

      {/* ── Transaction list grouped by date ── */}
      <div className="relative z-10 px-4 pb-8">
        {filteredGroups.length === 0 ? (
          <p className="text-[#555] text-[14px] text-center py-6">
            No transactions found
          </p>
        ) : (
          filteredGroups.map(({ group, txns }) => (
            <div key={group} className="mb-5">
              {/* Date group heading */}
              <h2 className="text-white font-bold text-[17px] mb-3">{group}</h2>

              {/* Transactions card */}
              <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
                {txns.map((txn, i) => (
                  <div key={txn.id}>
                    <div className="flex items-center gap-3 px-4 py-[14px]">
                      {/* Icon */}
                      {txn.type === "bunq" ? (
                        <BunqCircle size={42} />
                      ) : (
                        <div
                          className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-xl flex-shrink-0"
                          style={{ backgroundColor: txn.iconBg ?? "#2A2A2A" }}
                        >
                          {txn.emoji}
                        </div>
                      )}

                      {/* Text */}
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-semibold text-[15px] leading-snug truncate">
                          {txn.merchant}
                        </p>
                        <p className="text-[#7A7A7A] text-[13px] leading-snug">
                          {txn.category}
                        </p>
                      </div>

                      {/* Amount */}
                      <Amount
                        value={txn.amount}
                        blue={txn.amount > 0}
                        wholeSize="text-[17px]"
                        centsSize="text-[11px]"
                      />
                    </div>

                    {i < txns.length - 1 && (
                      <div className="mx-4 h-px bg-[#2C2C2E]" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
