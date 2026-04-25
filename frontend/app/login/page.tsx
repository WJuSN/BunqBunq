"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useUser, SANDBOX_USERS, type SandboxUser } from "@/lib/user-context";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useUser();
  const [connecting, setConnecting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(u: SandboxUser) {
    setConnecting(u.id);
    setError(null);
    try {
      await api.bunq.connectUser(u.id);
    } catch {
      // Non-fatal — we still let the user in; account data just won't refresh until backend connects
    }
    setUser(u);
    router.replace("/");
  }

  return (
    <div
      className="flex flex-col text-white"
      style={{ minHeight: "100%", background: "#000", padding: "0 0 32px" }}
    >
      <div style={{ height: 56 }} />

      {/* Header */}
      <div style={{ textAlign: "center", padding: "0 24px 32px" }}>
        <div style={{ fontSize: 52, marginBottom: 12 }}>🌙</div>
        <h1
          style={{
            fontSize: 28,
            fontWeight: 900,
            letterSpacing: "-0.02em",
            marginBottom: 6,
            lineHeight: 1.1,
          }}
        >
          Welcome to MATES
        </h1>
        <p style={{ fontSize: 14, color: "#7A7A7A", lineHeight: 1.5 }}>
          Pick your sandbox account to get started
        </p>
      </div>

      {error && (
        <div
          style={{
            margin: "0 16px 12px",
            padding: "10px 14px",
            borderRadius: 12,
            background: "#2D0A0A",
            border: "1px solid #E6394630",
            fontSize: 13,
            color: "#E63946",
          }}
        >
          {error}
        </div>
      )}

      {/* User cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "0 16px" }}>
        {SANDBOX_USERS.map((u) => {
          const isConnecting = connecting === u.id;
          return (
            <button
              key={u.id}
              onClick={() => pick(u)}
              disabled={!!connecting}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                background: "#1C1C1E",
                border: `1px solid ${u.accent}30`,
                borderRadius: 20,
                padding: "16px 20px",
                cursor: connecting ? "not-allowed" : "pointer",
                textAlign: "left",
                width: "100%",
                opacity: connecting && !isConnecting ? 0.4 : 1,
                transition: "transform 0.1s, opacity 0.15s",
              }}
              onMouseDown={(e) => { if (!connecting) e.currentTarget.style.transform = "scale(0.97)"; }}
              onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              {/* Avatar */}
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  background: `${u.accent}20`,
                  border: `1.5px solid ${u.accent}50`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 26,
                  flexShrink: 0,
                }}
              >
                {isConnecting ? (
                  <Loader2 style={{ width: 22, height: 22, color: u.accent, animation: "spin 1s linear infinite" }} />
                ) : (
                  u.emoji
                )}
              </div>

              {/* Name & phone */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 18, fontWeight: 700, color: "#ffffff", marginBottom: 3 }}>
                  {u.name}
                </p>
                <p style={{ fontSize: 12, color: "#555", fontFamily: "monospace" }}>
                  {u.phone}
                </p>
              </div>

              {/* Status / arrow */}
              {isConnecting ? (
                <span style={{ fontSize: 11, color: u.accent, flexShrink: 0 }}>Connecting…</span>
              ) : (
                <div style={{ color: u.accent, fontSize: 20, flexShrink: 0 }}>›</div>
              )}
            </button>
          );
        })}
      </div>

      <p
        style={{
          textAlign: "center",
          fontSize: 11,
          color: "#333",
          marginTop: 28,
          padding: "0 24px",
          lineHeight: 1.5,
        }}
      >
        Sandbox mode · PIN 000000 · no real money
      </p>
    </div>
  );
}
