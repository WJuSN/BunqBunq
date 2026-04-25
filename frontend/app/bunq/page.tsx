"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { WireBox, Pill, WireBtn, WireTopBar, WireHr, KV } from "@/components/ui/wire";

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
};

function BunqPageInner() {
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
    <div className="page-scroll">
      {/* Connection result banners */}
      {connected && (
        <WireBox teal>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 22 }}>✅</span>
            <div>
              <div
                style={{
                  fontFamily: "var(--font-caveat)",
                  fontSize: 18,
                  fontWeight: 700,
                  color: "var(--accent-2)",
                }}
              >
                Bunq account connected!
              </div>
              <p className="muted">
                OAuth2 token stored. Balance checks and bunq.me links now use your real account.
              </p>
            </div>
          </div>
        </WireBox>
      )}

      {bunqError && (
        <WireBox warn>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 22 }}>⚠️</span>
            <div>
              <div style={{ fontWeight: 700, color: "var(--accent)", fontSize: 14 }}>
                Bunq returned an error
              </div>
              <p className="muted">{bunqError}</p>
            </div>
          </div>
        </WireBox>
      )}

      {/* Status */}
      {status && (
        <WireBox>
          <div className="tiny" style={{ marginBottom: 10 }}>CREDENTIAL STATUS</div>
          <KV
            label="Environment"
            value={
              <Pill ok={status.environment === "SANDBOX"} warn={status.environment !== "SANDBOX"}>
                {status.environment}
              </Pill>
            }
          />
          <KV
            label="Client ID"
            value={
              <code style={{ fontSize: 10, color: "var(--ink-2)" }}>
                {status.client_id ? `${status.client_id.slice(0, 8)}…` : "—"}
              </code>
            }
          />
          <KV
            label="Credentials"
            value={
              <Pill ok={status.credentials_configured} warn={!status.credentials_configured}>
                {status.credentials_configured ? "✓ configured" : "✗ missing"}
              </Pill>
            }
          />
          <KV
            label="OAuth2 token"
            value={
              <Pill ok={status.token_present}>
                {status.token_present ? "✓ connected" : "not connected"}
              </Pill>
            }
          />
        </WireBox>
      )}

      {/* Test credentials */}
      <WireBox>
        <div className="tiny" style={{ marginBottom: 8 }}>TEST CREDENTIALS</div>
        <p className="muted" style={{ marginBottom: 10 }}>
          Probes the Bunq sandbox with a dummy code to verify your client_id + client_secret are recognised.
        </p>
        <WireBtn small onClick={runTest} disabled={testing}>
          {testing ? (
            <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} />
          ) : (
            "Run credential test"
          )}
        </WireBtn>
        {testResult && (
          <>
            <WireHr />
            <WireBox
              accent={testResult.valid === false}
              teal={testResult.valid === true}
              dashed={testResult.valid === null}
              style={{ marginTop: 0, padding: "8px 10px" }}
            >
              <div style={{ fontSize: 13, fontWeight: 600 }}>{testResult.reason}</div>
              {testResult.next_step && (
                <p className="muted" style={{ marginTop: 4 }}>{testResult.next_step}</p>
              )}
            </WireBox>
          </>
        )}
      </WireBox>

      {/* Connect Bunq account */}
      <WireBox>
        <div className="tiny" style={{ marginBottom: 8 }}>CONNECT A BUNQ ACCOUNT</div>
        <p className="muted" style={{ marginBottom: 10 }}>
          Opens the Bunq sandbox consent screen. After approval, you&apos;ll be redirected back with
          a live OAuth2 token. All balance checks and payments will use your real sandbox account.
        </p>
        {authUrl ? (
          <a href={authUrl} target="_blank" rel="noopener noreferrer" style={{ display: "block" }}>
            <WireBtn primary full>
              Connect via Bunq OAuth2 ↗
            </WireBtn>
          </a>
        ) : (
          <WireBtn full disabled>
            Loading auth URL…
          </WireBtn>
        )}
        <p className="muted" style={{ marginTop: 8, textAlign: "center" }}>
          Sandbox only — no real money involved
        </p>
      </WireBox>

      <WireBox dashed>
        <div className="tiny" style={{ marginBottom: 6 }}>HOW IT WORKS</div>
        <p className="muted">
          1. Friends join via bunq.me link and pay into the pool.{"\n"}
          2. Organiser pays venues directly from the pool balance.{"\n"}
          3. At end of night, surplus is automatically refunded via Bunq Payments.
        </p>
      </WireBox>
    </div>
  );
}

export default function BunqPage() {
  return (
    <main className="flex flex-col flex-1">
      <WireTopBar
        title="Bunq connection"
        back={
          <Link href="/" className="tiny" style={{ color: "var(--ink-2)" }}>
            ← home
          </Link>
        }
      />
      <Suspense
        fallback={
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Loader2 className="animate-spin" style={{ width: 28, height: 28, color: "var(--accent)" }} />
          </div>
        }
      >
        <BunqPageInner />
      </Suspense>
    </main>
  );
}
