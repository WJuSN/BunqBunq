"use client";

import { use, useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Loader2, ChevronLeft, Send } from "lucide-react";
import { api, type NightOut, type ChatMessage, type LedgerEntry } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { t } from "@/lib/toast";
import { useUser } from "@/lib/user-context";

const SENDER_KEY = "nightout_chat_name";

export default function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [night, setNight] = useState<NightOut | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<"chat" | "money">("chat");
  const [message, setMessage] = useState("");
  const { user } = useUser();
  const [senderName, setSenderName] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem(SENDER_KEY) ?? "" : ""
  );

  // If a user is logged in and no sender name is set yet, use the logged-in user's name
  useEffect(() => {
    if (user && !senderName) {
      setSenderName(user.name);
      if (typeof window !== "undefined") localStorage.setItem(SENDER_KEY, user.name);
    }
  }, [user, senderName]);
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadMessages = useCallback(async () => {
    try {
      const [msgs, nightData, ledgerData] = await Promise.all([
        api.chat.list(id),
        api.nightOuts.get(id),
        api.nightOuts.ledger(id),
      ]);
      setMessages(msgs);
      setNight(nightData);
      setLedger(ledgerData);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadMessages();
    // Poll every 5 s for new messages (AI replies arrive asynchronously)
    pollRef.current = setInterval(loadMessages, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function saveName(name: string) {
    setSenderName(name);
    if (typeof window !== "undefined") localStorage.setItem(SENDER_KEY, name);
    setShowNamePrompt(false);
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    if (!senderName) {
      setNameInput("");
      setShowNamePrompt(true);
      return;
    }
    setSending(true);
    const text = message.trim();
    setMessage("");
    try {
      await api.chat.send(id, { sender_name: senderName, content: text });
      // Reload to get the AI reply too
      await loadMessages();
    } catch {
      t.networkErr("Message failed to send.");
      setMessage(text);
    } finally {
      setSending(false);
    }
  }

  const moneyItems = ledger.filter(
    (e) => e.entry_type === "pool_inflow" || e.entry_type === "pool_spend" || e.entry_type === "pool_topup" || e.entry_type === "pool_refund"
  );

  return (
    <div className="flex flex-col bg-black h-full text-white" style={{ minHeight: 0 }}>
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
        {(["chat", "money"] as const).map((tb) => (
          <button
            key={tb}
            onClick={() => setTab(tb)}
            className="px-5 py-2 rounded-full text-[13px] font-semibold transition-colors capitalize"
            style={{
              backgroundColor: tab === tb ? "#2CC26320" : "#2A2A2A",
              color: tab === tb ? "#2CC263" : "#7A7A7A",
            }}
          >
            {tb === "chat" ? "💬 Chat" : "💸 Money"}
          </button>
        ))}
      </div>

      {/* Name prompt overlay */}
      {showNamePrompt && (
        <div className="absolute inset-0 z-50 flex items-end" style={{ background: "rgba(0,0,0,0.7)" }}>
          <div className="w-full bg-[#1C1C1E] rounded-t-3xl p-6" style={{ border: "1px solid #2C2C2E" }}>
            <p className="text-white font-bold text-[17px] mb-1">What&apos;s your name?</p>
            <p className="text-[#7A7A7A] text-[13px] mb-4">So the group knows who&apos;s talking.</p>
            <input
              autoFocus
              className="wire-input mb-3"
              placeholder="Your name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && nameInput.trim()) saveName(nameInput.trim()); }}
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowNamePrompt(false)}
                className="flex-1 py-3 rounded-xl text-[13px] font-semibold"
                style={{ backgroundColor: "#2A2A2A", color: "#7A7A7A" }}
              >
                Cancel
              </button>
              <button
                onClick={() => { if (nameInput.trim()) saveName(nameInput.trim()); }}
                disabled={!nameInput.trim()}
                className="flex-1 py-3 rounded-xl text-[13px] font-bold text-white disabled:opacity-40"
                style={{ backgroundColor: "#2CC263" }}
              >
                Set name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thread */}
      <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2">
        {loading ? (
          <div className="text-center pt-10">
            <Loader2 className="animate-spin mx-auto w-6 h-6" style={{ color: "#2CC263" }} />
          </div>
        ) : tab === "chat" ? (
          <>
            {messages.length === 0 ? (
              <div className="bg-[#1C1C1E] rounded-2xl p-6 text-center border border-dashed border-[#2C2C2E] mt-4">
                <p className="text-[13px] text-[#7A7A7A]">No messages yet. Say something to the group!</p>
                <p className="text-[11px] text-[#555] mt-2">The AI will reply with pool status & tips.</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.sender_type === "user";
                const isMe = msg.sender_name === senderName;
                return (
                  <div
                    key={msg.id}
                    className="rounded-2xl px-3 py-2.5 max-w-[82%] text-[13px] leading-snug"
                    style={{
                      alignSelf: isMe ? "flex-end" : "flex-start",
                      backgroundColor: isMe ? "#2A2A2A" : isUser ? "#1C1C1E" : "#0D1F3C",
                      border: isUser ? "none" : "1px solid #4A8FF530",
                      color: isMe ? "#ffffff" : isUser ? "#E0E0E0" : "#A8C8FF",
                    }}
                  >
                    {!isMe && (
                      <p className="text-[10px] font-bold mb-1 opacity-60">
                        {msg.sender_name === "Night Out AI" ? "🤖 Night Out AI" : msg.sender_name}
                      </p>
                    )}
                    {msg.content}
                    <p className="text-[9px] mt-1 opacity-40" style={{ textAlign: isMe ? "right" : "left" }}>
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                );
              })
            )}
          </>
        ) : (
          <>
            {moneyItems.length === 0 ? (
              <div className="bg-[#1C1C1E] rounded-2xl p-6 text-center border border-dashed border-[#2C2C2E] mt-4">
                <p className="text-[13px] text-[#7A7A7A]">No transactions yet.</p>
                <p className="text-[11px] text-[#555] mt-2">Pool payments & spends will appear here.</p>
              </div>
            ) : (
              moneyItems.map((entry) => {
                const isIn = entry.entry_type === "pool_inflow" || entry.entry_type === "pool_topup";
                return (
                  <div
                    key={entry.id}
                    className="rounded-xl px-3 py-2.5 flex items-center justify-between text-[12px]"
                    style={{ backgroundColor: "#1C1C1E", border: "1px solid #2C2C2E" }}
                  >
                    <div className="min-w-0">
                      <p className="text-white font-semibold">{entry.description}</p>
                      <p className="text-[#7A7A7A] text-[10px]">
                        {new Date(entry.created_at).toLocaleDateString()} · {entry.entry_type.replace("_", " ")}
                      </p>
                    </div>
                    <span
                      className="font-bold tabular-nums flex-shrink-0 ml-3"
                      style={{ color: isIn ? "#2CC263" : "#E63946" }}
                    >
                      {isIn ? "+" : "−"}{formatCents(entry.amount_cents)}
                    </span>
                  </div>
                );
              })
            )}
            {night && moneyItems.length > 0 && (
              <div
                className="rounded-xl px-4 py-3 flex justify-between items-center mt-1"
                style={{ background: "#1B4D35", border: "1px solid #2CC26330" }}
              >
                <span className="text-[12px] font-semibold" style={{ color: "#66D490" }}>Pool balance</span>
                <span className="text-[18px] font-black tabular-nums" style={{ color: "#2CC263" }}>
                  {formatCents(night.pool_balance_cents)}
                </span>
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input bar — chat tab only */}
      {tab === "chat" && (
        <form
          onSubmit={sendMessage}
          className="flex gap-2 px-4 py-3 border-t border-[#1C1C1E] flex-shrink-0"
          style={{ backgroundColor: "#000000" }}
        >
          <div className="flex-1 flex flex-col gap-1">
            {senderName && (
              <button
                type="button"
                onClick={() => { setNameInput(senderName); setShowNamePrompt(true); }}
                className="text-[10px] text-[#555] self-start px-1"
              >
                {senderName} ✎
              </button>
            )}
            <input
              className="wire-input flex-1 text-[13px]"
              placeholder={senderName ? "Say something…" : "Tap send to set your name"}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 self-end disabled:opacity-40"
            style={{ backgroundColor: "#2CC263" }}
          >
            {sending ? <Loader2 className="w-4 h-4 text-white animate-spin" /> : <Send className="w-4 h-4 text-white" strokeWidth={2} />}
          </button>
        </form>
      )}
    </div>
  );
}
