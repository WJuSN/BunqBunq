"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { api, type NightOut } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { WireBox, Pill, WireBtn, WireAvatar, WireTopBar, WireInput, WireHr } from "@/components/ui/wire";

const VIBES = ["dinner", "cocktails", "bar", "dancing", "club", "chill", "live music", "late"];

export default function JoinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [night, setNight] = useState<NightOut | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{
    message: string;
    balance_cents?: number;
    required_cents?: number;
  } | null>(null);
  const [success, setSuccess] = useState<{ bunq_me_url: string; name: string; iban: string | null } | null>(null);

  const [rsvp, setRsvp] = useState<"yes" | "maybe" | "no">("yes");
  const [selectedVibes, setSelectedVibes] = useState<string[]>(["dinner", "cocktails"]);
  const [form, setForm] = useState({
    name: "",
    email: "",
    user_id: `user_${Math.random().toString(36).slice(2, 8)}`,
    bunq_monetary_account_id: "",
    location: "",
    dietary: "",
  });

  useEffect(() => {
    api.nightOuts.get(id).then(setNight).catch(() => null);
  }, [id]);

  function toggleVibe(v: string) {
    setSelectedVibes((cur) =>
      cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name) return;
    setLoading(true);
    setError(null);
    try {
      const participant = await api.participants.join(id, {
        name: form.name,
        email: form.email,
        user_id: form.user_id,
        bunq_monetary_account_id: form.bunq_monetary_account_id,
        preferences: {
          location: form.location,
          activities: selectedVibes,
          dietary: form.dietary,
        },
      });
      setSuccess({ bunq_me_url: participant.bunq_me_url ?? "", name: participant.name, iban: participant.bunq_monetary_account_id });
    } catch (err: unknown) {
      const apiErr = err as {
        status?: number;
        detail?: { message?: string; balance_cents?: number; required_cents?: number };
      };
      if (apiErr?.status === 402 && apiErr?.detail) {
        setError({
          message: apiErr.detail.message ?? "Insufficient balance",
          balance_cents: apiErr.detail.balance_cents,
          required_cents: apiErr.detail.required_cents,
        });
      } else {
        setError({ message: "Something went wrong. Try again." });
      }
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <main className="flex flex-col flex-1">
        <WireTopBar title="You're in!" />
        <div
          className="page-scroll"
          style={{ alignItems: "center", textAlign: "center", paddingTop: 32 }}
        >
          <div style={{ fontSize: 52 }}>🎉</div>
          <div
            style={{
              fontFamily: "var(--font-caveat)",
              fontSize: 28,
              fontWeight: 700,
              marginTop: 8,
            }}
          >
            Welcome, {success.name}!
          </div>
          <p className="muted" style={{ marginTop: 6, marginBottom: 20 }}>
            Pay your share to join the pool.
          </p>

          {success.bunq_me_url && (
            <WireBox accent style={{ width: "100%", textAlign: "center", padding: 16 }}>
              <div className="tiny" style={{ marginBottom: 6 }}>
                PAY YOUR SHARE
              </div>
              <div
                className="eur"
                style={{ fontSize: 26, color: "var(--accent)", marginBottom: 8 }}
              >
                {night ? formatCents(night.target_contribution_cents) : ""}
              </div>
              <a href={success.bunq_me_url} target="_blank" rel="noopener noreferrer">
                <WireBtn primary full>
                  Pay via Bunq.me →
                </WireBtn>
              </a>
            </WireBox>
          )}

          {success.iban && (
            <WireBox dashed style={{ width: "100%", textAlign: "left", marginTop: 8 }}>
              <div className="tiny" style={{ marginBottom: 4 }}>YOUR REFUND IBAN</div>
              <code style={{ fontSize: 11, color: "var(--accent-2)", wordBreak: "break-all" }}>
                {success.iban}
              </code>
              <p className="muted" style={{ marginTop: 4 }}>
                Settlement refunds will be sent to this Bunq sandbox account.
              </p>
            </WireBox>
          )}

          <div style={{ marginTop: 12, width: "100%" }}>
            <Link href={`/night/${id}`}>
              <WireBtn ghost full>
                View night out dashboard
              </WireBtn>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-col flex-1">
      <WireTopBar
        title="Join the night"
        back={
          <Link href={`/night/${id}`} className="tiny" style={{ color: "var(--ink-2)" }}>
            ← back
          </Link>
        }
      />

      <form onSubmit={submit} className="page-scroll">
        {/* Invite banner */}
        {night && (
          <WireBox accent>
            <div className="tiny" style={{ marginBottom: 4 }}>
              YOU&apos;RE INVITED
            </div>
            <div
              style={{ fontFamily: "var(--font-caveat)", fontSize: 20, fontWeight: 700 }}
            >
              {night.title}
            </div>
            <div className="muted">
              Hosted by {night.organiser_name} · {formatCents(night.target_contribution_cents)}{" "}
              per person
            </div>
          </WireBox>
        )}

        {/* Balance gate error */}
        {error && (
          <WireBox warn>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              <span style={{ fontSize: 20 }}>🚧</span>
              <div>
                <div
                  style={{
                    fontFamily: "var(--font-caveat)",
                    fontSize: 18,
                    fontWeight: 700,
                    color: "var(--accent)",
                  }}
                >
                  Balance too low
                </div>
                <p className="muted">{error.message}</p>
                {error.balance_cents !== undefined && (
                  <>
                    <WireHr />
                    <div className="kv">
                      <span>Your Bunq balance</span>
                      <span className="eur">{formatCents(error.balance_cents)}</span>
                    </div>
                    <div className="kv">
                      <span>Required (min)</span>
                      <span className="eur">{formatCents(error.required_cents ?? 0)}</span>
                    </div>
                  </>
                )}
                <p className="muted" style={{ marginTop: 6 }}>
                  Top up your Bunq account and try again.
                </p>
              </div>
            </div>
          </WireBox>
        )}

        {/* About you */}
        <WireBox>
          <div className="tiny" style={{ marginBottom: 10 }}>ABOUT YOU</div>

          <WireInput
            label="Your name"
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <div style={{ marginTop: 10 }}>
            <WireInput
              label="Email (optional)"
              type="email"
              placeholder="for notifications"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
        </WireBox>

        {/* RSVP */}
        <WireBox>
          <div className="tiny" style={{ marginBottom: 8 }}>CAN YOU MAKE IT?</div>
          <div style={{ display: "flex", gap: 8 }}>
            <Pill active={rsvp === "yes"} onClick={() => setRsvp("yes")}>
              ✓ Yes
            </Pill>
            <Pill active={rsvp === "maybe"} onClick={() => setRsvp("maybe")}>
              Maybe
            </Pill>
            <Pill active={rsvp === "no"} onClick={() => setRsvp("no")}>
              Can&apos;t make it
            </Pill>
          </div>
        </WireBox>

        {/* Vibes */}
        <WireBox>
          <div className="tiny" style={{ marginBottom: 8 }}>VIBES</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {VIBES.map((v) => (
              <Pill
                key={v}
                active={selectedVibes.includes(v)}
                onClick={() => toggleVibe(v)}
              >
                {v}
              </Pill>
            ))}
          </div>
        </WireBox>

        {/* Starting area */}
        <WireBox>
          <WireInput
            label="STARTING FROM (neighbourhood)"
            placeholder="e.g. De Pijp, city centre"
            value={form.location}
            onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
          />
          <div style={{ marginTop: 10 }}>
            <WireInput
              label="DIETARY / NOTES (optional)"
              placeholder="vegetarian, gluten-free…"
              value={form.dietary}
              onChange={(e) => setForm((f) => ({ ...f, dietary: e.target.value }))}
            />
          </div>
        </WireBox>

        {/* Advanced */}
        <WireBox dashed>
          <div className="tiny" style={{ marginBottom: 6 }}>BUNQ ACCOUNT (optional)</div>
          <WireInput
            placeholder="Monetary account ID for balance check"
            value={form.bunq_monetary_account_id}
            onChange={(e) => setForm((f) => ({ ...f, bunq_monetary_account_id: e.target.value }))}
          />
          <p className="muted" style={{ marginTop: 6 }}>
            Leave blank to use mock balance in sandbox mode.
          </p>
        </WireBox>

        <WireBtn primary full type="submit" disabled={loading} style={{ marginTop: 4 }}>
          {loading ? (
            <Loader2 className="animate-spin" style={{ width: 16, height: 16 }} />
          ) : (
            <>
              Confirm & pay{" "}
              {night ? formatCents(night.target_contribution_cents) : ""}
            </>
          )}
        </WireBtn>
      </form>
    </main>
  );
}
