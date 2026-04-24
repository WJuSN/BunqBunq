"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function CreatePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    title: "",
    organiser_name: "",
    organiser_id: `user_${Math.random().toString(36).slice(2, 8)}`,
    target_contribution_cents: 2000,
    low_balance_threshold_cents: 500,
    min_join_balance_cents: 2000,
    confirmation_quorum: 0.67,
  });

  function field(key: keyof typeof form) {
    return {
      value: form[key] as string | number,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((f) => ({
          ...f,
          [key]: e.target.type === "number" ? Number(e.target.value) : e.target.value,
        })),
    };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.organiser_name) return setError("Fill in all required fields");
    setLoading(true);
    setError("");
    try {
      const night = await api.nightOuts.create(form);
      router.push(`/night/${night.id}`);
    } catch {
      setError("Failed to create night out. Is the backend running?");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex flex-col flex-1 pb-8">
      <div className="bg-violet-600 text-white px-5 pt-10 pb-6">
        <Link href="/" className="flex items-center gap-1 text-violet-200 text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Back
        </Link>
        <h1 className="text-2xl font-black">Plan a night out</h1>
        <p className="text-violet-200 text-sm mt-1">Set the rules and invite your crew.</p>
      </div>

      <form onSubmit={submit} className="px-4 mt-5 flex flex-col gap-4">
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">Night title *</label>
              <Input placeholder="e.g. Alex's Birthday Bash" {...field("title")} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">Your name *</label>
              <Input placeholder="Organiser name" {...field("organiser_name")} required />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Pool rules</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">
                Target contribution per person (€)
              </label>
              <Input
                type="number"
                min={1}
                step={0.5}
                value={(form.target_contribution_cents / 100).toFixed(2)}
                onChange={(e) =>
                  setForm((f) => ({ ...f, target_contribution_cents: Math.round(Number(e.target.value) * 100) }))
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">
                Low-balance top-up threshold (€)
              </label>
              <Input
                type="number"
                min={0}
                step={0.5}
                value={(form.low_balance_threshold_cents / 100).toFixed(2)}
                onChange={(e) =>
                  setForm((f) => ({ ...f, low_balance_threshold_cents: Math.round(Number(e.target.value) * 100) }))
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">
                Minimum Bunq balance to join (€)
              </label>
              <Input
                type="number"
                min={0}
                step={0.5}
                value={(form.min_join_balance_cents / 100).toFixed(2)}
                onChange={(e) =>
                  setForm((f) => ({ ...f, min_join_balance_cents: Math.round(Number(e.target.value) * 100) }))
                }
              />
              <p className="text-xs text-zinc-400 mt-1">
                Friends below this Bunq balance will be blocked from joining.
              </p>
            </div>
          </CardContent>
        </Card>

        {error && <p className="text-red-600 text-sm px-1">{error}</p>}

        <Button type="submit" size="lg" disabled={loading} className="w-full mt-2">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Night Out"}
        </Button>
      </form>
    </main>
  );
}
