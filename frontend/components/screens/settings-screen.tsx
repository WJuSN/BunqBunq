"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  User,
  Shield,
  Bell,
  Link2,
  Fingerprint,
  Lock,
  Smartphone,
  Moon,
  Globe,
  Info,
} from "lucide-react";
import { settingsGroups } from "@/lib/mock-data";
import { Switch } from "@/components/ui/switch";

type IconComponent = React.FC<{ className?: string; strokeWidth?: number }>;
const ICON_MAP: Record<string, IconComponent> = {
  User:        User        as IconComponent,
  Shield:      Shield      as IconComponent,
  Bell:        Bell        as IconComponent,
  Link:        Link2       as IconComponent,
  Fingerprint: Fingerprint as IconComponent,
  Lock:        Lock        as IconComponent,
  Smartphone:  Smartphone  as IconComponent,
  Moon:        Moon        as IconComponent,
  Globe:       Globe       as IconComponent,
  Info:        Info        as IconComponent,
};

export default function SettingsScreen() {
  const [toggles, setToggles] = useState<Record<string, boolean>>(() => {
    const result: Record<string, boolean> = {};
    settingsGroups.forEach((g) =>
      g.items.forEach((item) => {
        if (item.toggle) result[item.id] = item.toggleDefault ?? false;
      })
    );
    return result;
  });

  return (
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-4">
        <button className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </button>
        <h1 className="text-[17px] font-semibold">Settings</h1>
        <div className="w-8" />
      </header>

      <div className="px-4">
        {settingsGroups.map((group) => (
          <div key={group.title} className="mb-6">
            <h2 className="text-[#7A7A7A] text-[12px] font-semibold uppercase tracking-wider mb-2 px-1">
              {group.title}
            </h2>
            <div className="bg-[#1C1C1E] rounded-2xl overflow-hidden">
              {group.items.map((item, i) => {
                const Icon = ICON_MAP[item.icon];
                return (
                  <div key={item.id}>
                    <div className="flex items-center gap-3 px-4 py-[14px]">
                      <div className="w-9 h-9 rounded-xl bg-[#2A2A2A] flex items-center justify-center flex-shrink-0">
                        {Icon && <Icon className="w-[18px] h-[18px] text-white" strokeWidth={1.8} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-semibold text-[15px]">{item.label}</p>
                        <p className="text-[#7A7A7A] text-[12px] mt-0.5">{item.description}</p>
                      </div>
                      {item.toggle ? (
                        <Switch
                          checked={toggles[item.id] ?? false}
                          onCheckedChange={(val) =>
                            setToggles((t) => ({ ...t, [item.id]: val }))
                          }
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          {item.value && (
                            <span className="text-[#7A7A7A] text-[13px]">{item.value}</span>
                          )}
                          <ChevronRight className="w-4 h-4 text-[#555]" strokeWidth={2} />
                        </div>
                      )}
                    </div>
                    {i < group.items.length - 1 && <div className="mx-4 h-px bg-[#2C2C2E]" />}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        <button
          className="w-full py-[14px] rounded-2xl bg-[#1C1C1E] font-semibold text-[15px]"
          style={{ color: "#E63946" }}
        >
          Log out
        </button>
        <p className="text-center text-[#555] text-[12px] mt-4">bunq v29.4.1</p>
      </div>
    </div>
  );
}
