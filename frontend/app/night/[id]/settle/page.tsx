"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Loader2, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { api, type Settlement } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.nightOuts.settlement(id)
      .then(setSettlement)
      .catch(() => setError("Could not load settlement."))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <main className="flex flex-col flex-1 pb-8">
      <div className="bg-violet-600 text-white px-5 pt-10 pb-6">
        <Link href={`/night/${id}`} className="flex items-center gap-1 text-violet-200 text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Dashboard
        </Link>
        <h1 className="text-2xl font-black">Settlement</h1>
        <p className="text-violet-200 text-sm mt-1">End-of-night summary and refunds.</p>
      </div>

      <div className="px-4 mt-5 flex flex-col gap-4">
        {loading && <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-violet-600" /></div>}
        {error && <p className="text-red-600 text-sm">{error}</p>}

        {settlement && (
          <>
            {/* Summary */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Pool balance", value: settlement.pool_balance_cents, sub: "remaining" },
                { label: "Total spent", value: settlement.total_spent_cents, sub: "from pool" },
                { label: "Surplus", value: settlement.surplus_cents, sub: "to refund" },
              ].map((s) => (
                <Card key={s.label}>
                  <CardContent className="pt-3 pb-3 text-center">
                    <p className="text-lg font-black text-zinc-900">{formatCents(s.value)}</p>
                    <p className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wide">{s.label}</p>
                    <p className="text-[10px] text-zinc-400">{s.sub}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Per-person */}
            {settlement.participants.length > 0 && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Per person</CardTitle></CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {settlement.participants.map((p) => {
                    const net = p.net_cents;
                    const positive = net > 0;
                    const neutral = net === 0;
                    return (
                      <div
                        key={p.participant_id}
                        className="flex items-center justify-between py-2 border-b border-zinc-100 last:border-0"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-sm">
                            {p.name[0]?.toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-zinc-900">{p.name}</p>
                            <p className="text-xs text-zinc-400">
                              paid {formatCents(p.contributed_cents)} · share {formatCents(p.own_share_cents)}
                            </p>
                            {p.pending_buffer_cents > 0 && (
                              <p className="text-xs text-amber-600">
                                buffer held: {formatCents(p.pending_buffer_cents)}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {positive ? (
                            <TrendingUp className="w-4 h-4 text-emerald-500" />
                          ) : neutral ? (
                            <Minus className="w-4 h-4 text-zinc-400" />
                          ) : (
                            <TrendingDown className="w-4 h-4 text-red-500" />
                          )}
                          <span
                            className={`text-sm font-bold ${
                              positive ? "text-emerald-600" : neutral ? "text-zinc-400" : "text-red-600"
                            }`}
                          >
                            {positive ? "+" : ""}{formatCents(net)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Spend log */}
            {settlement.line_items.length > 0 && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Spend log</CardTitle></CardHeader>
                <CardContent className="flex flex-col gap-1">
                  {settlement.line_items.map((item, i) => (
                    <div key={i} className="flex justify-between text-xs py-1 border-b border-zinc-100 last:border-0">
                      <span className="text-zinc-600">{item.description}</span>
                      <span className="font-semibold text-zinc-900">{formatCents(item.amount_cents)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {settlement.per_person_refund_cents > 0 && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                <p className="text-emerald-700 font-bold text-lg">
                  🎉 {formatCents(settlement.per_person_refund_cents)} refund per person!
                </p>
                <p className="text-emerald-600 text-xs mt-1">
                  Bunq payouts will be initiated once organiser confirms settlement.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
