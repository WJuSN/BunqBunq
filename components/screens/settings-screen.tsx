"use client";

import { useState } from "react";
import {
  User,
  Shield,
  Bell,
  Link,
  Fingerprint,
  Lock,
  Smartphone,
  Moon,
  Globe,
  Info,
  ChevronRight,
  LogOut,
  Camera,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { currentUser, settingsGroups } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

// Map icon string → Lucide component
const iconMap: Record<string, React.FC<{ className?: string; strokeWidth?: number }>> = {
  User,
  Shield,
  Bell,
  Link,
  Fingerprint,
  Lock,
  Smartphone,
  Moon,
  Globe,
  Info,
};

export default function SettingsScreen() {
  const [toggles, setToggles] = useState<Record<string, boolean>>(() => {
    const defaults: Record<string, boolean> = {};
    settingsGroups.forEach((g) =>
      g.items.forEach((item) => {
        if (item.toggle) defaults[item.id] = item.toggleDefault ?? false;
      })
    );
    return defaults;
  });

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F5F7]">
      {/* ── Header ── */}
      <header className="sticky top-0 z-30 bg-[#F5F5F7] px-5 pt-12 pb-3">
        <div className="max-w-sm mx-auto">
          <h1 className="text-2xl font-extrabold text-gray-900">Settings</h1>
        </div>
      </header>

      <div className="px-5 max-w-sm mx-auto w-full space-y-5 pb-8">
        {/* ── Profile card ── */}
        <div className="bg-white rounded-3xl p-5 shadow-[0_1px_6px_rgba(0,0,0,0.07)]">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center text-white text-lg font-extrabold shadow"
                style={{
                  background: "linear-gradient(135deg,#2CC263,#1DA34A)",
                }}
              >
                {currentUser.avatarInitials}
              </div>
              {/* Edit overlay */}
              <button className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-gray-900 rounded-full flex items-center justify-center shadow">
                <Camera className="w-2.5 h-2.5 text-white" strokeWidth={2} />
              </button>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-gray-900 text-base leading-tight">
                {currentUser.name}
              </p>
              <p className="text-sm text-gray-400 truncate">{currentUser.email}</p>
              <span className="inline-flex items-center mt-1.5 text-[10px] font-semibold text-[#2CC263] bg-[#2CC263]/10 rounded-full px-2 py-0.5">
                {currentUser.plan}
              </span>
            </div>
            <ChevronRight
              className="w-4 h-4 text-gray-300 flex-shrink-0"
              strokeWidth={2}
            />
          </div>
        </div>

        {/* ── Settings groups ── */}
        {settingsGroups.map((group) => (
          <div key={group.title}>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 px-1">
              {group.title}
            </p>
            <div className="bg-white rounded-2xl overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
              {group.items.map((item, i) => {
                const IconComp = iconMap[item.icon] ?? Info;
                return (
                  <div key={item.id}>
                    <div className="flex items-center gap-3.5 px-4 py-3.5">
                      {/* Icon bubble */}
                      <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0">
                        <IconComp
                          className="w-4 h-4 text-gray-600"
                          strokeWidth={1.8}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 leading-snug">
                          {item.label}
                        </p>
                        <p className="text-xs text-gray-400 leading-snug">
                          {item.value ? (
                            <span className="text-[#2CC263] font-medium">
                              {item.value}
                            </span>
                          ) : (
                            item.description
                          )}
                        </p>
                      </div>

                      {item.toggle ? (
                        <Switch
                          checked={toggles[item.id] ?? false}
                          onCheckedChange={(val) =>
                            setToggles((prev) => ({ ...prev, [item.id]: val }))
                          }
                        />
                      ) : (
                        <ChevronRight
                          className="w-4 h-4 text-gray-300 flex-shrink-0"
                          strokeWidth={2}
                        />
                      )}
                    </div>
                    {i < group.items.length - 1 && (
                      <div className="mx-4 h-px bg-gray-50" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* ── Danger zone ── */}
        <div>
          <div className="bg-white rounded-2xl overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
            <button className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-red-50 transition-colors group">
              <div className="w-9 h-9 rounded-xl bg-red-50 group-hover:bg-red-100 flex items-center justify-center flex-shrink-0 transition-colors">
                <LogOut className="w-4 h-4 text-red-500" strokeWidth={1.8} />
              </div>
              <span className="text-sm font-semibold text-red-500">
                Sign out
              </span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-[11px] text-gray-300 pb-2">
          bunq B.V. · Version 29.4.1 · Amsterdam
        </p>
      </div>
    </div>
  );
}
