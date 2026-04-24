"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, CheckCircle, XCircle, Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

type BunqStatus = {
  credentials_configured: boolean;
  environment: string;
  client_id: string | null;
  token_present: boolean;
  auth_url: string;
};

type TestResult = {
  valid: boolean | null;
  reason: string;
  next_step?: string;
  http_status?: number;
};

export default function BunqPage() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<BunqStatus | null>(null);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const connected = searchParams.get("bunq_connected");
  const bunqError = searchParams.get("bunq_error");

  async function loadStatus() {
    const s = await fetch(`${API}/api/bunq/status`).then((r) => r.json());
    setStatus(s);
  }

  async function loadAuthUrl() {
    const d = await fetch(`${API}/api/bunq/auth-url`).then((r) => r.json());
    setAuthUrl(d.auth_url);
  }

  async function runTest() {
    setTesting(true);
    const r = await fetch(`${API}/api/bunq/test`).then((r) => r.json());
    setTestResult(r);
    setTesting(false);
  }

  useEffect(() => {
    loadStatus();
    loadAuthUrl();
  }, []);

  return (
    <main className="flex flex-col flex-1 pb-8">
      <div className="bg-violet-600 text-white px-5 pt-10 pb-6">
        <Link href="/" className="flex items-center gap-1 text-violet-200 text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Home
        </Link>
        <h1 className="text-2xl font-black">Bunq Connection</h1>
        <p className="text-violet-200 text-sm mt-1">OAuth2 sandbox setup &amp; credential test</p>
      </div>

      <div className="px-4 mt-5 flex flex-col gap-4">
        {/* Connection result banners */}
        {connected && (
          <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
            <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0" />
            <div>
              <p className="font-semibold text-emerald-700">Bunq account connected!</p>
              <p className="text-xs text-emerald-600 mt-0.5">
                OAuth2 token stored. Balance checks and bunq.me links now use your real Bunq account.
              </p>
            </div>
          </div>
        )}

        {bunqError && (
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
            <XCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <div>
              <p className="font-semibold text-red-700">Bunq returned an error</p>
              <p className="text-xs text-red-600 mt-0.5">{bunqError}</p>
            </div>
          </div>
        )}

        {/* Current status */}
        {status && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Credential status</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Environment</span>
                <Badge variant={status.environment === "SANDBOX" ? "warning" : "success"}>
                  {status.environment}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Client ID</span>
                <code className="text-xs text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded">
                  {status.client_id ?? "—"}
                </code>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Credentials configured</span>
                {status.credentials_configured
                  ? <CheckCircle className="w-4 h-4 text-emerald-500" />
                  : <XCircle className="w-4 h-4 text-red-500" />}
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">OAuth2 token present</span>
                {status.token_present
                  ? <Badge variant="success">connected</Badge>
                  : <Badge variant="secondary">not connected</Badge>}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Test credentials */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Test credentials</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-xs text-zinc-500">
              Probes the Bunq sandbox with a dummy code to verify the client_id + client_secret are recognised.
            </p>
            <Button size="sm" onClick={runTest} disabled={testing}>
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Run credential test"}
            </Button>
            {testResult && (
              <div className={`p-3 rounded-xl text-sm border ${
                testResult.valid === true
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : testResult.valid === false
                  ? "bg-red-50 border-red-200 text-red-800"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}>
                <p className="font-semibold">{testResult.reason}</p>
                {testResult.next_step && (
                  <p className="text-xs mt-1 opacity-80">{testResult.next_step}</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Connect Bunq account */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Connect a Bunq account</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-xs text-zinc-500">
              Clicking the button below opens the Bunq sandbox consent screen. After approval,
              you&apos;ll be redirected back here with a live OAuth2 token. All balance checks and
              payments will then use your real Bunq sandbox account.
            </p>
            {authUrl ? (
              <a href={authUrl} target="_blank" rel="noopener noreferrer">
                <Button className="w-full" variant="success">
                  <ExternalLink className="w-4 h-4" />
                  Connect via Bunq OAuth2
                </Button>
              </a>
            ) : (
              <Button disabled className="w-full">Loading auth URL…</Button>
            )}
            <p className="text-[11px] text-zinc-400 text-center">
              Sandbox only — no real money involved
            </p>
          </CardContent>
        </Card>

        <Link href="/" className="w-full">
          <Button variant="ghost" className="w-full text-zinc-500">← Back to home</Button>
        </Link>
      </div>
    </main>
  );
}
