"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Moon, Users, Wallet, Settings } from "lucide-react";
import { api, type NightOut } from "@/lib/api";
import { formatCents, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_VARIANT: Record<string, "default" | "success" | "warning" | "destructive" | "secondary"> = {
  draft: "secondary",
  collecting: "default",
  planning: "warning",
  awaiting_confirm: "warning",
  confirmed: "success",
  live: "success",
  settling: "warning",
  done: "secondary",
};

export default function HomePage() {
  const [nights, setNights] = useState<NightOut[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.nightOuts.list().then(setNights).finally(() => setLoading(false));
  }, []);

  return (
    <main className="flex flex-col flex-1 pb-6">
      {/* Hero */}
      <div className="bg-violet-600 text-white px-5 pt-12 pb-8">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <Moon className="w-6 h-6" />
            <span className="text-sm font-semibold tracking-wide uppercase opacity-80">Night Out Pool</span>
          </div>
          <Link href="/bunq" className="flex items-center gap-1 text-violet-200 hover:text-white text-xs">
            <Settings className="w-3.5 h-3.5" /> Bunq
          </Link>
        </div>
        <h1 className="text-3xl font-black leading-tight">
          Split nights.<br />Not friendships.
        </h1>
        <p className="mt-2 text-violet-200 text-sm">
          Pool money, plan with AI, settle fairly — powered by Bunq.
        </p>
        <Link href="/create">
          <Button size="lg" className="mt-5 w-full bg-white text-violet-700 hover:bg-violet-50">
            <Plus className="w-5 h-5" />
            Plan a Night Out
          </Button>
        </Link>
      </div>

      {/* Night list */}
      <div className="px-4 mt-6 flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide px-1">Your nights</h2>

        {loading && (
          <div className="text-center py-12 text-zinc-400 text-sm">Loading…</div>
        )}

        {!loading && nights.length === 0 && (
          <div className="text-center py-12">
            <Moon className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <p className="text-zinc-500 text-sm">No nights yet. Create your first one!</p>
          </div>
        )}

        {nights.map((n) => (
          <Link key={n.id} href={`/night/${n.id}`}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{n.title}</CardTitle>
                  <Badge variant={STATUS_VARIANT[n.status] ?? "secondary"}>
                    {n.status.replace("_", " ")}
                  </Badge>
                </div>
                <p className="text-xs text-zinc-500">by {n.organiser_name} · {formatDate(n.created_at)}</p>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 text-sm">
                  <div className="flex items-center gap-1 text-zinc-600">
                    <Wallet className="w-3.5 h-3.5 text-violet-500" />
                    <span className="font-semibold">{formatCents(n.pool_balance_cents)}</span>
                    <span className="text-zinc-400">pool</span>
                  </div>
                  <div className="flex items-center gap-1 text-zinc-600">
                    <Users className="w-3.5 h-3.5 text-violet-500" />
                    <span className="font-semibold">{n.participants.length}</span>
                    <span className="text-zinc-400">people</span>
                  </div>
                  <div className="text-zinc-400 text-xs self-center">
                    target {formatCents(n.target_contribution_cents)} pp
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}
