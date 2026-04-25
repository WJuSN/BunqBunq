"use client";

import Link from "next/link";
import {
  ChevronRight,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Scan,
  Smile,
  Menu,
  Search,
} from "lucide-react";
import { accounts, transactions } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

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
      style={{
        background: "conic-gradient(from 0deg,#ff0066,#ff9900,#ffff00,#00ff99,#00aaff,#cc00ff,#ff0066)",
        width: 40, height: 40,
      }}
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

function Amount({ value, blue = false, size = "base" }: { value: number; blue?: boolean; size?: "sm" | "base" | "lg" }) {
  const abs = Math.abs(value);
  const whole = Math.floor(abs).toLocaleString("nl-NL");
  const cents = (abs % 1).toFixed(2).slice(1);
  const sizes = { sm: "text-[13px]", base: "text-[15px]", lg: "text-[22px]" };
  const cSizes = { sm: "text-[8px]", base: "text-[10px]", lg: "text-[13px]" };
  return (
    <span className={cn("font-bold tabular-nums leading-none", sizes[size], blue ? "text-[#4A8FF5]" : "text-white")}>
      {value < 0 ? "-" : ""}€&nbsp;{whole}
      <span className={cn("align-super", cSizes[size])}>{cents}</span>
    </span>
  );
}

const ACTION_BUTTONS = [
  { label: "Pay",       Icon: ArrowUpRight,  border: "#C85000", bg: "linear-gradient(180deg,#1C0A00 0%,#110600 100%)", circle: "#C85000", href: "/pay"       },
  { label: "Request",   Icon: ArrowDownLeft, border: "#1845CC", bg: "linear-gradient(180deg,#060A1E 0%,#030611 100%)", circle: "#1845CC", href: "/request"   },
  { label: "Add Money", Icon: Plus,          border: "#8825CC", bg: "linear-gradient(180deg,#0D0018 0%,#07000F 100%)", circle: "#8825CC", href: "/add-money" },
];

export default function HomeScreen() {
  const mainAccount = accounts[0];

  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-4">
      <div className="h-11" />

      {/* Header */}
      <header className="px-4 flex items-center justify-between h-12 mb-1">
        <Link href="/profile">
          <div className="w-10 h-10 rounded-full overflow-hidden bg-[#2A2A2A] flex items-center justify-center text-[22px] select-none">
            🐜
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
          <div className="w-10 h-10 rounded-full bg-[#2C2C2E] flex items-center justify-center flex-shrink-0">
            <Menu className="w-[18px] h-[18px] text-[#777]" strokeWidth={2} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold text-[14px] leading-snug">You haven&apos;t spent yet this month</p>
            <p className="text-[#7A7A7A] text-[13px] leading-snug mt-0.5">About the same as this time last month</p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#444] flex-shrink-0" strokeWidth={2} />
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

      {/* ── Afterglow Card ────────────────────────────────── */}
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

      {/* ── Night Out Pool Card ─────────────────────────── */}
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

      {/* Bank Accounts */}
      <div className="px-4 mb-5">
        <div className="flex items-baseline justify-between mb-[10px]">
          <h2 className="text-white font-bold text-[17px]">Bank Accounts</h2>
          <Amount value={mainAccount.balance} size="base" />
        </div>
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          <Link href="/bank-account" className="flex items-center gap-3 px-4 pt-4 pb-3 active:bg-[#252525] transition-colors">
            <AccountIcon />
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-[15px] leading-snug">{mainAccount.name}</p>
              <p className="text-[#666] text-[12px] leading-snug font-mono tracking-wide">{mainAccount.iban}</p>
            </div>
            <Amount value={mainAccount.balance} size="base" />
          </Link>
          <div className="mx-4 h-px bg-[#2C2C2E]" />
          <button className="w-full text-left px-4 py-3">
            <span className="text-[#4A8FF5] font-semibold text-[15px]">Add an Extra Bank Account</span>
          </button>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="px-4 mb-5">
        <div className="flex items-center justify-between mb-[10px]">
          <h2 className="text-white font-bold text-[17px]">Recent Transactions</h2>
          <button className="w-8 h-8 flex items-center justify-center">
            <Search className="w-5 h-5 text-white" strokeWidth={1.8} />
          </button>
        </div>
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {transactions.slice(0, 4).map((txn, i, arr) => (
            <div key={txn.id}>
              <div className="flex items-center gap-3 px-4 py-[13px]">
                {txn.type === "bunq" ? (
                  <BunqCircle size={42} />
                ) : (
                  <div className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-xl flex-shrink-0"
                    style={{ backgroundColor: txn.iconBg ?? "#2A2A2A" }}>
                    {txn.emoji}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-[15px] leading-snug truncate">{txn.merchant}</p>
                  <p className="text-[#7A7A7A] text-[13px] leading-snug">{txn.category}</p>
                </div>
                <Amount value={txn.amount} blue={txn.amount > 0} size="base" />
              </div>
              {i < arr.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
            </div>
          ))}
        </div>
      </div>

      {/* Extras */}
      <div className="px-4">
        <h2 className="text-white font-bold text-[17px] mb-[10px]">Extras</h2>
        <div className="flex flex-col gap-3">
          {[
            {
              id: "groceries",
              title: "Win your groceries back!",
              description: "Get a chance to win every time you pay for groceries with your bunq card for the next 12 months",
              iconBg: "#1A3A7A", emoji: "🛒", highlight: null,
            },
            {
              id: "spins",
              title: "Get 100 extra chances to get your groceries for free",
              description: "Invite a friend to bunq, you'll both get 100 extra spins for free groceries",
              iconBg: "#3A1A6A", emoji: "🎡", highlight: "1 left this month",
            },
          ].map((extra) => (
            <div key={extra.id} className="bg-[#1C1C1E] rounded-2xl px-4 py-[14px] flex items-start gap-3">
              <div className="w-12 h-12 rounded-full flex items-center justify-center text-[22px] flex-shrink-0"
                style={{ backgroundColor: extra.iconBg }}>
                {extra.emoji}
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <p className="text-white font-semibold text-[14px] leading-snug">{extra.title}</p>
                <p className="text-[#7A7A7A] text-[13px] leading-snug mt-[3px]">{extra.description}</p>
                {extra.highlight && (
                  <p className="text-[#E07500] text-[13px] font-semibold mt-[4px]">{extra.highlight}</p>
                )}
              </div>
              <ChevronRight className="w-4 h-4 text-[#444] mt-[2px] flex-shrink-0" strokeWidth={2} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
