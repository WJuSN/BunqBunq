"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Plus, ChevronLeft } from "lucide-react";
import { api, type NightOut } from "@/lib/api";
import { useUser } from "@/lib/user-context";
import { formatCents, formatDate } from "@/lib/utils";
import { WireAvatar } from "@/components/ui/wire";
import { cn } from "@/lib/utils";
import { PageTransition } from "@/components/motion/page-transition";
import { FadeList, FadeItem } from "@/components/motion/fade-stagger";

const STATUS_LABEL: Record<string, string> = {
  draft:            "draft",
  collecting:       "collecting",
  planning:         "planning",
  awaiting_confirm: "awaiting",
  confirmed:        "confirmed",
  live:             "live",
  settling:         "settling",
  done:             "done",
};

const STATUS_COLOR: Record<string, { bg: string; text: string }> = {
  live:    { bg: "#2CC26320", text: "#2CC263" },
  done:    { bg: "#4A8FF520", text: "#4A8FF5" },
  default: { bg: "#2A2A2A",   text: "#7A7A7A" },
};

function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLOR[status] ?? STATUS_COLOR.default;
  return (
    <span
      className="text-[11px] font-semibold px-3 py-1 rounded-full flex-shrink-0"
      style={{ backgroundColor: color.bg, color: color.text }}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export default function PoolPage() {
  const [nights, setNights] = useState<NightOut[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useUser();

  useEffect(() => {
    api.nightOuts.list(user?.id).then(setNights).finally(() => setLoading(false));
  }, [user?.id]);

  const active = nights.filter((n) => !["done", "draft"].includes(n.status));
  const past   = nights.filter((n) => n.status === "done");

  return (
    <PageTransition>
    <div className="flex flex-col bg-black min-h-full text-white pb-6">
      <div className="h-11" />

      <header className="px-4 flex items-center justify-between h-12 mb-1">
        <Link href="/home" className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <div className="flex-1 px-2" />
        <Link href="/bunq">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold"
            style={{ backgroundColor: "#2CC26315", color: "#2CC263" }}
          >
            B
          </div>
        </Link>
      </header>

      <div className="px-4 mb-5">
        <h1 className="text-[38px] font-black text-white leading-none tracking-[-0.5px]">Nights</h1>
      </div>

      {/* Hero CTA */}
      <div className="px-4 mb-4">
        <Link href="/create">
          <div
            className="rounded-2xl p-5 flex items-center justify-between active:opacity-80 transition-opacity"
            style={{ background: "linear-gradient(135deg, #1B4D35 0%, #0D2518 100%)", border: "1px solid #2CC26330" }}
          >
            <div>
              <p className="text-white font-bold text-[17px] mb-1">Plan a Night Out</p>
              <p className="text-[13px]" style={{ color: "#66D490" }}>Pool money · AI plan · Settle fairly</p>
            </div>
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: "#2CC263" }}
            >
              <Plus className="w-6 h-6 text-white" strokeWidth={2.5} />
            </div>
          </div>
        </Link>
      </div>

      {/* Content */}
      <div className="px-4">
        {loading && (
          <div className="text-center py-12">
            <Loader2 className="animate-spin mx-auto w-7 h-7" style={{ color: "#2CC263" }} />
          </div>
        )}

        {!loading && nights.length === 0 && (
          <div className="text-center py-12">
            <div className="text-[44px] mb-3">🌙</div>
            <p className="text-[17px] font-semibold text-white mb-1">No nights yet</p>
            <p className="text-[13px] text-[#7A7A7A]">Create your first one above</p>
          </div>
        )}

        {active.length > 0 && (
          <div className="mb-5">
            <h2 className="text-white font-bold text-[17px] mb-3">Active</h2>
            <FadeList className="flex flex-col gap-3">
              {active.map((n) => (
                <FadeItem key={n.id}>
                  <NightCard night={n} />
                </FadeItem>
              ))}
            </FadeList>
          </div>
        )}

        {past.length > 0 && (
          <div>
            <h2 className="text-white font-bold text-[17px] mb-3">Past</h2>
            <FadeList className="flex flex-col gap-3">
              {past.map((n) => (
                <FadeItem key={n.id}>
                  <NightCard night={n} past />
                </FadeItem>
              ))}
            </FadeList>
          </div>
        )}
      </div>
    </div>
    </PageTransition>
  );
}

function NightCard({ night: n, past }: { night: NightOut; past?: boolean }) {
  const activeParticipants = n.participants.filter(
    (p) => p.status !== "withdrawn" && p.status !== "balance_blocked"
  );

  return (
    <Link href={`/night/${n.id}`}>
      <div className="bg-[#1C1C1E] rounded-2xl px-4 py-4 active:bg-[#252525] transition-colors">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <p className="text-white font-bold text-[16px] leading-snug truncate">{n.title}</p>
            <p className="text-[#7A7A7A] text-[13px] mt-0.5">
              by {n.organiser_name} · {formatDate(n.created_at)}
            </p>
          </div>
          <StatusBadge status={n.status} />
        </div>

        <div className="flex items-center gap-3">
          <div className="flex">
            {activeParticipants.slice(0, 4).map((p, pi) => (
              <WireAvatar key={p.id} letter={p.name[0]?.toUpperCase() ?? "?"} size={28} index={pi} />
            ))}
            {activeParticipants.length > 4 && (
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0"
                style={{ backgroundColor: "#2A2A2A", color: "#7A7A7A" }}
              >
                +{activeParticipants.length - 4}
              </div>
            )}
          </div>

          <div className="flex items-baseline gap-1">
            <span className="text-white font-bold text-[15px] tabular-nums">
              {formatCents(n.pool_balance_cents)}
            </span>
            <span className="text-[#7A7A7A] text-[12px]">pool</span>
          </div>

          <span className="text-[#7A7A7A] text-[12px]">{activeParticipants.length} people</span>

          {!past && (
            <span className="ml-auto text-[12px] font-semibold" style={{ color: "#2CC263" }}>
              {formatCents(n.target_contribution_cents)} pp
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
