"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";

const MENU_ITEMS = [
  { id: "subscriptions", label: "Subscriptions",  description: "bunq Pro",      emoji: "⭐", bg: "#1A1A2E" },
  { id: "referral",      label: "Invite Friends", description: "Get rewards",   emoji: "🎁", bg: "#1B3A1A" },
  { id: "support",       label: "Support",        description: "Get help",      emoji: "💬", bg: "#1A2A3A" },
  { id: "settings",      label: "Settings",       description: "Preferences",   emoji: "⚙️", bg: "#2A1A1A", href: "/settings" },
];

export default function ProfileScreen() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("bunq User");
  const [iban, setIban] = useState<string | null>(null);

  useEffect(() => {
    api.bunq.accounts()
      .then(d => {
        const acc = d.accounts[0];
        if (acc) {
          if (acc.display_name) setDisplayName(acc.display_name);
          if (acc.iban) setIban(acc.iban);
        }
      })
      .catch(() => null);
  }, []);

  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <button className="w-8 h-8 flex items-center justify-center" onClick={() => router.back()}>
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="text-[17px] font-semibold">Profile</h1>
        <div className="w-8" />
      </header>

      <div className="px-4 mb-5">
        <div
          className="rounded-3xl p-5"
          style={{ background: "linear-gradient(135deg, #1B4D35 0%, #0D2518 100%)" }}
        >
          <div className="flex items-center gap-4 mb-5">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center text-[28px] flex-shrink-0 border-2"
              style={{ backgroundColor: "#2CC26320", borderColor: "#2CC26340" }}
            >
              🐜
            </div>
            <div>
              <p className="text-white font-bold text-[20px] leading-snug">{displayName}</p>
              {iban && (
                <p className="font-mono text-[11px] mt-0.5 tracking-wide" style={{ color: "#66D490" }}>{iban}</p>
              )}
            </div>
          </div>
          <div
            className="rounded-xl px-4 py-3 flex items-center justify-between"
            style={{ backgroundColor: "#2CC26315" }}
          >
            <div>
              <p className="text-[12px] font-medium" style={{ color: "#66D490" }}>Current plan</p>
              <p className="text-white font-bold text-[16px]">bunq Pro</p>
            </div>
            <button className="rounded-xl px-4 py-2" style={{ backgroundColor: "#2CC263" }}>
              <span className="text-white font-bold text-[13px]">Upgrade</span>
            </button>
          </div>
        </div>
      </div>

      <div className="px-4">
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {MENU_ITEMS.map((item, i) => (
            <div key={item.id}>
              <Link
                href={item.href ?? "#"}
                className="flex items-center gap-3 px-4 py-[14px] active:bg-[#252525] transition-colors"
              >
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-xl flex-shrink-0"
                  style={{ backgroundColor: item.bg }}
                >
                  {item.emoji}
                </div>
                <div className="flex-1">
                  <p className="text-white font-semibold text-[15px]">{item.label}</p>
                  <p className="text-[#7A7A7A] text-[12px] mt-0.5">{item.description}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
              </Link>
              {i < MENU_ITEMS.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
            </div>
          ))}
        </div>

        <button className="w-full py-[14px] rounded-2xl bg-[#1C1C1E] font-semibold text-[15px] mt-4" style={{ color: "#E63946" }}>
          Log out
        </button>
      </div>
    </div>
  );
}
