"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

const RECENT_CONTACTS = [
  { id: "r1", name: "Sarah",  emoji: "👩",    bg: "#E91E63" },
  { id: "r2", name: "Marc",   emoji: "👨",    bg: "#1565C0" },
  { id: "r3", name: "Lisa",   emoji: "👩‍🦰", bg: "#6A1B9A" },
  { id: "r4", name: "Tom",    emoji: "🧑",    bg: "#E65100" },
];

export default function PayScreen() {
  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-4">
        <button className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="text-[17px] font-semibold">Pay</h1>
        <div className="w-8" />
      </header>

      <div className="px-4">
        <div className="bg-[#1C1C1E] rounded-2xl flex items-center gap-3 px-4 py-[14px] mb-5">
          <span className="text-[#555] text-[15px]">Pay to name, IBAN, email…</span>
        </div>

        <h2 className="text-white font-bold text-[17px] mb-3">Recent</h2>
        <div className="flex gap-5 overflow-x-auto no-scrollbar mb-6 pb-1">
          {RECENT_CONTACTS.map((c) => (
            <div key={c.id} className="flex flex-col items-center gap-2 flex-shrink-0">
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center text-2xl"
                style={{ backgroundColor: c.bg }}
              >
                {c.emoji}
              </div>
              <span className="text-white text-[12px] font-medium">{c.name}</span>
            </div>
          ))}
        </div>

        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {RECENT_CONTACTS.map((c, i) => (
            <div key={c.id}>
              <div className="flex items-center gap-3 px-4 py-[14px]">
                <div
                  className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-xl flex-shrink-0"
                  style={{ backgroundColor: c.bg }}
                >
                  {c.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-[15px]">{c.name}</p>
                  <p className="text-[#7A7A7A] text-[13px]">bunq account</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
              </div>
              {i < RECENT_CONTACTS.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
