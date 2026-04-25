"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, Share } from "lucide-react";
import { accounts } from "@/lib/mock-data";

function OrangeAccountIcon({ size = 48 }: { size?: number }) {
  return (
    <div
      className="rounded-full flex-shrink-0 flex items-center justify-center"
      style={{ width: size, height: size, backgroundColor: "#E07800" }}
    >
      <div
        className="rounded-full border-[2.5px] border-white flex items-center justify-center"
        style={{ width: size * 0.62, height: size * 0.62 }}
      >
        <div
          className="rounded-full border-[2px] border-white flex items-center justify-center"
          style={{ width: size * 0.36, height: size * 0.36 }}
        >
          <div className="rounded-full bg-white" style={{ width: size * 0.13, height: size * 0.13 }} />
        </div>
      </div>
    </div>
  );
}

export default function RequestScreen() {
  const router = useRouter();
  const account = accounts[0];

  return (
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />

      {/* Header */}
      <header className="px-4 flex items-center h-[52px]">
        <button onClick={() => router.back()} className="w-9 h-9 flex items-center justify-center">
          <ArrowLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-white">New Payment</h1>
        <button className="w-9 h-9 flex items-center justify-center">
          <Share className="w-5 h-5 text-white" strokeWidth={1.8} />
        </button>
      </header>

      {/* Amount – vertically centred in remaining space */}
      <div className="flex-1 flex items-center justify-center">
        <div className="flex items-baseline gap-0">
          <span className="text-[52px] font-light text-[#4A4A4A]">€&nbsp;</span>
          {/* Orange blinking cursor */}
          <span
            className="inline-block w-[2.5px] bg-[#E07800] self-stretch mx-[2px] animate-pulse"
            style={{ minHeight: "52px" }}
          />
          <span className="text-[52px] font-light text-[#4A4A4A]">0</span>
          <span className="text-[32px] font-light text-[#4A4A4A]">.00</span>
        </div>
      </div>

      {/* Bottom section */}
      <div className="px-4 pb-8 space-y-4">
        {/* CHOOSE CURRENCY */}
        <p className="text-center text-[13px] font-bold text-[#E07800] tracking-widest uppercase">
          Choose Currency
        </p>

        {/* From account card */}
        <div className="bg-[#1C1C1E] rounded-2xl px-4 py-4 flex items-center justify-between">
          <div>
            <p className="text-white font-semibold text-[15px]">From</p>
            <p className="text-[#7A7A7A] text-[13px]">{account.name}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-white font-semibold text-[15px]">
              €&nbsp;{account.balance.toFixed(2).replace(".", ".")
                .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
            </span>
            <OrangeAccountIcon size={48} />
          </div>
        </div>

        {/* CHOOSE RECIPIENT */}
        <p className="text-center text-[15px] font-semibold text-white tracking-widest uppercase">
          Choose Recipient
        </p>
      </div>
    </div>
  );
}
