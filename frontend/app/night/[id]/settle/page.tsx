"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ChevronLeft } from "lucide-react";
import { api, type Settlement } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { WireAvatar } from "@/components/ui/wire";
import { t } from "@/lib/toast";
import { PageTransition } from "@/components/motion/page-transition";
import { FadeList, FadeItem } from "@/components/motion/fade-stagger";

type ExecuteResult = {
  name: string;
  status: string;
  amount_cents: number;
  payment_id?: string;
  error?: string;
};

export default function SettlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [executed, setExecuted] = useState<ExecuteResult[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.nightOuts
      .settlement(id)
      .then(setSettlement)
      .catch(() => setError("Could not load settlement."))
      .finally(() => setLoading(false));
  }, [id]);

  async function executeSettlement() {
    t.settlementRunning();
    setExecuting(true);
    setError("");
    try {
      const res = await api.nightOuts.executeSettlement(id);
      setExecuted(res.results);
      // Reload settlement data to reflect updated pool balance
      const updated = await api.nightOuts.settlement(id);
      setSettlement(updated);
      const total = res.results.reduce((s: number, r: ExecuteResult) => s + (r.amount_cents ?? 0), 0);
      t.settlementDone(`€${(total / 100).toFixed(2)}`);
    } catch {
      setError("Settlement execution failed.");
      t.settlementFailed();
    } finally {
      setExecuting(false);
    }
  }

  return (
    <PageTransition>
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <Link href={`/night/${id}`} className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="text-[17px] font-semibold">Settle up</h1>
        <div className="w-8" />
      </header>

      <div className="px-4 pb-8 flex flex-col gap-3">
        {loading && (
          <div className="text-center py-12">
            <Loader2 className="animate-spin mx-auto w-7 h-7" style={{ color: "#2CC263" }} />
          </div>
        )}

        {error && (
          <div
            className="rounded-2xl p-4"
            style={{ background: "#2D1500", border: "1px solid #E0780040" }}
          >
            <p className="text-[13px]" style={{ color: "#E07800" }}>{error}</p>
          </div>
        )}

        {settlement && (
          <>
            {/* Pool leftover hero */}
            <div
              className="rounded-2xl p-5 text-center"
              style={{ background: "#1B4D35", border: "1px solid #2CC26330" }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider mb-2" style={{ color: "#66D490" }}>
                Pool leftover
              </p>
              <p className="text-[40px] font-black leading-none mb-2 tabular-nums" style={{ color: "#2CC263" }}>
                {formatCents(settlement.pool_balance_cents)}
              </p>
              <p className="text-[13px] text-[#7A7A7A]">
                to refund across {settlement.participants.length} people
              </p>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { num: formatCents(settlement.total_spent_cents),   lbl: "total spent" },
                { num: formatCents(settlement.surplus_cents),       lbl: "surplus"     },
                {
                  num: settlement.per_person_refund_cents > 0
                    ? formatCents(settlement.per_person_refund_cents)
                    : "—",
                  lbl: "refund pp",
                },
              ].map((s) => (
                <div key={s.lbl} className="bg-[#1C1C1E] rounded-2xl p-3 text-center">
                  <p className="text-[18px] font-black text-white leading-tight tabular-nums">{s.num}</p>
                  <p className="text-[11px] text-[#7A7A7A] mt-0.5">{s.lbl}</p>
                </div>
              ))}
            </div>

            {/* Per-person refunds */}
            {settlement.participants.length > 0 && (
              <div className="bg-[#1C1C1E] rounded-2xl p-4">
                <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-3">Refunds</p>
                <FadeList>
                {settlement.participants.map((p, i) => {
                  const net = p.net_cents;
                  const positive = net > 0;
                  return (
                    <FadeItem key={p.participant_id}>
                    <div
                      className="flex items-center gap-3 py-3 border-b border-[#2C2C2E] last:border-0"
                    >
                      <WireAvatar letter={p.name[0]?.toUpperCase() ?? "?"} size={32} index={i} />
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-semibold text-[14px]">{p.name}</p>
                        <p className="text-[#7A7A7A] text-[12px]">
                          paid {formatCents(p.contributed_cents)} · share {formatCents(p.own_share_cents)}
                        </p>
                        {p.pending_buffer_cents > 0 && (
                          <p className="text-[12px] mt-0.5" style={{ color: "#E07800" }}>
                            buffer held: {formatCents(p.pending_buffer_cents)}
                          </p>
                        )}
                      </div>
                      <span
                        className="text-[15px] font-bold tabular-nums flex-shrink-0"
                        style={{ color: positive ? "#2CC263" : net < 0 ? "#E63946" : "#555" }}
                      >
                        {positive ? "+" : ""}
                        {formatCents(net)}
                      </span>
                    </div>
                    </FadeItem>
                  );
                })}
                </FadeList>
              </div>
            )}

            {/* Spend log */}
            {settlement.line_items.length > 0 && (
              <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
                <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-3">Spend log</p>
                {settlement.line_items.map((item, i) => (
                  <div
                    key={i}
                    className="flex justify-between items-center py-2 border-b border-[#2C2C2E] last:border-0 text-[12px]"
                  >
                    <span className="text-[#7A7A7A]">{item.description}</span>
                    <span className="text-white font-bold tabular-nums">{formatCents(item.amount_cents)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Refund CTA / success */}
            {executed ? (
              <div
                className="rounded-2xl p-5"
                style={{ background: "#0D1F3C", border: "1px solid #4A8FF530" }}
              >
                <div className="text-[28px] mb-2 text-center">✅</div>
                <p className="text-white font-bold text-[18px] mb-3 text-center">Settlement done!</p>
                {executed.map((r, i) => {
                  const icon = r.status === "paid" ? "✓" : r.status === "draft_pending" ? "⏳" : r.status === "no_refund" ? "—" : "✗";
                  const color = r.status === "paid" ? "#2CC263" : r.status === "draft_pending" ? "#E07800" : r.status === "no_refund" ? "#7A7A7A" : "#E63946";
                  return (
                    <div key={i} className="flex justify-between items-center py-2 border-b border-[#1A3060] last:border-0 text-[12px]">
                      <span className="text-[#A8C8FF]">{r.name}</span>
                      <span className="font-bold tabular-nums" style={{ color }}>
                        {r.amount_cents > 0 ? `+${formatCents(r.amount_cents)} ` : ""}{icon}
                      </span>
                    </div>
                  );
                })}
                <p className="text-[11px] text-[#7A7A7A] mt-3 text-center">⏳ = draft payment pending approval in Bunq app</p>
              </div>
            ) : settlement.per_person_refund_cents > 0 ? (
              <div
                className="rounded-2xl p-5 text-center"
                style={{ background: "#0D1F3C", border: "1px solid #4A8FF530" }}
              >
                <div className="text-[28px] mb-2">🎉</div>
                <p className="text-[22px] font-black tabular-nums" style={{ color: "#4A8FF5" }}>
                  {formatCents(settlement.per_person_refund_cents)} per person!
                </p>
                <p className="text-[13px] text-[#7A7A7A] mt-2">Ready to send refunds via Bunq.</p>
              </div>
            ) : (
              <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E] text-center">
                <p className="text-[13px] text-[#7A7A7A]">No surplus to refund — pool was spent exactly.</p>
              </div>
            )}

            {!executed && (
              <button
                onClick={executeSettlement}
                disabled={executing}
                className="w-full py-[16px] rounded-2xl font-bold text-[16px] text-white disabled:opacity-40 active:scale-[0.97] transition-transform flex items-center justify-center gap-2"
                style={{ backgroundColor: "#2CC263" }}
              >
                {executing ? (
                  <>
                    <Loader2 className="animate-spin w-5 h-5" />
                    Sending refunds…
                  </>
                ) : (
                  "Refund all via Bunq Payment"
                )}
              </button>
            )}
          </>
        )}
      </div>
    </div>
    </PageTransition>
  );
}
