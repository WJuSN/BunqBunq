"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronLeft, Wallet, Users, Map, Receipt, BarChart2,
  Loader2, Copy, CheckCircle, AlertTriangle, UserX,
} from "lucide-react";
import { api, type NightOut, type Participant } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_COLOR: Record<string, string> = {
  invited: "secondary",
  balance_blocked: "destructive",
  joined: "default",
  confirmed: "success",
  withdrawn: "secondary",
};

function ParticipantRow({
  p,
  nightId,
  onUpdate,
}: {
  p: Participant;
  nightId: string;
  onUpdate: () => void;
}) {
  const [loading, setLoading] = useState(false);

  async function confirm() {
    setLoading(true);
    await api.participants.patch(nightId, p.id, { status: "confirmed" });
    onUpdate();
    setLoading(false);
  }

  async function withdraw() {
    if (!confirm("Withdraw from this night out?")) return;
    setLoading(true);
    await api.participants.patch(nightId, p.id, { status: "withdrawn" });
    onUpdate();
    setLoading(false);
  }

  return (
    <div className="flex items-center justify-between py-2 border-b border-zinc-100 last:border-0">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-sm">
          {p.name[0]?.toUpperCase()}
        </div>
        <div>
          <p className="text-sm font-semibold text-zinc-900">{p.name}</p>
          <p className="text-xs text-zinc-400">{formatCents(p.contributed_cents)} contributed</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={(STATUS_COLOR[p.status] ?? "secondary") as "default" | "success" | "warning" | "destructive" | "secondary"}>
          {p.status.replace("_", " ")}
        </Badge>
        {p.status === "joined" && !loading && (
          <button onClick={confirm} className="text-emerald-600 hover:text-emerald-700" title="Confirm">
            <CheckCircle className="w-4 h-4" />
          </button>
        )}
        {(p.status === "joined" || p.status === "confirmed") && !loading && (
          <button onClick={withdraw} className="text-red-400 hover:text-red-500" title="Withdraw">
            <UserX className="w-4 h-4" />
          </button>
        )}
        {loading && <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />}
      </div>
    </div>
  );
}

export default function NightPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [night, setNight] = useState<NightOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [spendLoading, setSpendLoading] = useState(false);
  const [spendForm, setSpendForm] = useState({ amount: "", description: "" });
  const [topupNeeded, setTopupNeeded] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.nightOuts.get(id),
      api.nightOuts.topupNeeded(id),
    ]).then(([n, topup]) => {
      setNight(n);
      setTopupNeeded(topup.needs_topup);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  async function copyInvite() {
    await navigator.clipboard.writeText(`${window.location.origin}/join/${id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function recordSpend(e: React.FormEvent) {
    e.preventDefault();
    if (!spendForm.amount) return;
    setSpendLoading(true);
    await api.nightOuts.spend(id, {
      amount_cents: Math.round(Number(spendForm.amount) * 100),
      description: spendForm.description || "Pool spend",
    });
    setSpendForm({ amount: "", description: "" });
    load();
    setSpendLoading(false);
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-violet-600" />
      </div>
    );
  }

  if (!night) {
    return <div className="p-6 text-center text-zinc-500">Night out not found.</div>;
  }

  const joinUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/join/${id}`;
  const activeParticipants = night.participants.filter(
    (p) => p.status !== "withdrawn" && p.status !== "balance_blocked"
  );

  return (
    <main className="flex flex-col flex-1 pb-8">
      <div className="bg-violet-600 text-white px-5 pt-10 pb-6">
        <Link href="/" className="flex items-center gap-1 text-violet-200 text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Home
        </Link>
        <h1 className="text-2xl font-black leading-tight">{night.title}</h1>
        <p className="text-violet-200 text-sm mt-0.5">by {night.organiser_name}</p>
        <div className="mt-3 flex gap-2">
          <Badge className="bg-white/20 text-white border-0">{night.status.replace("_", " ")}</Badge>
          <Badge className="bg-white/20 text-white border-0">{night.participants.length} people</Badge>
        </div>
      </div>

      <div className="px-4 mt-5 flex flex-col gap-4">
        {/* Pool balance card */}
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-500 font-semibold uppercase tracking-wide">Pool balance</p>
                <p className="text-3xl font-black text-zinc-900 mt-0.5">
                  {formatCents(night.pool_balance_cents)}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  target {formatCents(night.target_contribution_cents)} pp
                </p>
              </div>
              <Wallet className="w-10 h-10 text-violet-200" />
            </div>
            {topupNeeded && (
              <div className="mt-3 flex items-center gap-2 p-2 bg-amber-50 rounded-lg border border-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                <p className="text-xs text-amber-700 font-medium">
                  Pool balance is low — time to top up!
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick actions */}
        <div className="grid grid-cols-3 gap-2">
          <Link href={`/night/${id}/plan`} className="contents">
            <button className="flex flex-col items-center gap-1.5 p-3 bg-white rounded-xl border border-zinc-200 hover:bg-violet-50 transition-colors">
              <Map className="w-6 h-6 text-violet-600" />
              <span className="text-xs font-semibold text-zinc-700">Plan</span>
            </button>
          </Link>
          <Link href={`/night/${id}/receipts`} className="contents">
            <button className="flex flex-col items-center gap-1.5 p-3 bg-white rounded-xl border border-zinc-200 hover:bg-violet-50 transition-colors">
              <Receipt className="w-6 h-6 text-violet-600" />
              <span className="text-xs font-semibold text-zinc-700">Receipts</span>
            </button>
          </Link>
          <Link href={`/night/${id}/settle`} className="contents">
            <button className="flex flex-col items-center gap-1.5 p-3 bg-white rounded-xl border border-zinc-200 hover:bg-violet-50 transition-colors">
              <BarChart2 className="w-6 h-6 text-violet-600" />
              <span className="text-xs font-semibold text-zinc-700">Settle</span>
            </button>
          </Link>
        </div>

        {/* Invite */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Invite friends</CardTitle></CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <input
                readOnly
                value={joinUrl}
                className="flex-1 text-xs bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-zinc-600 truncate"
              />
              <Button size="sm" variant="outline" onClick={copyInvite}>
                {copied ? <CheckCircle className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Record spend */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Record pool spend</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={recordSpend} className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="€ amount"
                  value={spendForm.amount}
                  onChange={(e) => setSpendForm((f) => ({ ...f, amount: e.target.value }))}
                  className="w-28 text-sm bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-zinc-900"
                />
                <input
                  placeholder="Description"
                  value={spendForm.description}
                  onChange={(e) => setSpendForm((f) => ({ ...f, description: e.target.value }))}
                  className="flex-1 text-sm bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-zinc-900"
                />
              </div>
              <Button type="submit" size="sm" disabled={spendLoading}>
                {spendLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : "Record"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Participants */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Users className="w-4 h-4" /> Participants ({activeParticipants.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {night.participants.length === 0 ? (
              <p className="text-sm text-zinc-400">No participants yet. Share the invite link!</p>
            ) : (
              night.participants.map((p) => (
                <ParticipantRow key={p.id} p={p} nightId={id} onUpdate={load} />
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
