"use client";

import { use, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Loader2, ChevronLeft, Send } from "lucide-react";
import { api, type NightOut } from "@/lib/api";
import { formatCents } from "@/lib/utils";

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
  const chatItems  = allItems.filter((i) => i.type === "message");
  const moneyItems = allItems.filter((i) => i.type === "money");
  const displayItems = tab === "chat" ? chatItems : moneyItems;

  return (
    <div className="flex flex-col bg-black min-h-dvh text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center gap-3 h-12 flex-shrink-0">
        <Link href={`/night/${id}`} className="w-8 h-8 flex items-center justify-center flex-shrink-0">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="flex-1 text-[17px] font-semibold truncate">
          {night ? night.title : "Group chat"}
        </h1>
        {night && (
          <span className="text-[13px] text-[#7A7A7A] flex-shrink-0">{night.participants.length}</span>
        )}
      </header>

      {/* Tab bar */}
      <div className="flex gap-2 px-4 py-3 border-b border-[#1C1C1E] flex-shrink-0 justify-center">
        {(["chat", "money"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="px-5 py-2 rounded-full text-[13px] font-semibold transition-colors capitalize"
            style={{
              backgroundColor: tab === t ? "#2CC26320" : "#2A2A2A",
              color: tab === t ? "#2CC263" : "#7A7A7A",
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Thread */}
      <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2">
        {loading ? (
          <div className="text-center pt-10">
            <Loader2 className="animate-spin mx-auto w-6 h-6" style={{ color: "#2CC263" }} />
          </div>
        ) : displayItems.length === 0 ? (
          <div className="bg-[#1C1C1E] rounded-2xl p-6 text-center border border-dashed border-[#2C2C2E] mt-4">
            <p className="text-[13px] text-[#7A7A7A]">
              {tab === "chat" ? "No messages yet." : "No money events yet."}
            </p>
          </div>
        ) : (
          displayItems.map((item, i) => {
            if (item.type === "money") {
              return (
                <div
                  key={i}
                  className="rounded-xl px-3 py-2 text-center text-[12px] border border-dashed border-[#2C2C2E]"
                  style={{ backgroundColor: "#1C1C1E" }}
                >
                  <span className="text-[#7A7A7A]">💸 {item.who} · {item.what} </span>
                  <span className="text-white font-bold tabular-nums">{item.amt}</span>
                </div>
              );
            }

            const isUser = item.from === "user";
            return (
              <div
                key={i}
                className="rounded-2xl px-3 py-2.5 max-w-[82%] text-[13px] leading-snug"
                style={{
                  alignSelf: isUser ? "flex-end" : "flex-start",
                  backgroundColor: isUser ? "#2A2A2A" : "#0D1F3C",
                  border: isUser ? "none" : "1px solid #4A8FF530",
                  color: isUser ? "#ffffff" : "#A8C8FF",
                }}
              >
                {!isUser && item.name && (
                  <p className="text-[11px] font-bold mb-1">{item.name}:</p>
                )}
                {item.text}
                <p
                  className="text-[9px] mt-1 opacity-60"
                  style={{ textAlign: isUser ? "right" : "left" }}
                >
                  {item.time}
                </p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      {tab === "chat" && (
        <form
          onSubmit={sendMessage}
          className="flex gap-2 px-4 py-3 border-t border-[#1C1C1E] flex-shrink-0"
          style={{ backgroundColor: "#000000" }}
        >
          <input
            className="wire-input flex-1 text-[13px]"
            placeholder="Say something…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <button
            type="submit"
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: "#2CC263" }}
          >
            <Send className="w-4 h-4 text-white" strokeWidth={2} />
          </button>
        </form>
      )}

      {tab === "money" && night && (
        <div
          className="px-4 py-3 border-t border-[#1C1C1E] flex-shrink-0"
          style={{ backgroundColor: "#000000" }}
        >
          <div className="bg-[#1C1C1E] rounded-xl px-4 py-3 text-center border border-dashed border-[#2C2C2E]">
            <p className="text-[12px] text-[#7A7A7A]">Tap any row → receipt + ledger split</p>
          </div>
        </div>
      )}
    </div>
  );
}
