"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Loader2, Sparkles, MapPin, Clock, ExternalLink } from "lucide-react";
import { api, type Plan, type PlanEvent } from "@/lib/api";
import { formatCents } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

function EventCard({ event }: { event: PlanEvent }) {
  return (
    <div className="border border-zinc-100 rounded-xl p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 mb-0.5">
            <Clock className="w-3.5 h-3.5 text-violet-500" />
            <span className="text-xs font-bold text-violet-600">{event.time}</span>
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{event.venue_type}</Badge>
          </div>
          <h3 className="font-bold text-zinc-900">{event.venue_name}</h3>
          <div className="flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3 text-zinc-400" />
            <span className="text-xs text-zinc-500">{event.address}</span>
          </div>
          {event.notes && (
            <p className="text-xs text-zinc-400 mt-1 italic">{event.notes}</p>
          )}
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-sm font-bold text-zinc-900">{formatCents(event.estimated_spend_pp_cents)}</p>
          <p className="text-[10px] text-zinc-400">per person</p>
        </div>
      </div>
      {event.maps_url && (
        <a
          href={event.maps_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 mt-2 text-xs text-violet-600 hover:text-violet-700"
        >
          <ExternalLink className="w-3 h-3" /> Open in Maps
        </a>
      )}
    </div>
  );
}

export default function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({ city: "Amsterdam", extra_notes: "" });

  useEffect(() => {
    api.nightOuts.getPlan(id)
      .then(({ plan, version }) => { setPlan(plan); setVersion(version); })
      .finally(() => setLoading(false));
  }, [id]);

  async function generatePlan() {
    setGenerating(true);
    setError("");
    try {
      const result = await api.nightOuts.generatePlan(id, form);
      setPlan(result.plan);
      setVersion(result.version);
    } catch (err: unknown) {
      const apiErr = err as { detail?: string };
      setError(apiErr?.detail ?? "Failed to generate plan. Check ANTHROPIC_API_KEY.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <main className="flex flex-col flex-1 pb-8">
      <div className="bg-violet-600 text-white px-5 pt-10 pb-6">
        <Link href={`/night/${id}`} className="flex items-center gap-1 text-violet-200 text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Dashboard
        </Link>
        <h1 className="text-2xl font-black">AI-Generated Plan</h1>
        <p className="text-violet-200 text-sm mt-1">
          {version > 0 ? `Version ${version}` : "No plan yet — generate one below"}
        </p>
      </div>

      <div className="px-4 mt-5 flex flex-col gap-4">
        {/* Generate form */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Generate itinerary</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">City</label>
              <Input
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder="Amsterdam"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-600 mb-1 block">Extra notes (optional)</label>
              <Input
                value={form.extra_notes}
                onChange={(e) => setForm((f) => ({ ...f, extra_notes: e.target.value }))}
                placeholder="e.g. avoid clubs, prefer outdoor"
              />
            </div>
            {error && <p className="text-red-600 text-xs">{error}</p>}
            <Button onClick={generatePlan} disabled={generating}>
              {generating ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</>
              ) : (
                <><Sparkles className="w-4 h-4" /> Generate with AI</>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Plan display */}
        {loading && (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-violet-600" />
          </div>
        )}

        {plan && !loading && (
          <>
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-black text-lg text-zinc-900">{plan.title}</h2>
                    <p className="text-xs text-zinc-500">{plan.city} · {plan.date ?? "Date TBD"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-zinc-400">est. total pp</p>
                    <p className="text-lg font-bold text-violet-600">
                      {formatCents(plan.estimated_total_per_person_cents)}
                    </p>
                  </div>
                </div>
                {plan.highlights && (
                  <p className="text-sm text-zinc-600 mt-3 leading-relaxed border-t border-zinc-100 pt-3">
                    {plan.highlights}
                  </p>
                )}
              </CardContent>
            </Card>

            {plan.events.length > 0 && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Itinerary</CardTitle></CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {plan.events
                    .sort((a, b) => a.order - b.order)
                    .map((event, i) => <EventCard key={i} event={event} />)}
                </CardContent>
              </Card>
            )}

            {plan.booking_links && plan.booking_links.length > 0 && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Booking links</CardTitle></CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {plan.booking_links.map((link, i) => (
                    <a
                      key={i}
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-violet-600 flex items-center gap-1 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> {link}
                    </a>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  );
}
