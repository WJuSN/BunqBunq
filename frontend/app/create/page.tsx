"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { WireBox, Pill, WireBtn, WireTopBar, WireInput } from "@/components/ui/wire";

const QUORUM_OPTIONS = [
  { label: "3/4", value: 0.75 },
  { label: "2/3", value: 0.67 },
  { label: "All", value: 1.0 },
];

export default function CreatePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    title: "",
    organiser_name: "",
    organiser_id: `user_${Math.random().toString(36).slice(2, 8)}`,
    target_contribution_cents: 7000,
    low_balance_threshold_cents: 5000,
    min_join_balance_cents: 5000,
    confirmation_quorum: 0.67,
  });

  function setField<K extends keyof typeof form>(key: K, val: typeof form[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.organiser_name) {
      setError("Fill in title and your name.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const night = await api.nightOuts.create(form);
      router.push(`/night/${night.id}`);
    } catch {
      setError("Failed to create. Is the backend running?");
      setLoading(false);
    }
  }

  return (
    <main className="flex flex-col flex-1">
      <WireTopBar
        title="Plan a night out"
        back={<Link href="/" className="tiny" style={{ color: "var(--ink-2)", cursor: "pointer" }}>← back</Link>}
      />

      <form onSubmit={submit} className="page-scroll">
        {/* Express card */}
        <WireBox style={{ background: "var(--paper-2)", padding: 16 }}>
          <div className="tiny" style={{ marginBottom: 12 }}>THE BASICS</div>

          <WireInput
            label="Night title"
            placeholder="e.g. Lina's birthday 🎉"
            value={form.title}
            onChange={(e) => setField("title", e.target.value)}
            required
          />

          <div style={{ marginTop: 12 }}>
            <WireInput
              label="Your name (organiser)"
              placeholder="Sam"
              value={form.organiser_name}
              onChange={(e) => setField("organiser_name", e.target.value)}
              required
            />
          </div>
        </WireBox>

        {/* Numbers */}
        <WireBox>
          <div className="tiny" style={{ marginBottom: 10 }}>POOL RULES</div>

          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div className="tiny" style={{ marginBottom: 4 }}>€ / PERSON</div>
              <input
                type="number"
                className="wire-input"
                min={1}
                step={5}
                value={(form.target_contribution_cents / 100).toFixed(0)}
                onChange={(e) =>
                  setField("target_contribution_cents", Math.round(Number(e.target.value) * 100))
                }
              />
            </div>
            <div style={{ flex: 1 }}>
              <div className="tiny" style={{ marginBottom: 4 }}>MIN BALANCE</div>
              <input
                type="number"
                className="wire-input"
                min={0}
                step={5}
                value={(form.min_join_balance_cents / 100).toFixed(0)}
                onChange={(e) =>
                  setField("min_join_balance_cents", Math.round(Number(e.target.value) * 100))
                }
              />
            </div>
            <div style={{ flex: 1 }}>
              <div className="tiny" style={{ marginBottom: 4 }}>TOP-UP AT</div>
              <input
                type="number"
                className="wire-input"
                min={0}
                step={5}
                value={(form.low_balance_threshold_cents / 100).toFixed(0)}
                onChange={(e) =>
                  setField("low_balance_threshold_cents", Math.round(Number(e.target.value) * 100))
                }
              />
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <div className="tiny" style={{ marginBottom: 6 }}>QUORUM TO LOCK PLAN</div>
            <div style={{ display: "flex", gap: 8 }}>
              {QUORUM_OPTIONS.map((opt) => (
                <Pill
                  key={opt.label}
                  active={Math.abs(form.confirmation_quorum - opt.value) < 0.01}
                  onClick={() => setField("confirmation_quorum", opt.value)}
                >
                  {opt.label}
                </Pill>
              ))}
            </div>
          </div>
        </WireBox>

        <WireBox dashed>
          <p className="muted">
            We&apos;ll create a bunq.me link per friend and check their balance on join.
            Min balance gate ensures everyone can cover their share.
          </p>
        </WireBox>

        {error && (
          <div style={{ color: "var(--accent)", fontSize: 13, padding: "4px 0" }}>{error}</div>
        )}

        <WireBtn primary full type="submit" disabled={loading} style={{ marginTop: 4 }}>
          {loading ? <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} /> : "Create & share →"}
        </WireBtn>
      </form>
    </main>
  );
}
