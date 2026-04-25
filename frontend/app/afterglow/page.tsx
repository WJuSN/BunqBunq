"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X, Sparkles, Share2, Eye, EyeOff, RefreshCw } from "lucide-react";
import { api, type AfterglowCard, type AfterglowData } from "@/lib/api";
import { getOrCreateUserId } from "@/lib/user";
import { cn } from "@/lib/utils";

// ── Types & helpers ────────────────────────────────────────────────────────────

type View = "landing" | "story" | "why-this";

function formatNum(n: number | undefined): string {
  if (n == null) return "—";
  return n.toLocaleString("nl-NL");
}

// ── Landing ────────────────────────────────────────────────────────────────────

function Landing({
  year,
  userId,
  loading,
  onStart,
  onYearChange,
}: {
  year: number;
  userId: string;
  loading: boolean;
  onStart: () => void;
  onYearChange: (y: number) => void;
}) {
  return (
    <div
      className="flex flex-col min-h-dvh text-white px-6 py-8"
      style={{ background: "linear-gradient(160deg, #0f0020 0%, #000000 60%, #001a0a 100%)" }}
    >
      <div className="h-10" />

      {/* Back */}
      <Link href="/home" className="flex items-center gap-1 text-[#666] text-[13px] mb-10">
        <ChevronLeft className="w-4 h-4" /> Home
      </Link>

      {/* Hero */}
      <div className="flex-1 flex flex-col justify-center">
        <div className="mb-3">
          <span
            className="text-[11px] font-bold tracking-[0.2em] uppercase px-3 py-1 rounded-full"
            style={{ background: "#a78bfa20", color: "#a78bfa" }}
          >
            ✦ Afterglow
          </span>
        </div>
        <h1 className="text-[44px] font-black leading-none tracking-[-1px] mb-3">
          Your {year}<br />
          <span style={{ color: "#a78bfa" }}>Afterglow</span><br />
          is ready.
        </h1>
        <p className="text-[#888] text-[15px] leading-relaxed mb-10">
          Friends, funds, and questionable decisions.
        </p>

        {/* Year selector */}
        <div className="mb-4">
          <label className="text-[11px] font-semibold text-[#555] uppercase tracking-wider mb-2 block">Year</label>
          <div className="flex gap-2">
            {[2024, 2025, 2026].map((y) => (
              <button
                key={y}
                onClick={() => onYearChange(y)}
                className={cn(
                  "flex-1 py-2 rounded-xl text-[14px] font-bold transition-colors",
                  year === y
                    ? "text-white"
                    : "text-[#555] bg-[#1a1a1a]"
                )}
                style={year === y ? { background: "#a78bfa30", color: "#a78bfa", border: "1px solid #a78bfa40" } : {}}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        {/* Bunq account identity */}
        <div className="mb-8">
          <label className="text-[11px] font-semibold text-[#555] uppercase tracking-wider mb-2 block">Account</label>
          <div className="w-full bg-[#1a1a1a] rounded-xl px-4 py-3 flex items-center gap-3 border border-[#2a2a2a]">
            <span className="text-[18px]">🐜</span>
            <span className="text-[13px] font-mono" style={{ color: "#a78bfa" }}>
              {userId || "loading…"}
            </span>
          </div>
        </div>

        <button
          onClick={onStart}
          disabled={loading}
          className="w-full py-4 rounded-2xl font-black text-[17px] text-white flex items-center justify-center gap-3 active:opacity-80 transition-opacity disabled:opacity-50"
          style={{ background: "linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)" }}
        >
          {loading ? (
            <>
              <RefreshCw className="w-5 h-5 animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              View your Afterglow
            </>
          )}
        </button>
      </div>

      <p className="text-center text-[11px] text-[#333] mt-6">
        Made from real nights, real receipts, and real financial chaos.
      </p>
    </div>
  );
}

// ── Story card ─────────────────────────────────────────────────────────────────

function StoryCard({
  card,
  isActive,
  onWhyThis,
}: {
  card: AfterglowCard;
  isActive: boolean;
  onWhyThis: () => void;
}) {
  const emojiMap: Record<string, string> = {
    intro: "✦", activity: "🌙", money: "💸", friend: "🫂",
    personality: "🎭", time: "⏰", venue: "📍", chaos: "🌪️",
    prediction: "🔮", share: "✨",
  };

  return (
    <div
      className="absolute inset-0 flex flex-col justify-between p-6 transition-opacity duration-300"
      style={{
        background: card.gradient,
        opacity: isActive ? 1 : 0,
        pointerEvents: isActive ? "auto" : "none",
      }}
    >
      <div />

      {/* Main content */}
      <div className="flex-1 flex flex-col justify-center">
        {/* Icon */}
        <div className="mb-6">
          <span className="text-[52px]">{emojiMap[card.type] ?? "✦"}</span>
        </div>

        {/* Title */}
        <h2 className="text-[13px] font-bold uppercase tracking-[0.15em] mb-3" style={{ color: card.accent }}>
          {card.title}
        </h2>

        {/* Primary value */}
        {card.primary_value && (
          <p className="text-[46px] font-black leading-none tracking-[-1px] text-white mb-3 break-words">
            {card.primary_value}
          </p>
        )}

        {/* Secondary value */}
        {card.secondary_value && (
          <p className="text-[16px] font-semibold mb-4" style={{ color: card.accent + "cc" }}>
            {card.secondary_value}
          </p>
        )}

        {/* Caption */}
        <p className="text-[18px] font-medium text-white leading-snug opacity-80">
          {card.caption}
        </p>
      </div>

      {/* Why this */}
      {Object.keys(card.source_metrics).length > 0 && card.type !== "share" && (
        <div className="pb-2">
          <button
            onClick={onWhyThis}
            className="text-[12px] font-semibold px-4 py-2 rounded-full border transition-colors"
            style={{ borderColor: card.accent + "40", color: card.accent + "cc" }}
          >
            Why this? →
          </button>
        </div>
      )}
    </div>
  );
}

// ── Why This panel ─────────────────────────────────────────────────────────────

function WhyThisPanel({
  card,
  onClose,
}: {
  card: AfterglowCard;
  onClose: () => void;
}) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end" style={{ background: "#00000080" }}>
      <div
        className="rounded-t-3xl p-6"
        style={{ background: "#111", border: "1px solid #2a2a2a" }}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-white font-bold text-[17px]">Why this?</h3>
          <button onClick={onClose}>
            <X className="w-5 h-5 text-[#666]" />
          </button>
        </div>
        <p className="text-[#888] text-[13px] mb-5">
          These are the verified metrics that generated this card. No AI guesses.
        </p>
        <div className="flex flex-col gap-3">
          {Object.entries(card.source_metrics).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between">
              <span className="text-[#555] text-[13px] capitalize">{k.replace(/_/g, " ")}</span>
              <span className="text-white font-semibold text-[14px]">{String(v)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Privacy panel ──────────────────────────────────────────────────────────────

function PrivacyPanel({
  privacy,
  onChange,
  onClose,
  onRegenerate,
}: {
  privacy: Record<string, boolean>;
  onChange: (key: string, val: boolean) => void;
  onClose: () => void;
  onRegenerate: () => void;
}) {
  const controls = [
    { key: "hide_money_amounts", label: "Hide money amounts", desc: "Shows ranges instead of exact euros" },
    { key: "hide_friend_names", label: "Hide friend names", desc: "Replaces names with 'your top friend'" },
    { key: "allow_relationship_style_cards", label: "Duo cards", desc: "Show playful duo / plus-one cards" },
    { key: "private_mode", label: "Full private mode", desc: "Disables sharing, hides names and money" },
  ];

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end" style={{ background: "#00000080" }}>
      <div className="rounded-t-3xl p-6" style={{ background: "#111", border: "1px solid #2a2a2a" }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-white font-bold text-[17px]">Privacy Controls</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-[#666]" /></button>
        </div>
        <div className="flex flex-col gap-4 mb-6">
          {controls.map(({ key, label, desc }) => (
            <div key={key} className="flex items-center justify-between gap-3">
              <div>
                <p className="text-white text-[14px] font-semibold">{label}</p>
                <p className="text-[#555] text-[12px]">{desc}</p>
              </div>
              <button
                onClick={() => onChange(key, !privacy[key])}
                className={cn(
                  "w-12 h-6 rounded-full transition-colors flex-shrink-0 relative",
                  privacy[key] ? "bg-[#a78bfa]" : "bg-[#333]"
                )}
              >
                <div
                  className={cn(
                    "absolute top-1 w-4 h-4 rounded-full bg-white transition-transform",
                    privacy[key] ? "translate-x-7" : "translate-x-1"
                  )}
                />
              </button>
            </div>
          ))}
        </div>
        <button
          onClick={() => { onClose(); onRegenerate(); }}
          className="w-full py-3 rounded-2xl font-bold text-white text-[15px]"
          style={{ background: "#a78bfa30", color: "#a78bfa" }}
        >
          Apply & Regenerate
        </button>
      </div>
    </div>
  );
}

// ── Story experience ───────────────────────────────────────────────────────────

function StoryExperience({
  data,
  onBack,
  onRegenerate,
}: {
  data: AfterglowData;
  onBack: () => void;
  onRegenerate: (privacy: Record<string, boolean>) => void;
}) {
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<View>("story");
  const [privacy, setPrivacy] = useState<Record<string, boolean>>({
    allow_relationship_style_cards: true,
    hide_money_amounts: false,
    hide_friend_names: false,
    private_mode: false,
  });

  const cards = data.cards;
  const card = cards[index];
  const touchStartX = useRef<number | null>(null);

  const next = () => setIndex((i) => Math.min(i + 1, cards.length - 1));
  const prev = () => setIndex((i) => Math.max(i - 1, 0));

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (delta < -40) next();
    else if (delta > 40) prev();
    touchStartX.current = null;
  };

  const handlePrivacyChange = (key: string, val: boolean) => {
    setPrivacy((p) => ({ ...p, [key]: val }));
  };

  return (
    <div
      className="relative flex flex-col min-h-dvh overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Progress bar */}
      <div className="absolute top-0 left-0 right-0 z-10 flex gap-[3px] px-4 pt-3">
        {cards.map((_, i) => (
          <div
            key={i}
            className="flex-1 h-[3px] rounded-full overflow-hidden bg-white/20"
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: i < index ? "100%" : i === index ? "100%" : "0%",
                background: i <= index ? (card?.accent ?? "#a78bfa") : "transparent",
              }}
            />
          </div>
        ))}
      </div>

      {/* Top bar */}
      <div className="absolute top-8 left-0 right-0 z-10 flex items-center justify-between px-4">
        <button onClick={onBack} className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-5 h-5 text-white/70" />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-white/50 text-[12px] font-medium">
            {index + 1} / {cards.length}
          </span>
          <button
            onClick={() => setView(view === "story" ? "privacy" : "story")}
            className="w-8 h-8 flex items-center justify-center"
          >
            {privacy.private_mode
              ? <EyeOff className="w-4 h-4 text-white/50" />
              : <Eye className="w-4 h-4 text-white/50" />
            }
          </button>
        </div>
      </div>

      {/* Cards */}
      <div className="relative flex-1" style={{ paddingTop: 60 }}>
        {cards.map((c, i) => (
          <StoryCard
            key={c.id}
            card={c}
            isActive={i === index}
            onWhyThis={() => setView("why-this")}
          />
        ))}
      </div>

      {/* Nav arrows */}
      {view === "story" && (
        <>
          {index > 0 && (
            <button
              onClick={prev}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
          )}
          {index < cards.length - 1 && (
            <button
              onClick={next}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: "rgba(255,255,255,0.08)" }}
            >
              <ChevronRight className="w-5 h-5 text-white" />
            </button>
          )}
        </>
      )}

      {/* Share card footer */}
      {card?.type === "share" && view === "story" && (
        <div className="absolute bottom-6 left-6 right-6 z-10 flex gap-3">
          <button
            className="flex-1 py-3 rounded-2xl font-bold text-white text-[15px] flex items-center justify-center gap-2"
            style={{ background: "#a78bfa30", border: "1px solid #a78bfa40", color: "#a78bfa" }}
            onClick={() => {
              const text = `My ${data.year} Afterglow: ${data.headline}\n${data.subtitle}\n\nMade from real nights, real receipts, and real financial chaos. 🌙`;
              if (navigator.share) {
                navigator.share({ text }).catch(() => null);
              } else {
                navigator.clipboard.writeText(text).catch(() => null);
              }
            }}
          >
            <Share2 className="w-4 h-4" />
            Share
          </button>
          <button
            onClick={onBack}
            className="py-3 px-5 rounded-2xl font-bold text-[#555] text-[15px]"
            style={{ background: "#1a1a1a" }}
          >
            Done
          </button>
        </div>
      )}

      {/* Panels */}
      {view === "why-this" && card && (
        <WhyThisPanel card={card} onClose={() => setView("story")} />
      )}
      {view === "privacy" && (
        <PrivacyPanel
          privacy={privacy}
          onChange={handlePrivacyChange}
          onClose={() => setView("story")}
          onRegenerate={() => onRegenerate(privacy)}
        />
      )}
    </div>
  );
}

// ── Page root ──────────────────────────────────────────────────────────────────

export default function AfterglowPage() {
  const [screen, setScreen] = useState<"landing" | "story">("landing");
  const [year, setYear] = useState(2025);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AfterglowData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getOrCreateUserId().then(setUserId);
  }, []);

  const load = async (privacyOverride?: Record<string, boolean>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.afterglow.get(year, userId, privacyOverride ?? {});
      setData(result);
      setScreen("story");
    } catch (e: unknown) {
      setError("Failed to load Afterglow. Check your user ID.");
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (screen === "story" && data) {
    return (
      <StoryExperience
        data={data}
        onBack={() => setScreen("landing")}
        onRegenerate={(privacy) => {
          setScreen("landing");
          load(privacy);
        }}
      />
    );
  }

  return (
    <Landing
      year={year}
      userId={userId}
      loading={loading}
      onStart={() => load()}
      onYearChange={setYear}
    />
  );
}
