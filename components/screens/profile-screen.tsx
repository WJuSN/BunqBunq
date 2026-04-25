"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, ChevronRight, Plus } from "lucide-react";
import { currentUser } from "@/lib/mock-data";

const ACCOUNT_MENU = [
  { id: "pro",        iconBg: "#1565C0", emoji: "💎", label: "bunq Pro",   subtitle: "My plan"                          },
  { id: "accounting", iconBg: "#1565C0", emoji: "📋", label: "Accounting", subtitle: "Invoices and Statements"           },
  { id: "settings",   iconBg: "#2A2A2A", emoji: "⚙️",  label: "Settings",   subtitle: "Preferences"                      },
  { id: "support",    iconBg: "#00897B", emoji: "💬", label: "Support",    subtitle: "Available 24/7"                    },
  { id: "archive",    iconBg: "#E65100", emoji: "📦", label: "Archive",    subtitle: "Archived bank accounts and cards" },
];

const NEW_ACCOUNT_TYPES = [
  { id: "joint",    iconBg: "#C62828", emoji: "👥", label: "Joint",    subtitle: "Add a free joint account"    },
  { id: "child",    iconBg: "#F9A825", emoji: "🧒", label: "Child",    subtitle: "Add a free child account"    },
  { id: "business", iconBg: "#1565C0", emoji: "🏢", label: "Business", subtitle: "Add a free business account" },
];

export default function ProfileScreen() {
  const router = useRouter();

  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-8">
      <div className="h-11" />

      {/* Header */}
      <header className="px-4 flex items-center justify-between h-[52px]">
        <button onClick={() => router.back()} className="w-9 h-9 flex items-center justify-center">
          <ArrowLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <button className="w-9 h-9 flex items-center justify-center">
          <Bell className="w-5 h-5 text-white" strokeWidth={1.8} />
        </button>
      </header>

      {/* Forest / green feature */}
      <div className="mx-4 mt-2 mb-5 relative">
        <div
          className="w-full rounded-2xl overflow-hidden flex flex-col items-center justify-center py-6"
          style={{
            background: "linear-gradient(180deg,#0D2010 0%,#0A1A0C 100%)",
            minHeight: 190,
          }}
        >
          {/* Tree illustration placeholder */}
          <div className="text-center mb-1 select-none">
            <div className="text-5xl leading-none">🌲🌳🌲</div>
            <div className="text-4xl leading-none mt-1">🌲🌲🌲🌲</div>
          </div>
        </div>
        {/* Overlay card */}
        <div className="absolute inset-x-4 bottom-3 bg-[#1A1A1A]/95 rounded-xl px-4 py-3">
          <p className="text-white font-bold text-[15px] text-center leading-snug">
            No Trees In Your Forest Yet
          </p>
          <p className="text-[#888] text-[13px] text-center mt-1 leading-snug">
            Start planting trees to offset CO2 as you spend.
          </p>
        </div>
      </div>

      {/* Your Benefits */}
      <div className="px-4 mb-5">
        <h2 className="text-white font-bold text-[17px] mb-3">Your Benefits</h2>
        <div className="grid grid-cols-2 gap-3">
          {[
            { iconBg: "#1565C0", emoji: "🛡", label: "Travel Insurance", status: "Inactive"           },
            { iconBg: "#37474F", emoji: "📱", label: "eSIM",             status: "Phone not supported" },
          ].map((b) => (
            <div key={b.label} className="bg-[#1C1C1E] rounded-2xl p-4 flex flex-col items-center gap-2">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-2xl"
                style={{ backgroundColor: b.iconBg }}
              >
                {b.emoji}
              </div>
              <p className="text-white font-semibold text-[13px] text-center leading-snug">{b.label}</p>
              <p className="text-[#7A7A7A] text-[12px]">{b.status}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Invite Friends */}
      <div className="px-4 mb-5">
        <div className="bg-[#1C1C1E] rounded-2xl px-4 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#1565C0] flex items-center justify-center text-xl flex-shrink-0">
            👥
          </div>
          <div className="flex-1">
            <p className="text-white font-semibold text-[15px]">Invite Friends</p>
            <p className="text-[#7A7A7A] text-[13px]">Earn 1,000 points</p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
        </div>
      </div>

      {/* Your Account */}
      <div className="px-4 mb-5">
        <h2 className="text-white font-bold text-[17px] mb-3">Your Account</h2>
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {/* Profile row */}
          <div className="flex items-center gap-3 px-4 py-4">
            <div className="w-10 h-10 rounded-full bg-[#2A2A2A] flex items-center justify-center text-xl flex-shrink-0">
              🐜
            </div>
            <div className="flex-1">
              <p className="text-white font-semibold text-[15px]">{currentUser.displayName}</p>
              <p className="text-[#7A7A7A] text-[13px]">Personal Information</p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
          </div>
          <div className="mx-4 h-px bg-[#2C2C2E]" />
          {/* bunq Pro row */}
          <div className="flex items-center gap-3 px-4 py-4">
            <div className="w-10 h-10 rounded-full bg-[#1565C0] flex items-center justify-center text-xl flex-shrink-0">
              💎
            </div>
            <div className="flex-1">
              <p className="text-white font-semibold text-[15px]">bunq Pro</p>
              <p className="text-[#7A7A7A] text-[13px]">My plan</p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
          </div>
        </div>
      </div>

      {/* Settings / Support etc */}
      <div className="px-4 mb-5">
        <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
          {ACCOUNT_MENU.map((item, i) => (
            <div key={item.id}>
              <div className="flex items-center gap-3 px-4 py-4">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-xl flex-shrink-0"
                  style={{ backgroundColor: item.iconBg }}
                >
                  {item.emoji}
                </div>
                <div className="flex-1">
                  <p className="text-white font-semibold text-[15px]">{item.label}</p>
                  <p className="text-[#7A7A7A] text-[13px]">{item.subtitle}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
              </div>
              {i < ACCOUNT_MENU.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
            </div>
          ))}
        </div>
      </div>

      {/* bunq Pack */}
      <div className="px-4 mb-5">
        <div className="bg-[#1C1C1E] rounded-2xl p-5">
          <h3 className="text-white font-bold text-[16px] text-center mb-2">bunq Pack</h3>
          <p className="text-[#7A7A7A] text-[13px] text-center leading-snug mb-4">
            Save money with bunq Pack. Add up to three others to your Pack for only €&nbsp;28.99 per month.
          </p>
          <div className="flex justify-center gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-full bg-[#2C2C2E] flex items-center justify-center">
                  <Plus className="w-5 h-5 text-[#4A8FF5]" strokeWidth={2.5} />
                </div>
                <span className="text-[#4A8FF5] text-[13px] font-semibold">Add</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add New Account */}
      <div className="px-4">
        <h2 className="text-white font-bold text-[17px] mb-3">Add New Account</h2>
        <div className="grid grid-cols-3 gap-3">
          {NEW_ACCOUNT_TYPES.map((t) => (
            <div key={t.id} className="bg-[#1C1C1E] rounded-2xl p-3 flex flex-col items-center gap-2">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-xl"
                style={{ backgroundColor: t.iconBg }}
              >
                {t.emoji}
              </div>
              <p className="text-white font-bold text-[13px] text-center">{t.label}</p>
              <p className="text-[#7A7A7A] text-[11px] text-center leading-snug">{t.subtitle}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
