"use client";

import { useState } from "react";
import { Smile, Search } from "lucide-react";
import { cryptoAssets } from "@/lib/mock-data";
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

const TABS = ["Favorites", "Portfolio", "Winners", "Losers", "New"];

export default function CryptoScreen() {
  const [activeTab, setActiveTab] = useState("Favorites");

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
          Crypto
        </h1>

        {/* Teal promo card */}
        <div className="rounded-2xl p-5 mb-4" style={{ background: "#1B4D35" }}>
          <h2 className="font-bold text-[18px] text-center mb-2 leading-snug" style={{ color: "#66D490" }}>
            Buy your first crypto
          </h2>
          <p className="text-[13px] text-center leading-snug mb-4" style={{ color: "#66D490" }}>
            Get started with as little as €1.
          </p>
          <button
            className="w-full py-[14px] rounded-xl font-bold text-[16px] text-white"
            style={{ backgroundColor: "#2ECC71" }}
          >
            Buy Crypto
          </button>
        </div>

        {/* Search */}
        <div className="bg-[#1C1C1E] rounded-2xl flex items-center gap-3 px-4 py-[14px] mb-4">
          <Search className="w-5 h-5 text-[#666]" strokeWidth={1.8} />
          <span className="text-[#555] text-[15px]">Search</span>
        </div>

        {/* Info card */}
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden mb-5">
          <div className="flex items-start gap-3 px-4 py-4">
            <div className="w-12 h-12 rounded-full bg-[#0D1B2A] flex items-center justify-center text-2xl flex-shrink-0">
              🪙
            </div>
            <div className="flex-1">
              <p className="text-white font-semibold text-[15px] leading-snug">
                Start buying crypto today
              </p>
              <p className="text-[#7A7A7A] text-[13px] leading-snug mt-0.5">
                Buy and sell crypto in a few taps, right here in the bunq app!
              </p>
            </div>
          </div>
          <div className="mx-4 h-px bg-[#2C2C2E]" />
          <button className="w-full py-3">
            <span className="text-[#4A8FF5] font-semibold text-[15px]">Get Started</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-1 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "flex-shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold transition-colors",
                activeTab === tab
                  ? "bg-[#2A2A2A] text-white"
                  : "text-[#666]"
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Crypto list */}
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden mt-1">
          {cryptoAssets.map((asset, i) => (
            <div key={asset.symbol}>
              <div className="flex items-center gap-3 px-4 py-[14px]">
                <div
                  className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-white font-bold text-[18px] flex-shrink-0"
                  style={{ backgroundColor: asset.iconBg }}
                >
                  {asset.letter}
                </div>
                <div className="flex-1">
                  <p className="text-white font-semibold text-[15px]">{asset.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-white font-semibold text-[15px]">
                    € {asset.price.toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <p className={cn("text-[13px] font-semibold flex items-center justify-end gap-0.5",
                    asset.change < 0 ? "text-[#FF4444]" : "text-[#2ECC71]")}>
                    {asset.change < 0 ? "▼" : "▲"} {Math.abs(asset.change).toFixed(2)}%
                  </p>
                </div>
              </div>
              {i < cryptoAssets.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
