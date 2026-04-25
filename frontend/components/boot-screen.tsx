"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const SVG = "/47650-1642508793-bunq_colors-7abb59.svg";
const STORAGE_KEY = "mates_selected_user";

// Module-level flag resets on every page refresh, persists across SPA navigations.
let bootPlayed = false;

export function BootScreen() {
  const [show, setShow] = useState(false);
  const [opacity, setOpacity] = useState(0);
  const router = useRouter();

  useEffect(() => {
    if (bootPlayed) return;
    bootPlayed = true;

    setShow(true);

    // Double-RAF ensures the opacity:0 paint lands before the transition starts.
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => setOpacity(1))
    );

    // fade-in 800ms + hold 1600ms → start fade-out
    const fadeOut = setTimeout(() => setOpacity(0), 800 + 1600);

    // fade-out 800ms → unmount; then redirect to /login if no user picked yet
    const unmount = setTimeout(() => {
      setShow(false);
      try {
        if (!localStorage.getItem(STORAGE_KEY)) {
          router.push("/login");
        }
      } catch {}
    }, 800 + 1600 + 800);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(fadeOut);
      clearTimeout(unmount);
    };
  }, [router]);

  if (!show) return null;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 100,
        opacity,
        transition: "opacity 0.8s ease-in-out",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        // Block interaction while visible; allow through while fading out
        pointerEvents: opacity === 0 ? "none" : "auto",
      }}
    >
      {/* Full-bleed stretched background — img+objectFit:fill overrides SVG's own aspect ratio */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={SVG}
        alt=""
        aria-hidden
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "fill",
          display: "block",
        }}
      />

      {/* Subtle darkening overlay for contrast */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,0.12)",
        }}
      />

      {/* Center logo — same SVG as a rounded app-icon card */}
      <img
        src={SVG}
        alt="bunq MATES"
        draggable={false}
        style={{
          position: "relative",
          zIndex: 1,
          width: 176,
          height: 176,
          borderRadius: 44,
          border: "3px solid rgba(255,255,255,0.85)",
          boxShadow:
            "0 16px 60px rgba(0,0,0,0.45), 0 4px 18px rgba(0,0,0,0.3)",
          userSelect: "none",
          display: "block",
        }}
      />

      {/* MATES — bottom-center */}
      <div
        style={{
          position: "absolute",
          bottom: 64,
          left: 0,
          right: 0,
          textAlign: "center",
          zIndex: 1,
          // Offset the trailing letter-spacing so text is visually centred
          paddingLeft: "0.32em",
        }}
      >
        <span
          style={{
            color: "#ffffff",
            fontSize: 42,
            fontWeight: 900,
            letterSpacing: "0.32em",
            textShadow:
              "0 2px 20px rgba(0,0,0,0.55), 0 1px 4px rgba(0,0,0,0.4)",
            fontFamily:
              "var(--font-geist-sans, -apple-system, ui-sans-serif, sans-serif)",
            lineHeight: 1,
          }}
        >
          MATES
        </span>
      </div>
    </div>
  );
}
