"use client";

import { Smile, ChevronRight } from "lucide-react";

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

export default function CardsScreen() {
  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />

      {/* Header – tab style (no back arrow) */}
      <header className="px-4 flex items-center justify-end h-12 mb-1">
        <FinnButton />
      </header>

      <div className="px-4">
        {/* Page title */}
        <h1 className="text-[38px] font-black text-white leading-none tracking-[-0.5px] mb-5">
          Cards
        </h1>

        {/* Teal promo card */}
        <div className="rounded-2xl p-5 mb-4" style={{ background: "#1B4D35" }}>
          <h2
            className="font-bold text-[18px] text-center mb-2 leading-snug"
            style={{ color: "#66D490" }}
          >
            Get your card instantly
          </h2>
          <p className="text-[13px] text-center leading-snug mb-4" style={{ color: "#66D490" }}>
            For online shopping, car rentals or paying for groceries—we got you covered with the
            right card. You can also personalize it to make it uniquely yours.
          </p>
          <button className="w-full py-[14px] rounded-xl font-bold text-[16px] text-white"
            style={{ backgroundColor: "#2ECC71" }}>
            Get My Card
          </button>
        </div>

        {/* Points / ZeroFX */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-[#1C1C1E] rounded-2xl px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#E65100] flex items-center justify-center text-xl">
                💎
              </div>
              <div>
                <p className="text-white font-semibold text-[14px]">Points</p>
                <p className="text-white text-[13px]">0</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
          </div>
          <div className="bg-[#1C1C1E] rounded-2xl px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#1565C0] flex items-center justify-center text-xl">
                🌐
              </div>
              <div>
                <p className="text-white font-semibold text-[14px]">ZeroFX</p>
                <p className="text-white text-[13px]">€ 0.00</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
          </div>
        </div>

        {/* Add Card placeholder */}
        <div
          className="w-full rounded-3xl flex flex-col items-center justify-center gap-3 mb-4"
          style={{
            border: "2px solid #333",
            minHeight: 200,
          }}
        >
          <span className="text-white text-[36px] font-light">+</span>
          <span className="text-white font-semibold text-[16px]">Add Card</span>
        </div>

        {/* Choose your own PIN */}
        <div className="bg-[#1C1C1E] rounded-2xl px-4 py-4 flex items-start gap-4 mb-3">
          <div className="w-12 h-12 rounded-full bg-[#1565C0] flex items-center justify-center text-2xl flex-shrink-0">
            🔒
          </div>
          <div>
            <p className="text-white font-bold text-[15px] leading-snug">Choose your own PIN</p>
            <p className="text-[#7A7A7A] text-[13px] leading-snug mt-1">
              Your card, your PIN code—so you&apos;ll always remember it
            </p>
          </div>
        </div>

        {/* Personalise it */}
        <div className="bg-[#1C1C1E] rounded-2xl px-4 py-4 flex items-start gap-4">
          <div className="w-12 h-12 rounded-full bg-[#6A1B9A] flex items-center justify-center text-2xl flex-shrink-0">
            🎨
          </div>
          <div>
            <p className="text-white font-bold text-[15px] leading-snug">Personalise it!</p>
            <p className="text-[#7A7A7A] text-[13px] leading-snug mt-1">
              Make your card uniquely yours with a custom design
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
