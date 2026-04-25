"use client";

import React from "react";

/* ── WireBox ─────────────────────────────────────────────────── */
export function WireBox({
  children,
  accent,
  teal,
  dashed,
  warn,
  className = "",
  style,
  onClick,
}: {
  children: React.ReactNode;
  accent?: boolean;
  teal?: boolean;
  dashed?: boolean;
  warn?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
}) {
  const cls = [
    "wire-box",
    accent ? "accent" : "",
    teal ? "teal" : "",
    dashed ? "dashed" : "",
    warn ? "warn" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls} style={style} onClick={onClick}>
      {children}
    </div>
  );
}

/* ── Pill chip ───────────────────────────────────────────────── */
export function Pill({
  children,
  active,
  ok,
  warn,
  onClick,
  className = "",
}: {
  children: React.ReactNode;
  active?: boolean;
  ok?: boolean;
  warn?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const cls = [
    "pill",
    active ? "active" : "",
    ok ? "ok" : "",
    warn ? "warn-pill" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <span className={cls} onClick={onClick}>
      {children}
    </span>
  );
}

/* ── Wire button ─────────────────────────────────────────────── */
export function WireBtn({
  children,
  primary,
  ghost,
  teal,
  small,
  full,
  disabled,
  type = "button",
  onClick,
  className = "",
  style,
}: {
  children: React.ReactNode;
  primary?: boolean;
  ghost?: boolean;
  teal?: boolean;
  small?: boolean;
  full?: boolean;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const cls = [
    "wire-btn",
    primary ? "primary" : "",
    ghost ? "ghost" : "",
    teal ? "teal" : "",
    small ? "small" : "",
    full ? "full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled} style={style}>
      {children}
    </button>
  );
}

/* ── Avatar ──────────────────────────────────────────────────── */
const AVATAR_COLORS = [
  "#2CC26330",
  "#4A8FF530",
  "#8825CC30",
  "#E0780030",
  "#2ECC7130",
  "#E6394630",
];

export function WireAvatar({
  letter,
  size = 32,
  color,
  index,
}: {
  letter: string;
  size?: number;
  color?: string;
  index?: number;
}) {
  const bg =
    color ?? (index !== undefined ? AVATAR_COLORS[index % AVATAR_COLORS.length] : "#2CC26330");
  const textColor = "#ffffff";
  return (
    <div
      className="wire-avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        background: bg,
        color: textColor,
      }}
    >
      {letter}
    </div>
  );
}

/* ── Chat bubble ─────────────────────────────────────────────── */
export function WireBubble({
  children,
  from = "agent",
  className = "",
}: {
  children: React.ReactNode;
  from?: "agent" | "user";
  className?: string;
}) {
  return (
    <div className={`wire-bubble ${from} ${className}`} style={{ alignSelf: from === "user" ? "flex-end" : "flex-start" }}>
      {children}
    </div>
  );
}

/* ── Section tiny label ──────────────────────────────────────── */
export function Tiny({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`tiny ${className}`}>{children}</div>;
}

/* ── KV row ──────────────────────────────────────────────────── */
export function KV({
  label,
  value,
  bold,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  bold?: boolean;
}) {
  return (
    <div className="kv">
      <span style={bold ? { fontWeight: 700 } : { color: "var(--ink-2)", fontSize: 13 }}>{label}</span>
      <span className="eur" style={bold ? { fontWeight: 700 } : undefined}>
        {value}
      </span>
    </div>
  );
}

/* ── Wire HR ─────────────────────────────────────────────────── */
export function WireHr() {
  return <hr className="wire-hr" />;
}

/* ── Top bar ─────────────────────────────────────────────────── */
export function WireTopBar({
  title,
  back,
  right,
}: {
  title: React.ReactNode;
  back?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="wire-topbar">
      <div style={{ minWidth: 40 }}>{back ?? null}</div>
      <div
        style={{
          fontSize: 17,
          fontWeight: 700,
          flex: 1,
          textAlign: "center",
          color: "var(--ink)",
          letterSpacing: "-0.3px",
        }}
      >
        {title}
      </div>
      <div style={{ minWidth: 40, textAlign: "right" }}>{right ?? null}</div>
    </div>
  );
}

/* ── Wire input ──────────────────────────────────────────────── */
export function WireInput({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <div>
      {label && (
        <label className="tiny" style={{ display: "block", marginBottom: 6 }}>
          {label}
        </label>
      )}
      <input className="wire-input" {...props} />
    </div>
  );
}
