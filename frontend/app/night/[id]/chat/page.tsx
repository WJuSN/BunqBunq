"use client";

import { use, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api, type NightOut } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import {
  WireBox, Pill, WireTopBar, WireBubble, WireHr,
} from "@/components/ui/wire";

type ThreadItem =
  | { type: "message"; from: "agent" | "user"; name?: string; text: string; time: string }
  | { type: "money"; who: string; what: string; amt: string; time: string };

function buildThread(night: NightOut): ThreadItem[] {
  const items: ThreadItem[] = [];

  if (night.plan_json) {
    const plan = night.plan_json;
    const venues = plan.events?.map((e) => e.venue_name).join(" → ") ?? "";
    items.push({
      type: "message",
      from: "agent",
      text: `Plan locked. ${venues}. ${night.participants.filter((p) => p.status === "confirmed").length}/${night.participants.length} confirmed ✓`,
      time: "19:00",
    });
  }

  for (const p of night.participants) {
    if (p.contributed_cents > 0) {
      items.push({
        type: "money",
        who: p.name,
        what: "joined pool",
        amt: `+${formatCents(p.contributed_cents)}`,
        time: "—",
      });
    }
    if (p.status === "withdrawn") {
      items.push({
        type: "money",
        who: p.name,
        what: "withdrew · refunded",
        amt: `−${formatCents(p.contributed_cents)}`,
        time: "—",
      });
    }
  }

  items.push({
    type: "message",
    from: "agent",
    text: `Pool total: ${formatCents(night.pool_balance_cents)}. Target: ${formatCents(night.target_contribution_cents)} pp.`,
    time: "now",
  });

  return items;
}

export default function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [night, setNight] = useState<NightOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"chat" | "money">("chat");
  const [message, setMessage] = useState("");
  const [extraMessages, setExtraMessages] = useState<ThreadItem[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.nightOuts.get(id).then(setNight).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [extraMessages]);

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setExtraMessages((m) => [
      ...m,
      { type: "message", from: "user", name: "You", text: message.trim(), time: "now" },
    ]);
    setMessage("");
  }

  const thread = night ? buildThread(night) : [];
  const allItems = [...thread, ...extraMessages];
  const chatItems = allItems.filter((i) => i.type === "message");
  const moneyItems = allItems.filter((i) => i.type === "money");
  const displayItems = tab === "chat" ? chatItems : moneyItems;

  return (
    <main className="flex flex-col flex-1">
      <WireTopBar
        title={night ? night.title : "Group chat"}
        back={
          <Link href={`/night/${id}`} className="tiny" style={{ color: "var(--ink-2)" }}>
            ← back
          </Link>
        }
        right={
          night ? (
            <span className="tiny" style={{ color: "var(--ink-3)" }}>
              {night.participants.length}
            </span>
          ) : null
        }
      />

      {/* Tab bar */}
      <div
        style={{
          display: "flex",
          gap: 8,
          padding: "10px 16px",
          borderBottom: "1.5px solid var(--ink)",
          background: "var(--paper)",
          justifyContent: "center",
        }}
      >
        <Pill active={tab === "chat"} onClick={() => setTab("chat")}>
          Chat
        </Pill>
        <Pill active={tab === "money"} onClick={() => setTab("money")}>
          Money
        </Pill>
      </div>

      {/* Thread */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "12px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        {loading ? (
          <div style={{ textAlign: "center", paddingTop: 40 }}>
            <Loader2
              className="animate-spin mx-auto"
              style={{ width: 24, height: 24, color: "var(--accent)" }}
            />
          </div>
        ) : displayItems.length === 0 ? (
          <WireBox dashed style={{ textAlign: "center", padding: 24 }}>
            <p className="muted">
              {tab === "chat" ? "No messages yet." : "No money events yet."}
            </p>
          </WireBox>
        ) : (
          displayItems.map((item, i) => {
            if (item.type === "money") {
              return (
                <div
                  key={i}
                  style={{
                    border: "1px dashed var(--ink-3)",
                    borderRadius: 8,
                    padding: "6px 12px",
                    textAlign: "center",
                    fontSize: 12,
                    fontFamily: "var(--font-inter)",
                    color: "var(--ink-2)",
                    background: "var(--paper-2)",
                  }}
                >
                  💸 {item.who} · {item.what}{" "}
                  <span className="eur" style={{ fontSize: 12 }}>
                    {item.amt}
                  </span>
                  <span className="muted" style={{ marginLeft: 6 }}>
                    {item.time}
                  </span>
                </div>
              );
            }

            const isUser = item.from === "user";
            return (
              <WireBubble key={i} from={item.from}>
                {!isUser && item.name && (
                  <div style={{ fontWeight: 700, marginBottom: 2, fontSize: 11 }}>
                    {item.name}:
                  </div>
                )}
                {item.text}
                <div
                  className="muted"
                  style={{ marginTop: 3, fontSize: 9, textAlign: isUser ? "right" : "left" }}
                >
                  {item.time}
                </div>
              </WireBubble>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      {tab === "chat" && (
        <form
          onSubmit={sendMessage}
          style={{
            display: "flex",
            gap: 8,
            padding: "10px 16px",
            borderTop: "1.5px solid var(--ink)",
            background: "var(--paper)",
          }}
        >
          <input
            className="wire-input"
            style={{ flex: 1, fontSize: 13 }}
            placeholder="Say something…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <button
            type="submit"
            className="wire-btn primary"
            style={{ padding: "8px 16px", flexShrink: 0 }}
          >
            ➤
          </button>
        </form>
      )}

      {tab === "money" && night && (
        <div
          style={{
            padding: "10px 16px",
            borderTop: "1.5px solid var(--ink)",
            background: "var(--paper)",
          }}
        >
          <WireBox dashed style={{ padding: "6px 10px" }}>
            <p className="muted" style={{ textAlign: "center" }}>
              Tap any row → receipt + ledger split
            </p>
          </WireBox>
        </div>
      )}
    </main>
  );
}
