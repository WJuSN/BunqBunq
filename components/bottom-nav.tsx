"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/* ── Custom SVG icons to match bunq's bottom-nav shapes ── */

function HomeIcon({ active }: { active: boolean }) {
  const c = active ? "#4A8FF5" : "#666";
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      {/* filled house when active, outline when not */}
      <path
        d="M3 10.5L12 3l9 7.5V21a1 1 0 01-1 1H5a1 1 0 01-1-1V10.5z"
        fill={active ? c : "none"}
        stroke={c}
        strokeWidth={active ? 0 : 1.8}
        strokeLinejoin="round"
      />
      {/* door */}
      <rect
        x="9" y="14" width="6" height="8"
        rx="1"
        fill={active ? "white" : "none"}
        stroke={active ? "none" : c}
        strokeWidth={1.8}
      />
    </svg>
  );
}

function CardsIcon({ active }: { active: boolean }) {
  const c = active ? "#4A8FF5" : "#666";
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="5" width="18" height="14" rx="2" stroke={c} strokeWidth={1.8} />
      <line x1="3" y1="10" x2="21" y2="10" stroke={c} strokeWidth={1.8} />
      <rect x="6" y="13" width="4" height="2.5" rx="0.5" fill={c} />
    </svg>
  );
}

function SavingsIcon({ active }: { active: boolean }) {
  const c = active ? "#4A8FF5" : "#666";
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      {/* piggy bank body */}
      <path
        d="M19 12a7 7 0 10-13.5 2.5L4 18h12l-.5-3.5A7 7 0 0019 12z"
        stroke={c} strokeWidth={1.8} strokeLinejoin="round"
      />
      {/* coin slot */}
      <line x1="12" y1="5" x2="12" y2="7" stroke={c} strokeWidth={1.8} strokeLinecap="round" />
      {/* eye */}
      <circle cx="15" cy="11" r="0.8" fill={c} />
      {/* tail */}
      <path d="M19 12c1.5 0 2-1 2-2" stroke={c} strokeWidth={1.8} strokeLinecap="round" />
    </svg>
  );
}

function StocksIcon({ active }: { active: boolean }) {
  const c = active ? "#4A8FF5" : "#666";
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      {/* three bars increasing left-to-right */}
      <rect x="3"  y="14" width="4" height="7" rx="1" fill={c} opacity={active ? 1 : 0.85} />
      <rect x="10" y="10" width="4" height="11" rx="1" fill={c} opacity={active ? 1 : 0.85} />
      <rect x="17" y="5"  width="4" height="16" rx="1" fill={c} opacity={active ? 1 : 0.85} />
    </svg>
  );
}

function CryptoIcon({ active }: { active: boolean }) {
  const c = active ? "#4A8FF5" : "#666";
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      {/* shield */}
      <path
        d="M12 3L4 6v6c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V6L12 3z"
        stroke={c} strokeWidth={1.8} strokeLinejoin="round"
        fill={active ? `${c}22` : "none"}
      />
      {/* B letterform */}
      <text
        x="12" y="16"
        textAnchor="middle"
        fontSize="9"
        fontWeight="800"
        fill={c}
        fontFamily="system-ui, sans-serif"
      >
        B
      </text>
    </svg>
  );
}

/* ── Nav item definitions ── */
const NAV_ITEMS = [
  { href: "/home",    label: "Home",    Icon: HomeIcon },
  { href: "/cards",   label: "Cards",   Icon: CardsIcon },
  { href: "/savings", label: "Savings", Icon: SavingsIcon },
  { href: "/stocks",  label: "Stocks",  Icon: StocksIcon },
  { href: "/crypto",  label: "Crypto",  Icon: CryptoIcon },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="w-full bg-black border-t border-[#1C1C1E]">
      <div className="flex items-center justify-around h-[62px] px-1">
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const isActive =
            pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className="flex flex-col items-center gap-[3px] flex-1 py-2"
            >
              <Icon active={isActive} />
              <span
                className={cn(
                  "text-[10px] font-medium leading-none",
                  isActive ? "text-[#4A8FF5]" : "text-[#666]"
                )}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
