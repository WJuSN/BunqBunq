"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { X } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

export type MemeData = {
  gif_url: string;
  title: string;
  event_type: string;
};

type MemeCtx = {
  showMeme: (data: MemeData) => void;
};

// ── Context ───────────────────────────────────────────────────────────────────

export const MemeContext = createContext<MemeCtx>({ showMeme: () => {} });
export const useMeme = () => useContext(MemeContext);

const EVENT_META: Record<string, { emoji: string; label: string; accent: string }> = {
  cash_in:     { emoji: "💰", label: "Cash In!",       accent: "#2CC263" },
  cash_out:    { emoji: "💸", label: "Cash Out",        accent: "#E63946" },
  low_balance: { emoji: "⚠️",  label: "Low Balance",    accent: "#E07800" },
  night_out:   { emoji: "🌙", label: "Night Out Time!", accent: "#4A8FF5" },
  pool_inflow: { emoji: "🎉", label: "Pool Topped Up!", accent: "#2CC263" },
  settlement:  { emoji: "✅", label: "All Settled!",    accent: "#2CC263" },
};

const AUTO_DISMISS_MS = 6000;

// ── Popup ─────────────────────────────────────────────────────────────────────

function MemePopup({
  meme,
  onClose,
}: {
  meme: MemeData | null;
  onClose: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const autoRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // When a new meme arrives → enter animation
  useEffect(() => {
    if (!meme) return;
    setLeaving(false);
    const enterRaf = requestAnimationFrame(() =>
      requestAnimationFrame(() => setVisible(true))
    );

    autoRef.current = setTimeout(() => dismiss(), AUTO_DISMISS_MS);

    return () => {
      cancelAnimationFrame(enterRaf);
      if (autoRef.current) clearTimeout(autoRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meme]);

  const dismiss = useCallback(() => {
    if (autoRef.current) clearTimeout(autoRef.current);
    setLeaving(true);
    setVisible(false);
    setTimeout(onClose, 350);
  }, [onClose]);

  if (!meme) return null;

  const meta = EVENT_META[meme.event_type] ?? { emoji: "😂", label: "Meme Drop", accent: "#4A8FF5" };

  return (
    <div
      onClick={dismiss}
      style={{
        position: "absolute",
        bottom: 56,
        left: "4%",
        right: "4%",
        zIndex: 80,
        borderRadius: 20,
        overflow: "hidden",
        background: "#18181B",
        border: `1px solid ${meta.accent}40`,
        boxShadow: `0 8px 32px rgba(0,0,0,0.7), 0 0 0 1px ${meta.accent}20`,
        transform: visible ? "translateY(0)" : "translateY(110%)",
        opacity: visible ? 1 : 0,
        transition: leaving
          ? "transform 0.32s cubic-bezier(0.4,0,1,1), opacity 0.28s ease-in"
          : "transform 0.38s cubic-bezier(0,0,0.2,1), opacity 0.3s ease-out",
        cursor: "pointer",
        userSelect: "none",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 12px 8px",
          background: `linear-gradient(90deg, ${meta.accent}18 0%, transparent 100%)`,
          borderBottom: `1px solid ${meta.accent}25`,
        }}
      >
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: meta.accent,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <span style={{ fontSize: 16 }}>{meta.emoji}</span>
          {meta.label}
        </span>
        <button
          onClick={(e) => { e.stopPropagation(); dismiss(); }}
          style={{
            width: 22,
            height: 22,
            borderRadius: "50%",
            background: "#2a2a2a",
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <X style={{ width: 12, height: 12, color: "#777" }} strokeWidth={2.5} />
        </button>
      </div>

      {/* GIF */}
      <div style={{ position: "relative", maxHeight: 200, overflow: "hidden", background: "#000" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={meme.gif_url}
          alt={meme.title}
          style={{
            width: "100%",
            maxHeight: 200,
            objectFit: "cover",
            display: "block",
          }}
          loading="eager"
        />
      </div>

      {/* Progress bar — depletes over AUTO_DISMISS_MS */}
      <div style={{ height: 3, background: "#2a2a2a" }}>
        <div
          style={{
            height: "100%",
            background: meta.accent,
            width: visible ? "0%" : "100%",
            transition: visible
              ? `width ${AUTO_DISMISS_MS}ms linear`
              : "none",
          }}
        />
      </div>
    </div>
  );
}

// ── Provider (wraps the phone emulator content) ───────────────────────────────

export function MemeProvider({ children }: { children: React.ReactNode }) {
  const [meme, setMeme] = useState<MemeData | null>(null);

  const showMeme = useCallback((data: MemeData) => setMeme(data), []);
  const hideMeme = useCallback(() => setMeme(null), []);

  return (
    <MemeContext.Provider value={{ showMeme }}>
      {children}
      <MemePopup meme={meme} onClose={hideMeme} />
    </MemeContext.Provider>
  );
}
