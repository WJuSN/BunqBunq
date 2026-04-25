"use client";

import { ChevronLeft, Search, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { accounts, transactions } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

function Amount({ value }: { value: number }) {
  const abs = Math.abs(value);
  const whole = Math.floor(abs).toLocaleString("nl-NL");
  const cents = (abs % 1).toFixed(2).slice(1);
  return (
    <span className={cn("font-bold tabular-nums text-[15px]", value < 0 ? "text-white" : "text-[#4A8FF5]")}>
      {value < 0 ? "-" : "+"}€&nbsp;{whole}
      <span className="text-[10px] align-super">{cents}</span>
    </span>
  );
}

function BunqCircle() {
  return (
    <div
      className="w-[42px] h-[42px] rounded-full flex items-center justify-center flex-shrink-0"
      style={{
        background:
          "linear-gradient(135deg,#e63946 0%,#f4a261 18%,#e9c46a 36%,#2a9d8f 54%,#457b9d 72%,#a8dadc 90%)",
      }}
    >
      <span className="font-extrabold text-white text-[11px] tracking-tight">bunq</span>
    </div>
  );
}

export default function BankAccountScreen() {
  const account = accounts[0];
  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <button className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="text-[17px] font-semibold">{account.name}</h1>
        <button className="w-8 h-8 flex items-center justify-center">
          <Search className="w-5 h-5 text-white" strokeWidth={1.8} />
        </button>
      </header>

      <div className="px-4 mb-5">
        <div
          className="rounded-3xl p-5"
          style={{ background: "linear-gradient(135deg, #3A1A00 0%, #1A0D00 100%)" }}
        >
          <p className="text-[13px] font-medium mb-1" style={{ color: "#E07800" }}>Balance</p>
          <div className="flex items-baseline gap-1 mb-3">
            <span className="text-[38px] font-black text-white leading-none">
              €&nbsp;{Math.floor(account.balance).toLocaleString("nl-NL")}
            </span>
            <span className="text-[20px] font-black text-white opacity-60">.00</span>
          </div>
          <p className="font-mono text-[12px] tracking-wide mb-4" style={{ color: "#E07800" }}>
            {account.iban}
          </p>
          <div className="flex gap-3">
            <button
              className="flex-1 rounded-xl py-3 flex items-center justify-center gap-2"
              style={{ backgroundColor: "#E07800" }}
            >
              <ArrowUpRight className="w-4 h-4 text-white" strokeWidth={2.5} />
              <span className="text-white font-bold text-[14px]">Pay</span>
            </button>
            <button
              className="flex-1 rounded-xl py-3 flex items-center justify-center gap-2 border"
              style={{ backgroundColor: "#E0780015", borderColor: "#E0780050" }}
            >
              <ArrowDownLeft className="w-4 h-4" style={{ color: "#E07800" }} strokeWidth={2.5} />
              <span className="font-bold text-[14px]" style={{ color: "#E07800" }}>Request</span>
            </button>
          </div>
        </div>
      </div>

      <div className="px-4">
        <h2 className="text-white font-bold text-[17px] mb-3">Transactions</h2>
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {transactions.map((txn, i) => (
            <div key={txn.id}>
              <div className="flex items-center gap-3 px-4 py-[13px]">
                {txn.type === "bunq" ? (
                  <BunqCircle />
                ) : (
                  <div
                    className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-xl flex-shrink-0"
                    style={{ backgroundColor: txn.iconBg ?? "#2A2A2A" }}
                  >
                    {txn.emoji}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-[15px] leading-snug truncate">{txn.merchant}</p>
                  <p className="text-[#7A7A7A] text-[13px]">{txn.date}</p>
                </div>
                <Amount value={txn.amount} />
              </div>
              {i < transactions.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
