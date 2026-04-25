"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { BootScreen } from "@/components/boot-screen";
import { MemeProvider } from "@/components/meme-popup";

// Outer padding-top(14) + gap(14) + nav(52) + padding-bottom(12) = 92px
// maxHeight caps at standard iPhone Pro screen height — all pages use this same frame
const PHONE_HEIGHT = "calc(100dvh - 92px)";
const PHONE_MAX_HEIGHT = 852;

export function PhoneEmulator({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  return (
    <div
      style={{
        height: "100dvh",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        padding: "14px 16px 12px",
        background:
          "radial-gradient(ellipse 80% 60% at 50% 20%, #12121f 0%, #0a0a0e 55%, #060608 100%)",
      }}
    >
      {/* ── Phone shell ─────────────────────────────────────────── */}
      <div
        style={{
          height: PHONE_HEIGHT,
          maxHeight: PHONE_MAX_HEIGHT,
          minHeight: 560,
          aspectRatio: "393 / 852",
          flexShrink: 0,
          position: "relative",
          borderRadius: 52,
          background: "linear-gradient(145deg, #2e2e2e 0%, #1a1a1a 40%, #222 100%)",
          boxShadow: [
            "0 0 0 1px #111",
            "0 4px 0 0 #3a3a3a inset",
            "0 -2px 0 0 #0a0a0a inset",
            "0 60px 140px rgba(0,0,0,0.95)",
            "0 20px 50px rgba(0,0,0,0.7)",
          ].join(", "),
        }}
      >
        {/* Volume mute (left, top) */}
        <div style={{ position: "absolute", left: -3, top: 116, width: 3, height: 32, background: "#2d2d2d", borderRadius: "3px 0 0 3px", boxShadow: "-2px 0 4px rgba(0,0,0,0.9)" }} />
        {/* Volume up */}
        <div style={{ position: "absolute", left: -3, top: 166, width: 3, height: 64, background: "#2d2d2d", borderRadius: "3px 0 0 3px", boxShadow: "-2px 0 4px rgba(0,0,0,0.9)" }} />
        {/* Volume down */}
        <div style={{ position: "absolute", left: -3, top: 244, width: 3, height: 64, background: "#2d2d2d", borderRadius: "3px 0 0 3px", boxShadow: "-2px 0 4px rgba(0,0,0,0.9)" }} />
        {/* Power (right) */}
        <div style={{ position: "absolute", right: -3, top: 166, width: 3, height: 84, background: "#2d2d2d", borderRadius: "0 3px 3px 0", boxShadow: "2px 0 4px rgba(0,0,0,0.9)" }} />

        {/* Glass screen inset */}
        <div
          style={{
            position: "absolute",
            inset: 4,
            borderRadius: 48,
            overflow: "hidden",
            background: "#000",
            boxShadow: "inset 0 0 0 1px #1a1a1a",
          }}
        >
          {/* Dynamic island */}
          <div
            style={{
              position: "absolute",
              top: 12,
              left: "50%",
              transform: "translateX(-50%)",
              width: 120,
              height: 34,
              background: "#000",
              borderRadius: 22,
              zIndex: 200,
              boxShadow: "0 0 0 1px #111",
              pointerEvents: "none",
            }}
          />

          {/* MemeProvider owns the popup — positioned within the glass screen */}
          <MemeProvider>
            {/* Scrollable page content */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                overflowY: "auto",
                overflowX: "hidden",
              }}
              className="no-scrollbar"
            >
              {children}
            </div>

            {/* Boot screen — sits above content, below dynamic island */}
            <BootScreen />
          </MemeProvider>

          {/* Home indicator — always on top of meme popup */}
          <div
            style={{
              position: "absolute",
              bottom: 8,
              left: "50%",
              transform: "translateX(-50%)",
              width: 134,
              height: 5,
              background: "rgba(255,255,255,0.25)",
              borderRadius: 3,
              zIndex: 150,
              pointerEvents: "none",
            }}
          />
        </div>
      </div>

      {/* ── Navigation controls ──────────────────────────────────── */}
      <div style={{ display: "flex", alignItems: "center", gap: 28, flexShrink: 0 }}>
        <NavBtn onClick={() => router.back()} title="Back">
          <ChevronLeft style={{ width: 20, height: 20, color: "#555" }} strokeWidth={2.5} />
        </NavBtn>

        <NavBtn onClick={() => router.push("/")} title="Home" size={52}>
          <div style={{ width: 22, height: 22, borderRadius: "50%", border: "2px solid #555" }} />
        </NavBtn>

        <NavBtn onClick={() => router.forward()} title="Forward">
          <ChevronRight style={{ width: 20, height: 20, color: "#555" }} strokeWidth={2.5} />
        </NavBtn>
      </div>
    </div>
  );
}

function NavBtn({
  onClick,
  title,
  size = 44,
  children,
}: {
  onClick: () => void;
  title: string;
  size?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: "#0f0f0f",
        border: "1.5px solid #222",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transition: "transform 0.1s, background 0.1s",
        flexShrink: 0,
      }}
      onMouseDown={(e) => {
        e.currentTarget.style.transform = "scale(0.88)";
        e.currentTarget.style.background = "#1a1a1a";
      }}
      onMouseUp={(e) => {
        e.currentTarget.style.transform = "scale(1)";
        e.currentTarget.style.background = "#0f0f0f";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "scale(1)";
        e.currentTarget.style.background = "#0f0f0f";
      }}
    >
      {children}
    </button>
  );
}
