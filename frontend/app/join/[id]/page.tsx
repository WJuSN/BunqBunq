"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ChevronLeft } from "lucide-react";
import { api, type NightOut } from "@/lib/api";
import { getOrCreateUserId } from "@/lib/user";
import { useUser } from "@/lib/user-context";
import { formatCents } from "@/lib/utils";
import { t } from "@/lib/toast";
import { PageTransition } from "@/components/motion/page-transition";
import { SlideIn, PopIn, FadeList, FadeItem } from "@/components/motion/fade-stagger";

const VIBES = ["dinner", "cocktails", "bar", "dancing", "club", "chill", "live music", "late"];

export default function JoinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useUser();
  const [night, setNight] = useState<NightOut | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{
    message: string;
    balance_cents?: number;
    required_cents?: number;
  } | null>(null);
  const [success, setSuccess] = useState<{
    bunq_me_url: string;
    name: string;
    iban: string | null;
  } | null>(null);

  const [rsvp, setRsvp] = useState<"yes" | "maybe" | "no">("yes");
  const [selectedVibes, setSelectedVibes] = useState<string[]>(["dinner", "cocktails"]);
  useEffect(() => {
    getOrCreateUserId().then((id) =>
      setForm((f) => ({ ...f, user_id: id }))
    );
  }, []);

  const [form, setForm] = useState({
    name: "",
    email: "",
    user_id: "",
    bunq_monetary_account_id: "",
    location: "",
    dietary: "",
  });

  // Pre-fill name from logged-in sandbox user
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || user.name, user_id: f.user_id || user.id }));
  }, [user]);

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
      // Sandbox: simulate payment so the dashboard reflects the contribution immediately
      try {
        await api.bunq.sandboxTopup({
          night_id: id,
          participant_name: participant.name,
          amount_cents: night?.target_contribution_cents ?? 5000,
        });
      } catch {
        // Best-effort — ignore if topup fails (real Bunq would use webhook)
      }
      t.joined(participant.name);
      setSuccess({
        bunq_me_url: participant.bunq_me_url ?? "",
        name: participant.name,
        iban: participant.bunq_monetary_account_id,
      });
    } catch (err: unknown) {
      const apiErr = err as {
        status?: number;
        detail?: { message?: string; balance_cents?: number; required_cents?: number };
      };
      if (apiErr?.status === 402 && apiErr?.detail) {
        const have = apiErr.detail.balance_cents !== undefined ? `€${((apiErr.detail.balance_cents ?? 0) / 100).toFixed(2)}` : "?";
        const need = apiErr.detail.required_cents !== undefined ? `€${((apiErr.detail.required_cents ?? 0) / 100).toFixed(2)}` : "?";
        t.balanceLow(have, need);
        setError({
          message: apiErr.detail.message ?? "Insufficient balance",
          balance_cents: apiErr.detail.balance_cents,
          required_cents: apiErr.detail.required_cents,
        });
      } else {
        t.networkErr("Something went wrong. Try again.");
        setError({ message: "Something went wrong. Try again." });
      }
    } finally {
      setLoading(false);
    }
  }

  /* ── Success state ── */
  if (success) {
    return (
      <SlideIn>
      <div className="flex flex-col bg-black min-h-full text-white">
        <div className="h-11" />
        <header className="px-4 flex items-center justify-between h-12 mb-2">
          <div className="w-8" />
          <h1 className="text-[17px] font-semibold">You&apos;re in! 🎉</h1>
          <div className="w-8" />
        </header>

        <div className="px-4 pb-8 flex flex-col gap-3 items-center text-center">
          <PopIn delay={0.1}><div className="text-[52px] mt-4 mb-2">🎉</div></PopIn>
          <PopIn delay={0.2}><p className="text-[26px] font-black text-white leading-tight">Welcome, {success.name}!</p></PopIn>
          <p className="text-[13px] text-[#7A7A7A] mb-2">Pay your share to join the pool.</p>

          {success.bunq_me_url && (
            <div
              className="w-full rounded-2xl p-5"
              style={{ background: "#1B4D35", border: "1px solid #2CC26330" }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider mb-2" style={{ color: "#66D490" }}>
                Pay your share
              </p>
              <p className="text-[32px] font-black mb-4 tabular-nums" style={{ color: "#2CC263" }}>
                {night ? formatCents(night.target_contribution_cents) : ""}
              </p>
              <a href={success.bunq_me_url} target="_blank" rel="noopener noreferrer" className="block">
                <button
                  className="w-full py-[14px] rounded-xl font-bold text-[16px] text-white"
                  style={{ backgroundColor: "#2CC263" }}
                >
                  Pay via Bunq.me →
                </button>
              </a>
            </div>
          )}

          {success.iban && (
            <div className="w-full bg-[#1C1C1E] rounded-2xl p-4 text-left border border-dashed border-[#2C2C2E]">
              <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-2">Your refund IBAN</p>
              <code className="text-[11px] break-all" style={{ color: "#4A8FF5" }}>{success.iban}</code>
              <p className="text-[12px] text-[#7A7A7A] mt-2 leading-snug">
                Settlement refunds will be sent to this Bunq sandbox account.
              </p>
            </div>
          )}

          <Link href={`/night/${id}`} className="w-full">
            <button className="w-full py-[14px] rounded-2xl bg-[#1C1C1E] text-[#4A8FF5] font-bold text-[15px]">
              View night out dashboard
            </button>
          </Link>
        </div>
      </div>
      </SlideIn>
    );
  }

  /* ── Join form ── */
  return (
    <PageTransition>
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <Link href={`/night/${id}`} className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="text-[17px] font-semibold">Join the night</h1>
        <div className="w-8" />
      </header>

      <form onSubmit={submit} className="px-4 pb-8 flex flex-col gap-3">
        {/* Invite banner */}
        {night && (
          <div
            className="rounded-2xl p-4"
            style={{ background: "#1B4D35", border: "1px solid #2CC26330" }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: "#66D490" }}>
              You&apos;re invited
            </p>
            <p className="text-white font-bold text-[18px] leading-snug">{night.title}</p>
            <p className="text-[13px] mt-1" style={{ color: "#66D490" }}>
              Hosted by {night.organiser_name} · {formatCents(night.target_contribution_cents)} per person
            </p>
          </div>
        )}

        {/* Balance error */}
        {error && (
          <div
            className="rounded-2xl p-4"
            style={{ background: "#2D1500", border: "1px solid #E0780040" }}
          >
            <div className="flex gap-3 items-start">
              <span className="text-[20px]">🚧</span>
              <div className="flex-1">
                <p className="text-[17px] font-bold mb-1" style={{ color: "#E07800" }}>Balance too low</p>
                <p className="text-[13px] text-[#7A7A7A] leading-snug">{error.message}</p>
                {error.balance_cents !== undefined && (
                  <>
                    <div className="h-px bg-[#2C2C2E] my-3" />
                    <div className="flex justify-between text-[13px] mb-1">
                      <span className="text-[#7A7A7A]">Your Bunq balance</span>
                      <span className="text-white font-bold tabular-nums">{formatCents(error.balance_cents)}</span>
                    </div>
                    <div className="flex justify-between text-[13px]">
                      <span className="text-[#7A7A7A]">Required (min)</span>
                      <span className="text-white font-bold tabular-nums">{formatCents(error.required_cents ?? 0)}</span>
                    </div>
                  </>
                )}
                <p className="text-[12px] text-[#7A7A7A] mt-3">Top up your Bunq account and try again.</p>
              </div>
            </div>
          </div>
        )}

        {/* About you */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-4">About you</p>
          <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">Your name</label>
          <input
            className="wire-input mb-3"
            placeholder="Full name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">Email (optional)</label>
          <input
            type="email"
            className="wire-input"
            placeholder="for notifications"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
        </div>

        {/* RSVP */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-3">Can you make it?</p>
          <div className="flex gap-2">
            {(["yes", "maybe", "no"] as const).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setRsvp(val)}
                className="flex-1 py-2 rounded-xl text-[13px] font-semibold transition-colors"
                style={{
                  backgroundColor: rsvp === val ? "#2CC26320" : "#2A2A2A",
                  color: rsvp === val ? "#2CC263" : "#7A7A7A",
                }}
              >
                {val === "yes" ? "✓ Yes" : val === "maybe" ? "Maybe" : "Can't make it"}
              </button>
            ))}
          </div>
        </div>

        {/* Vibes */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-3">Vibes</p>
          <div className="flex flex-wrap gap-2">
            {VIBES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => toggleVibe(v)}
                className="px-3 py-1.5 rounded-full text-[13px] font-semibold transition-colors"
                style={{
                  backgroundColor: selectedVibes.includes(v) ? "#2CC26320" : "#2A2A2A",
                  color: selectedVibes.includes(v) ? "#2CC263" : "#7A7A7A",
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* Starting area */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">
            Starting from (neighbourhood)
          </label>
          <input
            className="wire-input mb-3"
            placeholder="e.g. De Pijp, city centre"
            value={form.location}
            onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
          />
          <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">
            Dietary / notes (optional)
          </label>
          <input
            className="wire-input"
            placeholder="vegetarian, gluten-free…"
            value={form.dietary}
            onChange={(e) => setForm((f) => ({ ...f, dietary: e.target.value }))}
          />
        </div>

        {/* Bunq account */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-2">Bunq account (optional)</p>
          <input
            className="wire-input"
            placeholder="Monetary account ID for balance check"
            value={form.bunq_monetary_account_id}
            onChange={(e) => setForm((f) => ({ ...f, bunq_monetary_account_id: e.target.value }))}
          />
          <p className="text-[12px] text-[#7A7A7A] mt-2 leading-snug">
            Leave blank to use mock balance in sandbox mode.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-[16px] rounded-2xl font-bold text-[16px] text-white disabled:opacity-40 active:scale-[0.97] transition-transform"
          style={{ backgroundColor: "#2CC263" }}
        >
          {loading ? (
            <Loader2 className="animate-spin w-5 h-5 mx-auto" />
          ) : (
            <>Confirm & pay {night ? formatCents(night.target_contribution_cents) : ""}</>
          )}
        </button>
      </form>
    </div>
    </PageTransition>
  );
}
