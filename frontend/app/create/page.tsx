"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, ChevronLeft } from "lucide-react";
import { api } from "@/lib/api";
import { getOrCreateUserId } from "@/lib/user";
import { t } from "@/lib/toast";
import { PageTransition } from "@/components/motion/page-transition";
import { FadeList, FadeItem } from "@/components/motion/fade-stagger";

const QUORUM_OPTIONS = [
  { label: "3/4", value: 0.75 },
  { label: "2/3", value: 0.67 },
  { label: "All", value: 1.0 },
];

export default function CreatePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getOrCreateUserId().then((id) =>
      setForm((f) => ({ ...f, organiser_id: id }))
    );
  }, []);

  const [form, setForm] = useState({
    title: "",
    organiser_name: "",
    organiser_id: "",
    target_contribution_cents: 7000,
    low_balance_threshold_cents: 5000,
    min_join_balance_cents: 5000,
    confirmation_quorum: 0.67,
  });

  function setField<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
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
      t.created(night.title);
      router.push(`/night/${night.id}`);
    } catch {
      t.networkErr("Failed to create. Is the backend running?");
      setError("Failed to create. Is the backend running?");
      setLoading(false);
    }
  }

  return (
    <PageTransition>
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <Link href="/pool" className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="text-[17px] font-semibold">Plan a night out</h1>
        <div className="w-8" />
      </header>

      <form onSubmit={submit} className="px-4 pb-8 flex flex-col gap-3">
        {/* Basics */}
        <FadeList className="flex flex-col gap-3">
        <FadeItem><div className="bg-[#1C1C1E] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-4">The basics</p>

          <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">
            Night title
          </label>
          <input
            className="wire-input mb-3"
            placeholder="e.g. Lina's birthday 🎉"
            value={form.title}
            onChange={(e) => setField("title", e.target.value)}
            required
          />

          <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">
            Your name (organiser)
          </label>
          <input
            className="wire-input"
            placeholder="Sam"
            value={form.organiser_name}
            onChange={(e) => setField("organiser_name", e.target.value)}
            required
          />
        </div></FadeItem>

        <FadeItem><div className="bg-[#1C1C1E] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-4">Pool rules</p>

          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { label: "€ / person", key: "target_contribution_cents" as const },
              { label: "Min balance", key: "min_join_balance_cents" as const },
              { label: "Top-up at",  key: "low_balance_threshold_cents" as const },
            ].map(({ label, key }) => (
              <div key={key}>
                <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">
                  {label}
                </label>
                <input
                  type="number"
                  className="wire-input"
                  min={0}
                  step={5}
                  value={(form[key] / 100).toFixed(0)}
                  onChange={(e) => setField(key, Math.round(Number(e.target.value) * 100))}
                />
              </div>
            ))}
          </div>

          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-2">
            Quorum to lock plan
          </p>
          <div className="flex gap-2">
            {QUORUM_OPTIONS.map((opt) => {
              const active = Math.abs(form.confirmation_quorum - opt.value) < 0.01;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setField("confirmation_quorum", opt.value)}
                  className="flex-1 py-2 rounded-xl text-[13px] font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? "#2CC26320" : "#2A2A2A",
                    color: active ? "#2CC263" : "#7A7A7A",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div></FadeItem>

        <FadeItem><div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
          <p className="text-[13px] text-[#7A7A7A] leading-snug">
            We&apos;ll create a bunq.me link per friend and check their balance on join.
            Min balance gate ensures everyone can cover their share.
          </p>
        </div></FadeItem>

        {error && <FadeItem><p className="text-[13px]" style={{ color: "#E07800" }}>{error}</p></FadeItem>}

        <FadeItem><button
          type="submit"
          disabled={loading}
          className="w-full py-[16px] rounded-2xl font-bold text-[16px] text-white disabled:opacity-40 active:scale-[0.97] transition-transform"
          style={{ backgroundColor: "#2CC263" }}
        >
          {loading ? <Loader2 className="animate-spin w-5 h-5 mx-auto" /> : "Create & share →"}
        </button></FadeItem>
        </FadeList>
      </form>
    </div>
    </PageTransition>
  );
}
