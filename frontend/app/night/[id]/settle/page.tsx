"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api, type Settlement } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import {
  WireBox, WireBtn, WireAvatar, WireTopBar, WireHr, KV,
} from "@/components/ui/wire";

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
    setExecuting(true);
    setError("");
    try {
      const res = await api.nightOuts.executeSettlement(id);
      setExecuted(res.results);
    } catch {
      setError("Settlement execution failed.");
    } finally {
      setExecuting(false);
    }
  }

  return (
    <main className="flex flex-col flex-1">
      <WireTopBar
        title="Settle up"
        back={
          <Link href={`/night/${id}`} className="tiny" style={{ color: "var(--ink-2)" }}>
            ← back
          </Link>
        }
      />

      <div className="page-scroll">
        {loading && (
          <div style={{ textAlign: "center", padding: 32 }}>
            <Loader2
              className="animate-spin mx-auto"
              style={{ width: 28, height: 28, color: "var(--accent)" }}
            />
          </div>
        )}

        {error && (
          <WireBox warn>
            <p style={{ color: "var(--accent)", fontSize: 13 }}>{error}</p>
          </WireBox>
        )}

        {settlement && (
          <>
            {/* Pool leftover hero */}
            <WireBox accent style={{ textAlign: "center", padding: 16 }}>
              <div className="tiny" style={{ marginBottom: 4 }}>POOL LEFTOVER</div>
              <div
                className="eur"
                style={{ fontSize: 36, color: "var(--accent)" }}
              >
                {formatCents(settlement.pool_balance_cents)}
              </div>
              <div className="muted">
                to refund across {settlement.participants.length} people
              </div>
            </WireBox>

            {/* 3-stat row */}
            <div style={{ display: "flex", gap: 8 }}>
              {[
                {
                  num: formatCents(settlement.total_spent_cents),
                  lbl: "total spent",
                },
                {
                  num: formatCents(settlement.surplus_cents),
                  lbl: "surplus",
                },
                {
                  num:
                    settlement.per_person_refund_cents > 0
                      ? formatCents(settlement.per_person_refund_cents)
                      : "—",
                  lbl: "refund pp",
                },
              ].map((s) => (
                <div key={s.lbl} className="stat-tile">
                  <div className="num">{s.num}</div>
                  <div className="lbl">{s.lbl}</div>
                </div>
              ))}
            </div>

            {/* Per-person refunds */}
            {settlement.participants.length > 0 && (
              <WireBox>
                <div className="tiny" style={{ marginBottom: 10 }}>REFUNDS</div>
                {settlement.participants.map((p, i) => {
                  const net = p.net_cents;
                  const positive = net > 0;
                  return (
                    <div
                      key={p.participant_id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        paddingBottom: 8,
                        marginBottom: 8,
                        borderBottom:
                          i < settlement.participants.length - 1
                            ? "1px solid var(--paper-3)"
                            : "none",
                      }}
                    >
                      <WireAvatar
                        letter={p.name[0]?.toUpperCase() ?? "?"}
                        size={30}
                        index={i}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: "var(--ink)" }}>
                          {p.name}
                        </div>
                        <div className="muted">
                          paid {formatCents(p.contributed_cents)} · share{" "}
                          {formatCents(p.own_share_cents)}
                        </div>
                        {p.pending_buffer_cents > 0 && (
                          <div
                            className="muted"
                            style={{ color: "var(--accent)", marginTop: 2 }}
                          >
                            buffer held: {formatCents(p.pending_buffer_cents)}
                          </div>
                        )}
                      </div>
                      <div
                        className="eur"
                        style={{
                          fontSize: 15,
                          color: positive
                            ? "var(--accent-2)"
                            : net < 0
                            ? "var(--accent)"
                            : "var(--ink-3)",
                          fontWeight: 700,
                        }}
                      >
                        {positive ? "+" : ""}
                        {formatCents(net)}
                      </div>
                    </div>
                  );
                })}
              </WireBox>
            )}

            {/* Spend log */}
            {settlement.line_items.length > 0 && (
              <WireBox dashed>
                <div className="tiny" style={{ marginBottom: 8 }}>SPEND LOG</div>
                {settlement.line_items.map((item, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "4px 0",
                      borderBottom:
                        i < settlement.line_items.length - 1
                          ? "1px solid var(--paper-3)"
                          : "none",
                      fontSize: 12,
                      fontFamily: "var(--font-inter)",
                    }}
                  >
                    <span style={{ color: "var(--ink-2)" }}>{item.description}</span>
                    <span className="eur" style={{ fontSize: 12 }}>
                      {formatCents(item.amount_cents)}
                    </span>
                  </div>
                ))}
              </WireBox>
            )}

            {/* CTA */}
            {executed ? (
              <WireBox teal style={{ textAlign: "center", padding: 16 }}>
                <div style={{ fontSize: 28, marginBottom: 4 }}>✅</div>
                <div
                  style={{
                    fontFamily: "var(--font-caveat)",
                    fontSize: 20,
                    fontWeight: 700,
                    color: "var(--accent-2)",
                  }}
                >
                  Payments sent!
                </div>
                {executed.map((r, i) => (
                  <div key={i} className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                    {r.name}: {r.status === "paid" ? `+${formatCents(r.amount_cents)} ✓` : r.status}
                  </div>
                ))}
              </WireBox>
            ) : settlement.per_person_refund_cents > 0 ? (
              <WireBox teal style={{ textAlign: "center", padding: 16 }}>
                <div style={{ fontSize: 28, marginBottom: 4 }}>🎉</div>
                <div
                  style={{
                    fontFamily: "var(--font-caveat)",
                    fontSize: 22,
                    fontWeight: 700,
                    color: "var(--accent-2)",
                  }}
                >
                  {formatCents(settlement.per_person_refund_cents)} per person!
                </div>
                <p className="muted" style={{ marginTop: 4 }}>
                  Ready to send refunds via Bunq.
                </p>
              </WireBox>
            ) : (
              <WireBox dashed style={{ textAlign: "center", padding: 12 }}>
                <p className="muted">No surplus to refund — pool was spent exactly.</p>
              </WireBox>
            )}

            {!executed && (
              <WireBtn primary full onClick={executeSettlement} disabled={executing}>
                {executing ? (
                  <>
                    <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} />
                    Sending refunds…
                  </>
                ) : (
                  "Refund all via Bunq Payment"
                )}
              </WireBtn>
            )}
          </>
        )}
      </div>
    </main>
  );
}
