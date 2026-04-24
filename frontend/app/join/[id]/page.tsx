"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Loader2, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function JoinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; balance_cents?: number; required_cents?: number } | null>(null);
  const [success, setSuccess] = useState<{ bunq_me_url: string; name: string } | null>(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    user_id: `user_${Math.random().toString(36).slice(2, 8)}`,
    bunq_monetary_account_id: "",
    preferences: {
      location: "",
      activities: "",
      dietary: "",
    },
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name) return;
    setLoading(true);
    setError(null);
    try {
      const participant = await api.participants.join(id, {
        ...form,
        preferences: {
          location: form.preferences.location,
          activities: form.preferences.activities.split(",").map((s) => s.trim()).filter(Boolean),
          dietary: form.preferences.dietary,
        },
      });
      setSuccess({ bunq_me_url: participant.bunq_me_url ?? "", name: participant.name });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; detail?: { message?: string; balance_cents?: number; required_cents?: number } };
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
      <main className="flex flex-col flex-1 pb-8 px-4 pt-12">
        <div className="text-center">
          <div className="text-5xl mb-4">🎉</div>
          <h1 className="text-2xl font-black text-zinc-900">You&apos;re in!</h1>
          <p className="text-zinc-500 mt-2 text-sm">Pay your share to join the pool, {success.name}.</p>
          {success.bunq_me_url && (
            <a href={success.bunq_me_url} target="_blank" rel="noopener noreferrer">
              <Button size="lg" className="w-full mt-6">
                Pay via Bunq.me →
              </Button>
            </a>
          )}
          <Link href={`/night/${id}`}>
            <Button variant="ghost" className="w-full mt-3 text-zinc-500">
              View night out
            </Button>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-col flex-1 pb-8">
      <div className="bg-violet-600 text-white px-5 pt-10 pb-6">
        <Link href={`/night/${id}`} className="flex items-center gap-1 text-violet-200 text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Back
        </Link>
        <h1 className="text-2xl font-black">Join the night</h1>
        <p className="text-violet-200 text-sm mt-1">Tell us about yourself and your preferences.</p>
      </div>

      {error && (
        <div className="mx-4 mt-4 p-4 bg-red-50 border border-red-200 rounded-xl flex gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-700 text-sm">{error.message}</p>
            {error.balance_cents !== undefined && (
              <p className="text-xs text-red-500 mt-1">
                Your balance: {formatCents(error.balance_cents)} · Required: {formatCents(error.required_cents ?? 0)}
              </p>
            )}
            <p className="text-xs text-red-500 mt-1">Top up your Bunq account and try again.</p>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="px-4 mt-5 flex flex-col gap-4">
        <Card>
          <CardHeader><CardTitle>About you</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">Your name *</label>
              <Input
                placeholder="Full name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">Email (optional)</label>
              <Input
                type="email"
                placeholder="for notifications"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">
                Bunq monetary account ID (optional)
              </label>
              <Input
                placeholder="e.g. 12345"
                value={form.bunq_monetary_account_id}
                onChange={(e) => setForm((f) => ({ ...f, bunq_monetary_account_id: e.target.value }))}
              />
              <p className="text-xs text-zinc-400 mt-1">
                Needed for balance check. Leave blank to use mock balance.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Preferences</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">Preferred area / neighbourhood</label>
              <Input
                placeholder="e.g. Leidseplein, city centre"
                value={form.preferences.location}
                onChange={(e) => setForm((f) => ({ ...f, preferences: { ...f.preferences, location: e.target.value } }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">Activities (comma-separated)</label>
              <Input
                placeholder="e.g. cocktails, live music, dancing"
                value={form.preferences.activities}
                onChange={(e) => setForm((f) => ({ ...f, preferences: { ...f.preferences, activities: e.target.value } }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">Dietary requirements</label>
              <Input
                placeholder="e.g. vegetarian, gluten-free"
                value={form.preferences.dietary}
                onChange={(e) => setForm((f) => ({ ...f, preferences: { ...f.preferences, dietary: e.target.value } }))}
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" size="lg" disabled={loading} className="w-full mt-2">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Join Night Out"}
        </Button>
      </form>
    </main>
  );
}
