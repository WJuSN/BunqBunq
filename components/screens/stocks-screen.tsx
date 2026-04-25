"use client";

import { Smile, Search, ChevronRight, Info } from "lucide-react";
import { popularStocks } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

function FinnButton() {
  return (
    <button
      className="flex-shrink-0 rounded-full p-[2px]"
      style={{
        background: "conic-gradient(from 0deg,#ff0066,#ff9900,#ffff00,#00ff99,#00aaff,#cc00ff,#ff0066)",
        width: 38, height: 38,
      }}
    >
      <div className="w-full h-full rounded-full bg-[#1A1A1A] flex items-center justify-center">
        <Smile className="w-4 h-4 text-white" strokeWidth={1.5} />
      </div>
    </button>
  );
}

function SplitPrice({ value }: { value: number }) {
  const [whole, dec] = value.toFixed(2).split(".");
  return (
    <span className="text-white font-bold text-[22px] leading-none">
      €&nbsp;{whole}<span className="text-[13px] align-super">.{dec}</span>
    </span>
  );
}

export default function StocksScreen() {
  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />

      {/* Header */}
      <header className="px-4 flex items-center justify-end h-12 mb-1">
        <FinnButton />
      </header>

      <div className="px-4">
        {/* Title */}
        <h1 className="text-[38px] font-black text-white leading-none tracking-[-0.5px] mb-5">
          Stocks
        </h1>

        {/* Teal promo card */}
        <div className="rounded-2xl p-5 mb-4" style={{ background: "#1B4D35" }}>
          <h2 className="font-bold text-[18px] text-center mb-2 leading-snug" style={{ color: "#66D490" }}>
            Buy your first stocks
          </h2>
          <p className="text-[13px] text-center leading-snug mb-4" style={{ color: "#66D490" }}>
            Get started with as little as €10 and enjoy no fees for the first 3 months
          </p>
          <button
            className="w-full py-[14px] rounded-xl font-bold text-[16px] text-white"
            style={{ backgroundColor: "#2ECC71" }}
          >
            Buy Stocks
          </button>
        </div>

        {/* Search bar */}
        <div className="bg-[#1C1C1E] rounded-2xl flex items-center gap-3 px-4 py-[14px] mb-5">
          <Search className="w-5 h-5 text-[#666]" strokeWidth={1.8} />
          <span className="text-[#555] text-[15px]">Search Stocks and ETFs</span>
        </div>

        {/* Portfolio heading */}
        <h2 className="text-white font-bold text-[17px] mb-3">Portfolio</h2>

        {/* Portfolio promo */}
        <div className="bg-[#1C1C1E] rounded-2xl px-4 py-4 flex items-center gap-3 mb-5">
          <div className="w-12 h-12 rounded-full bg-[#0D1B2A] flex items-center justify-center text-2xl flex-shrink-0">
            🌌
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold text-[15px] leading-snug">
              Start investing from just €10
            </p>
            <p className="text-[#7A7A7A] text-[13px] leading-snug mt-0.5">
              Limited time offer: pay zero fees for your first 3 months of investing. Get started today!
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#555] flex-shrink-0" strokeWidth={2} />
        </div>

        {/* Popular stocks */}
        <div className="flex items-center gap-2 mb-3">
          <h2 className="text-white font-bold text-[17px]">Popular stocks</h2>
          <Info className="w-4 h-4 text-[#4A8FF5]" strokeWidth={2} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {popularStocks.map((s) => (
            <div key={s.symbol} className="bg-[#1C1C1E] rounded-2xl p-4">
              <div className="flex items-start justify-between mb-3">
                <p className="text-white font-semibold text-[15px]">{s.name}</p>
                <span className="text-xl">{s.emoji}</span>
              </div>
              <p className={cn("text-[13px] font-semibold flex items-center gap-1 mb-1",
                s.change < 0 ? "text-[#FF4444]" : "text-[#2ECC71]")}>
                {s.change < 0 ? "▼" : "▲"} {Math.abs(s.change).toFixed(2)}%
              </p>
              <SplitPrice value={s.price} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
