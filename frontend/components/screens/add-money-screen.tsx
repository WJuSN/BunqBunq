"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMoneyMethods } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export default function AddMoneyScreen() {
  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-4">
        <button className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="text-[17px] font-semibold">Add Money</h1>
        <div className="w-8" />
      </header>

      <div className="px-4">
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {addMoneyMethods.map((method, i) => (
            <div key={method.id}>
              <div className="flex items-center gap-3 px-4 py-[14px]">
                <div
                  className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-lg font-bold flex-shrink-0"
                  style={{ backgroundColor: method.iconBg, color: method.emoji === "G" ? "#4285F4" : undefined }}
                >
                  {method.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-[15px]">{method.name}</p>
                  <p className="text-[#7A7A7A] text-[12px] mt-0.5 leading-snug">{method.description}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span
                    className={cn(
                      "text-[12px] font-semibold",
                      method.fee === "Free" ? "text-[#2CC263]" : "text-[#7A7A7A]"
                    )}
                  >
                    {method.fee}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
                </div>
              </div>
              {i < addMoneyMethods.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
