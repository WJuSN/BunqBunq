"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Loader2, Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import { api, type Plan, type PlanEvent, type VoiceResponse } from "@/lib/api";
import { formatCents } from "@/lib/utils";

type VoiceState = "idle" | "recording" | "processing" | "done" | "error";
type TtsState = "idle" | "loading" | "playing" | "error";

// ── Browser TTS helpers (no React, usable anywhere) ──────────────────────────

function pickBestVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  // Prefer natural-sounding named voices over the generic "Google" synthesiser
  return (
    voices.find((v) => v.lang.startsWith("en") && /Samantha|Karen|Moira|Daniel|Rishi/.test(v.name)) ??
    voices.find((v) => v.lang.startsWith("en") && !v.name.toLowerCase().includes("google")) ??
    voices.find((v) => v.lang.startsWith("en")) ??
    voices[0] ??
    null
  );
}

function speakBrowser(text: string, onEnd: () => void, onError: () => void) {
  if (!window.speechSynthesis) { onError(); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.92;
  utterance.pitch = 1.0;
  const voice = pickBestVoice();
  if (voice) utterance.voice = voice;
  utterance.onend = onEnd;
  utterance.onerror = onError;
  window.speechSynthesis.speak(utterance);
}

async function playVoiceResponse(
  result: VoiceResponse,
  audioRef: React.MutableRefObject<HTMLAudioElement | null>,
  onPlaying: () => void,
  onEnd: () => void,
  onError: () => void,
) {
  if (result.use_browser_fallback && result.summary_text) {
    onPlaying();
    speakBrowser(result.summary_text, onEnd, onError);
  } else if (result.audio_base64 && result.content_type) {
    const audio = new Audio(`data:${result.content_type};base64,${result.audio_base64}`);
    audioRef.current = audio;
    audio.onended = onEnd;
    audio.onerror = onError;
    await audio.play();
    onPlaying();
  } else {
    onError();
  }
}

// ── SpeakButton — self-contained listen button ────────────────────────────────

function SpeakButton({ fetcher, size = "sm" }: {
  fetcher: () => Promise<VoiceResponse>;
  size?: "sm" | "md";
}) {
  const [state, setState] = useState<TtsState>("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  async function toggle() {
    if (state === "playing") {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
      setState("idle");
      return;
    }
    setState("loading");
    try {
      const result = await fetcher();
      await playVoiceResponse(
        result,
        audioRef,
        () => setState("playing"),
        () => setState("idle"),
        () => setState("error"),
      );
    } catch {
      setState("error");
    }
  }

  const dim = size === "sm" ? "w-8 h-8" : "w-9 h-9";
  const iconCls = size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";
  const bg = state === "playing" ? "#E07800" : state === "error" ? "#2C2C2E" : "transparent";
  const border = state === "error" ? "#444" : state === "playing" ? "#E07800" : "#2CC26360";

  return (
    <button
      onClick={toggle}
      disabled={state === "loading"}
      className={`flex-shrink-0 ${dim} rounded-full flex items-center justify-center active:opacity-70 transition-opacity disabled:opacity-40`}
      style={{ backgroundColor: bg, border: `1.5px solid ${border}` }}
      title={state === "playing" ? "Stop" : "Listen"}
    >
      {state === "loading" ? (
        <Loader2 className={`${iconCls} animate-spin`} style={{ color: "#2CC263" }} />
      ) : state === "playing" ? (
        <VolumeX className={`${iconCls} text-white`} strokeWidth={2} />
      ) : (
        <Volume2 className={iconCls} style={{ color: "#2CC263" }} strokeWidth={2} />
      )}
    </button>
  );
}

// ── EventCard ─────────────────────────────────────────────────────────────────

function EventCard({ event, index, nightId }: { event: PlanEvent & { speakable_text?: string }; index: number; nightId: string }) {
  return (
    <div className="py-3 border-b border-[#2C2C2E] last:border-0">
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <p className="text-white font-bold text-[15px] leading-snug">
              {String.fromCharCode(9312 + index)} {event.venue_name}
            </p>
            <SpeakButton
              fetcher={() => api.voice.eventAudio(nightId, event.order ?? index)}
              size="sm"
            />
          </div>
          <p className="text-[#7A7A7A] text-[12px] mt-0.5">
            {event.time} · {event.venue_type} · {event.address}
          </p>
          {event.notes && (
            <p className="text-[12px] text-[#7A7A7A] mt-0.5 italic">{event.notes}</p>
          )}
          {event.maps_url && (
            <a
              href={event.maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[12px] font-semibold underline mt-1 inline-block"
              style={{ color: "#4A8FF5" }}
            >
              open in maps ↗
            </a>
          )}
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-white font-bold text-[15px] tabular-nums">{formatCents(event.estimated_spend_pp_cents)}</p>
          <p className="text-[#7A7A7A] text-[11px]">pp</p>
        </div>
      </div>
    </div>
  );
}

// ── PlanPage ──────────────────────────────────────────────────────────────────

export default function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ city: "Amsterdam", extra_notes: "" });

  // Voice recording state
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [voiceError, setVoiceError] = useState("");
  const [interimText, setInterimText] = useState("");
  const recognitionRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    api.nightOuts
      .getPlan(id)
      .then(({ plan, version }) => {
        setPlan(plan);
        setVersion(version);
      })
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

  // ── Voice recording ──────────────────────────────────────────────────────────
  // Primary path: browser SpeechRecognition (instant, no backend round-trip).
  // Fallback: MediaRecorder → backend batch transcription (slower, used when
  // SpeechRecognition is unavailable, e.g. Firefox or some mobile browsers).

  function startRecording() {
    setVoiceError("");
    setInterimText("");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) {
      const recognition = new SR();
      recognition.lang = "en-US";
      recognition.interimResults = true;
      recognition.continuous = true;
      let accumulated = "";

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (e: any) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) {
            accumulated += e.results[i][0].transcript + " ";
          } else {
            interim += e.results[i][0].transcript;
          }
        }
        setInterimText(interim);
        if (accumulated.trim()) {
          setForm((f) => ({ ...f, extra_notes: accumulated.trim() }));
        }
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onerror = (e: any) => {
        setVoiceState("error");
        setVoiceError(e.error === "not-allowed" ? "Microphone access denied" : "Speech recognition failed");
        setInterimText("");
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setInterimText("");
        recognitionRef.current = null;
        setVoiceState(accumulated.trim() ? "done" : "idle");
      };

      recognition.start();
      recognitionRef.current = recognition;
      setVoiceState("recording");
      return;
    }

    // ── MediaRecorder fallback ────────────────────────────────────────────────
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = handleRecordingStop;
      recorderRef.current = recorder;
      recorder.start();
      setVoiceState("recording");
    }).catch(() => {
      setVoiceState("error");
      setVoiceError("Microphone access denied");
    });
  }

  function stopRecording() {
    if (recognitionRef.current) {
      recognitionRef.current.stop(); // triggers onend → state transition
      return;
    }
    recorderRef.current?.stop();
    recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
    setVoiceState("processing");
  }

  async function handleRecordingStop() {
    // Only reached when MediaRecorder fallback was used
    const blob = new Blob(chunksRef.current, { type: "audio/webm" });
    try {
      const result = await api.voice.transcribe(id, blob);
      if (result.transcript) {
        setForm((f) => ({ ...f, extra_notes: result.transcript! }));
        setVoiceState("done");
      } else {
        setVoiceState("error");
        setVoiceError("Could not transcribe audio");
      }
    } catch {
      setVoiceState("error");
      setVoiceError("Transcription failed");
    }
  }

  return (
    <div className="flex flex-col bg-black min-h-full text-white">
      <div className="h-11" />
      <header className="px-4 flex items-center justify-between h-12 mb-2">
        <Link href={`/night/${id}`} className="w-8 h-8 flex items-center justify-center">
          <ChevronLeft className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
        <h1 className="text-[17px] font-semibold">Tonight&apos;s plan</h1>
        {version > 0 ? (
          <span className="text-[11px] font-semibold text-[#7A7A7A]">v{version}</span>
        ) : (
          <div className="w-8" />
        )}
      </header>

      <div className="px-4 pb-8 flex flex-col gap-3">
        {/* Agent bubble */}
        <div
          className="rounded-2xl p-4 self-start max-w-[85%]"
          style={{ background: "#0D1F3C", border: "1px solid #4A8FF530" }}
        >
          <p className="text-[13px] leading-snug" style={{ color: "#A8C8FF" }}>
            {plan
              ? `Here's plan A for ${plan.city || form.city}:`
              : "Tell me where, and I'll plan the perfect night out."}
          </p>
        </div>

        {/* Map sketch */}
        {plan && plan.events.length > 0 && (
          <div
            className="rounded-2xl overflow-hidden relative"
            style={{ height: 110, background: "linear-gradient(135deg, #0a0f1a 0%, #0d1829 50%, #0a1220 100%)" }}
          >
            <svg width="100%" height="100%" viewBox="0 0 280 110" style={{ position: "absolute", inset: 0 }}>
              <path d="M 30 25 Q 100 40 150 60 T 250 90" stroke="#2CC263" strokeWidth="2.5" strokeDasharray="5 4" fill="none" />
              {plan.events.slice(0, 3).map((_, i) => {
                const pts = [[30, 25], [150, 60], [250, 90]];
                const [cx, cy] = pts[i] ?? pts[0];
                return (
                  <g key={i}>
                    <circle cx={cx} cy={cy} r="7" fill="#2CC263" stroke="#000" strokeWidth="1.5" />
                    <text x={cx} y={cy + 4} textAnchor="middle" fontSize="8" fill="#fff" fontWeight="700">{i + 1}</text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {loading && (
          <div className="text-center py-8">
            <Loader2 className="animate-spin mx-auto w-6 h-6" style={{ color: "#2CC263" }} />
          </div>
        )}

        {/* Plan content */}
        {!loading && plan && (
          <>
            {/* Plan summary card with listen button */}
            <div className="rounded-2xl p-4" style={{ background: "#1B4D35", border: "1px solid #2CC26330" }}>
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-white font-black text-[20px] leading-snug">{plan.title}</p>
                  <p className="text-[13px] mt-0.5" style={{ color: "#66D490" }}>{plan.city}</p>
                  {plan.highlights && (
                    <p className="text-[13px] text-[#7A7A7A] mt-2 leading-snug">{plan.highlights}</p>
                  )}
                </div>
                <SpeakButton fetcher={() => api.voice.summaryAudio(id)} size="md" />
              </div>
              <div className="h-px bg-[#2CC26330] my-3" />
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider">Est. total pp</span>
                <span className="text-[22px] font-black tabular-nums" style={{ color: "#2CC263" }}>
                  {formatCents(plan.estimated_total_per_person_cents)}
                </span>
              </div>
            </div>

            {/* Itinerary with per-event listen buttons */}
            {plan.events.length > 0 && (
              <div className="bg-[#1C1C1E] rounded-2xl p-4">
                <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-1">Itinerary</p>
                {plan.events
                  .sort((a, b) => a.order - b.order)
                  .map((event, i) => (
                    <EventCard key={i} event={event as PlanEvent & { speakable_text?: string }} index={i} nightId={id} />
                  ))}
              </div>
            )}

            {plan.booking_links && plan.booking_links.length > 0 && (
              <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
                <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-3">Booking links</p>
                {plan.booking_links.map((link, i) => (
                  <a key={i} href={link} target="_blank" rel="noopener noreferrer"
                    className="block text-[12px] mb-1.5 break-all" style={{ color: "#4A8FF5" }}>
                    ↗ {link}
                  </a>
                ))}
              </div>
            )}
          </>
        )}

        {/* Generate form */}
        <div className="bg-[#1C1C1E] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider mb-4">
            {plan ? "Regenerate plan" : "Generate plan"}
          </p>
          <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">City</label>
          <input
            className="wire-input mb-3"
            value={form.city}
            onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            placeholder="Amsterdam"
          />
          <label className="text-[11px] font-semibold text-[#7A7A7A] uppercase tracking-wider block mb-2">Extra notes</label>
          <div className="flex items-center gap-2">
            <input
              className="wire-input flex-1"
              value={form.extra_notes}
              onChange={(e) => setForm((f) => ({ ...f, extra_notes: e.target.value }))}
              placeholder="e.g. avoid clubs, prefer outdoor"
            />
            {/* Mic button — dictate notes via voice */}
            <button
              onClick={voiceState === "recording" ? stopRecording : startRecording}
              disabled={voiceState === "processing"}
              className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center active:opacity-70 transition-all disabled:opacity-40"
              style={{
                backgroundColor: voiceState === "recording" ? "#E0780020" : "#1C1C1E",
                border: `1.5px solid ${voiceState === "recording" ? "#E07800" : voiceState === "error" ? "#444" : "#4A8FF5"}`,
              }}
              title={voiceState === "recording" ? "Stop recording" : "Dictate notes"}
            >
              {voiceState === "processing" ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#4A8FF5]" />
              ) : voiceState === "recording" ? (
                <MicOff className="w-4 h-4" style={{ color: "#E07800" }} strokeWidth={2} />
              ) : (
                <Mic className="w-4 h-4 text-[#4A8FF5]" strokeWidth={2} />
              )}
            </button>
          </div>
          {voiceState === "recording" && !interimText && (
            <p className="text-[11px] mt-1.5 font-semibold" style={{ color: "#E07800" }}>● Recording… tap mic to stop</p>
          )}
          {voiceState === "recording" && interimText && (
            <p className="text-[11px] mt-1.5 italic text-[#7A7A7A]">{interimText}</p>
          )}
          {voiceState === "processing" && (
            <p className="text-[11px] mt-1.5 text-[#7A7A7A]">Transcribing…</p>
          )}
          {voiceState === "done" && (
            <p className="text-[11px] mt-1.5 font-semibold" style={{ color: "#2CC263" }}>✓ Transcript added to notes</p>
          )}
          {voiceState === "error" && voiceError && (
            <p className="text-[11px] mt-1.5" style={{ color: "#E07800" }}>{voiceError}</p>
          )}
          {error && <p className="text-[12px] mt-2" style={{ color: "#E07800" }}>{error}</p>}
        </div>

        <button
          onClick={generatePlan}
          disabled={generating}
          className="w-full py-[16px] rounded-2xl font-bold text-[16px] text-white disabled:opacity-40 active:scale-[0.97] transition-transform flex items-center justify-center gap-2"
          style={{ backgroundColor: "#2CC263" }}
        >
          {generating ? (
            <><Loader2 className="animate-spin w-5 h-5" /> Generating plan…</>
          ) : "✨ Generate with AI"}
        </button>

        <div className="bg-[#1C1C1E] rounded-2xl p-4 border border-dashed border-[#2C2C2E]">
          <p className="text-[13px] text-[#7A7A7A] leading-snug">
            Planner reads everyone&apos;s prefs (location + vibes) then picks 3 venues via AI.
            Budget is drawn from the pool. Voice notes are included in the AI instructions.
          </p>
        </div>
      </div>
    </div>
  );
}
