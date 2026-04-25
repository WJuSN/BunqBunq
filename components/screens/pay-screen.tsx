"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { accounts } from "@/lib/mock-data";

function OrangeAccountIcon({ size = 72 }: { size?: number }) {
  const s = size;
  return (
    <div
      className="rounded-full flex-shrink-0 flex items-center justify-center"
      style={{ width: s, height: s, backgroundColor: "#E07800" }}
    >
      <div
        className="rounded-full border-[3px] border-white flex items-center justify-center"
        style={{ width: s * 0.6, height: s * 0.6 }}
      >
        <div
          className="rounded-full border-[2.5px] border-white flex items-center justify-center"
          style={{ width: s * 0.35, height: s * 0.35 }}
        >
          <div className="rounded-full bg-white" style={{ width: s * 0.12, height: s * 0.12 }} />
        </div>
      </div>
    </div>
  );
}

function SplitAmount({ value }: { value: number }) {
  const whole = Math.floor(value).toLocaleString("nl-NL");
  const cents = (value % 1).toFixed(2).slice(1);
  return (
    <span className="text-white font-semibold text-[17px]">
      €&nbsp;{whole}<span className="text-[11px] align-super">{cents}</span>
    </span>
  );
}

export default function PayScreen() {
  const router = useRouter();
  const account = accounts[0];

  return (
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />

      {/* Header */}
      <header className="px-4 flex items-center h-[52px]">
        <button onClick={() => router.back()} className="w-9 h-9 flex items-center justify-center mr-2">
          <ArrowLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-white">Included in Total Amount</h1>
        {/* spacer to balance the back button */}
        <div className="w-9 h-9" />
      </header>

      {/* Account row */}
      <div className="px-5 mt-8">
        <div className="flex items-center gap-4">
          <OrangeAccountIcon size={72} />
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold text-[17px] leading-snug">{account.name}</p>
            <SplitAmount value={account.balance} />
          </div>
          <Check className="w-6 h-6 text-[#4A8FF5] flex-shrink-0" strokeWidth={2.5} />
        </div>
      </div>
    </div>
  );
}
