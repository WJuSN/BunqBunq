"use client";

import { Smile } from "lucide-react";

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

export default function SavingsScreen() {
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
          Savings
        </h1>

        {/* Teal promo card */}
        <div className="rounded-2xl p-5 mb-4" style={{ background: "#1B4D35" }}>
          <h2 className="font-bold text-[18px] text-center mb-2 leading-snug" style={{ color: "#66D490" }}>
            Start earning 2.01% interest
          </h2>
          <p className="text-[13px] text-center leading-snug mb-4" style={{ color: "#66D490" }}>
            Deposit savings in your account to start earning interest. Your money is insured up to
            €100,000 by the Dutch Deposit Guarantee Scheme (DGS)
          </p>
          <button
            className="w-full py-[14px] rounded-xl font-bold text-[16px] text-white"
            style={{ backgroundColor: "#2ECC71" }}
          >
            Deposit Savings
          </button>
        </div>

        {/* Deposit / Withdraw */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <button className="bg-[#1C1C1E] border border-[#333] rounded-2xl py-[14px] flex items-center justify-center gap-2">
            <span className="text-white text-[18px]">+</span>
            <span className="text-white font-semibold text-[15px]">Deposit</span>
          </button>
          <button className="bg-[#1C1C1E] border border-[#333] rounded-2xl py-[14px] flex items-center justify-center gap-2">
            <span className="text-white text-[16px]">↓</span>
            <span className="text-white font-semibold text-[15px]">Withdraw</span>
          </button>
        </div>

        {/* Savings Accounts section */}
        <h2 className="text-white font-bold text-[17px] mb-3">Savings Accounts</h2>
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          <div className="flex items-start gap-4 px-4 py-4">
            {/* Piggy bank illustration */}
            <div className="w-12 h-12 rounded-full bg-[#1C1C1E] flex items-center justify-center text-3xl flex-shrink-0">
              🐷
            </div>
            <div className="flex-1">
              <p className="text-white font-semibold text-[15px] leading-snug">
                Add your first Savings Account
              </p>
              <p className="text-[#7A7A7A] text-[13px] leading-snug mt-0.5">
                Add your first Savings Account in just a tap!
              </p>
            </div>
          </div>
          <div className="mx-4 h-px bg-[#2C2C2E]" />
          <button className="w-full text-left px-4 py-3">
            <span className="text-[#4A8FF5] font-semibold text-[15px]">Add a Savings Account</span>
          </button>
        </div>
      </div>
    </div>
  );
}
