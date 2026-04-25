"use client";

import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";

export default function RequestScreen() {
  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-4">
        <button className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="text-[17px] font-semibold">Request</h1>
        <div className="w-8" />
      </header>

      <div className="px-4 flex flex-col items-center">
        <div className="mt-8 mb-8 flex items-baseline gap-1">
          <span className="text-[20px] text-[#7A7A7A] font-bold">€</span>
          <span className="text-[64px] font-black text-white leading-none">0</span>
          <span className="text-[32px] font-black text-[#555] leading-none">.00</span>
        </div>

        <div className="w-full bg-[#1C1C1E] rounded-2xl px-4 py-[14px] mb-4">
          <span className="text-[#555] text-[15px]">Add a description</span>
        </div>

        <div className="w-full bg-[#1C1C1E] rounded-2xl flex items-center justify-between px-4 py-[14px] mb-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#E07800] flex items-center justify-center text-sm">
              💳
            </div>
            <span className="text-white font-semibold text-[15px]">Bank Account</span>
          </div>
          <ChevronDown className="w-4 h-4 text-[#555]" strokeWidth={2} />
        </div>

        <div className="w-full mb-6">
          <p className="text-[#7A7A7A] text-[12px] text-center mb-3">Share your request via</p>
          <div className="bg-[#1C1C1E] rounded-2xl px-4 py-[14px] flex items-center justify-between">
            <span className="text-[#4A8FF5] font-semibold text-[15px]">bunq.me/a.matthews</span>
            <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
          </div>
        </div>

        <button
          className="w-full py-[16px] rounded-2xl font-bold text-[16px] text-white"
          style={{ backgroundColor: "#1845CC" }}
        >
          Request Money
        </button>
      </div>
    </div>
  );
}
