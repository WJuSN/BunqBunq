"use client";

import { useRouter } from "next/navigation";
import { useUser, SANDBOX_USERS, type SandboxUser } from "@/lib/user-context";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useUser();

  function pick(u: SandboxUser) {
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
          Pick your sandbox persona to get started
        </p>
      </div>

      {/* User cards */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          padding: "0 16px",
        }}
      >
        {SANDBOX_USERS.map((u) => (
          <button
            key={u.id}
            onClick={() => pick(u)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              background: "#1C1C1E",
              border: `1px solid ${u.accent}30`,
              borderRadius: 20,
              padding: "16px 20px",
              cursor: "pointer",
              textAlign: "left",
              width: "100%",
              transition: "transform 0.1s, border-color 0.15s",
            }}
            onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.97)")}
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
              {u.emoji}
            </div>

            {/* Name & ID */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  color: "#ffffff",
                  marginBottom: 3,
                }}
              >
                {u.name}
              </p>
              <p
                style={{
                  fontSize: 12,
                  color: "#555",
                  fontFamily: "monospace",
                }}
              >
                {u.id}
              </p>
            </div>

            {/* Arrow */}
            <div style={{ color: u.accent, fontSize: 20, flexShrink: 0 }}>›</div>
          </button>
        ))}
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
        Sandbox mode — no real money involved
      </p>
    </div>
  );
}
