"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { addMoneyMethods } from "@/lib/mock-data";

export default function AddMoneyScreen() {
  const router = useRouter();

  return (
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />

      {/* Header */}
      <header className="px-4 flex items-center h-[52px] mb-1">
        <button onClick={() => router.back()} className="w-9 h-9 flex items-center justify-center mr-2">
          <ArrowLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
      </header>

      {/* Title + subtitle */}
      <div className="px-5 mb-6">
        <h1 className="text-[28px] font-black text-white leading-tight mb-1">Add Money</h1>
        <p className="text-[#888] text-[14px]">Pick a method to add money to your account</p>
      </div>

      {/* Methods list */}
      <div className="px-4 flex flex-col gap-3 pb-8">
        {addMoneyMethods.map((method) => (
          <button
            key={method.id}
            className="bg-[#1C1C1E] rounded-2xl px-4 py-4 flex items-center gap-3 text-left active:opacity-75 transition-opacity"
          >
            {/* Icon */}
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-[20px] font-bold"
              style={{
                backgroundColor: method.iconBg,
                color: method.iconBg === "#FFFFFF" ? "#000" : "#fff",
              }}
            >
              {method.emoji === "G" ? (
                <span className="text-[18px] font-bold text-black">G</span>
              ) : (
                method.emoji
              )}
            </div>

            {/* Text */}
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-[15px] leading-snug">{method.name}</p>
              <p className="text-[#7A7A7A] text-[13px] leading-snug mt-0.5">{method.description}</p>
            </div>

            {/* Fee + arrow */}
            <div className="flex items-center gap-1 flex-shrink-0">
              <span className="text-[#2ECC71] text-[13px] font-semibold">{method.fee}</span>
              <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
