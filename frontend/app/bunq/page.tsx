"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { WireBox, Pill, WireBtn, WireTopBar, WireHr, KV, WireInput } from "@/components/ui/wire";
import { formatCents } from "@/lib/utils";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

type BunqStatus = {
  credentials_configured: boolean;
  environment: string;
  client_id: string | null;
  token_present: boolean;
  auth_url: string;
  account_discovered: boolean;
};

type AccountContext = {
  user_id: number;
  account_id: number;
  iban: string | null;
  balance_str: string;
  balance_cents: number;
  currency: string;
  display_name: string;
};

type TestResult = {
  valid: boolean | null;
  reason: string;
  next_step?: string;
};

function BunqPageInner() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<BunqStatus | null>(null);
  const [accounts, setAccounts] = useState<AccountContext[]>([]);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [topup, setTopup] = useState({ night_id: "", participant_name: "", amount_cents: 5000 });
  const [topupResult, setTopupResult] = useState<string | null>(null);
  const [toppingUp, setToppingUp] = useState(false);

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

  async function loadAccounts() {
    setLoadingAccounts(true);
    try {
      const d = await fetch(`${API}/api/bunq/accounts`).then((r) => r.json());
      setAccounts(d.accounts ?? []);
    } finally {
      setLoadingAccounts(false);
    }
  }

  async function runTest() {
    setTesting(true);
    const r = await fetch(`${API}/api/bunq/test`).then((r) => r.json());
    setTestResult(r);
    setTesting(false);
  }

  async function doTopup() {
    setToppingUp(true);
    setTopupResult(null);
    try {
      const r = await fetch(`${API}/api/bunq/sandbox-topup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(topup),
      });
      const d = await r.json();
      if (r.ok) {
        setTopupResult(`✅ ${d.participant} paid ${formatCents(d.amount_cents)} — pool now ${formatCents(d.pool_balance_cents)}`);
        loadAccounts();
      } else {
        setTopupResult(`❌ ${d.detail ?? "Failed"}`);
      }
    } catch {
      setTopupResult("❌ Network error");
    } finally {
      setToppingUp(false);
    }
  }

  useEffect(() => {
    loadStatus();
    loadAuthUrl();
    loadAccounts();
  }, []);

  // Auto-refresh accounts after successful OAuth
  useEffect(() => {
    if (connected) loadAccounts();
  }, [connected]);

  return (
    <div className="page-scroll">
      {/* Connection result banners */}
      {connected && (
        <WireBox teal>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 22 }}>✅</span>
            <div>
              <div style={{ fontFamily: "var(--font-caveat)", fontSize: 18, fontWeight: 700, color: "var(--accent-2)" }}>
                Bunq account connected!
              </div>
              <p className="muted">
                OAuth2 token stored. Account details discovered below.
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
              <div style={{ fontWeight: 700, color: "var(--accent)", fontSize: 14 }}>Bunq returned an error</div>
              <p className="muted">{bunqError}</p>
            </div>
          </div>
        </WireBox>
      )}

      {/* Status */}
      {status && (
        <WireBox>
          <div className="tiny" style={{ marginBottom: 10 }}>CREDENTIAL STATUS</div>
          <KV label="Environment" value={
            <Pill ok={status.environment === "SANDBOX"} warn={status.environment !== "SANDBOX"}>
              {status.environment}
            </Pill>
          } />
          <KV label="Client ID" value={
            <code style={{ fontSize: 10, color: "var(--ink-2)" }}>
              {status.client_id ? `${status.client_id.slice(0, 8)}…` : "—"}
            </code>
          } />
          <KV label="Credentials" value={
            <Pill ok={status.credentials_configured} warn={!status.credentials_configured}>
              {status.credentials_configured ? "✓ configured" : "✗ missing"}
            </Pill>
          } />
          <KV label="OAuth2 token" value={
            <Pill ok={status.token_present}>
              {status.token_present ? "✓ connected" : "not connected"}
            </Pill>
          } />
          <KV label="Account" value={
            <Pill ok={status.account_discovered}>
              {status.account_discovered ? "✓ discovered" : "not discovered"}
            </Pill>
          } />
        </WireBox>
      )}

      {/* Discovered account */}
      {accounts.length > 0 && (
        <WireBox teal>
          <div className="tiny" style={{ marginBottom: 10 }}>CONNECTED BUNQ ACCOUNT</div>
          {accounts.map((acc, i) => (
            <div key={i}>
              <KV label="User ID" value={<code style={{ fontSize: 11 }}>{acc.user_id}</code>} />
              <KV label="Account ID" value={<code style={{ fontSize: 11 }}>{acc.account_id}</code>} />
              {acc.iban && (
                <KV label="IBAN" value={
                  <code style={{ fontSize: 10, color: "var(--accent-2)" }}>{acc.iban}</code>
                } />
              )}
              <KV label="Balance" value={
                <span className="eur" style={{ color: "var(--accent-2)", fontWeight: 700 }}>
                  {acc.balance_cents != null
                    ? formatCents(acc.balance_cents)
                    : `${acc.currency} ${acc.balance_str}`}
                </span>
              } />
            </div>
          ))}
          <WireHr />
          <p className="muted" style={{ fontSize: 11 }}>
            Settlement payments will use this account as the pool source.
          </p>
        </WireBox>
      )}

      {/* Reload accounts */}
      {status?.token_present && accounts.length === 0 && (
        <WireBox dashed>
          <p className="muted" style={{ marginBottom: 8 }}>Account not yet discovered.</p>
          <WireBtn small onClick={loadAccounts} disabled={loadingAccounts}>
            {loadingAccounts ? <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} /> : "Discover account"}
          </WireBtn>
        </WireBox>
      )}

      {/* Test credentials */}
      <WireBox>
        <div className="tiny" style={{ marginBottom: 8 }}>TEST CREDENTIALS</div>
        <p className="muted" style={{ marginBottom: 10 }}>
          Probes the Bunq sandbox with a dummy code to verify your client_id + client_secret.
        </p>
        <WireBtn small onClick={runTest} disabled={testing}>
          {testing ? <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} /> : "Run credential test"}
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
          Opens the Bunq sandbox consent screen. After approval you&apos;ll be redirected
          back and your real account IDs will be auto-discovered.
        </p>
        {authUrl ? (
          <a href={authUrl} target="_blank" rel="noopener noreferrer" style={{ display: "block" }}>
            <WireBtn primary full>Connect via Bunq OAuth2 ↗</WireBtn>
          </a>
        ) : (
          <WireBtn full disabled>Loading auth URL…</WireBtn>
        )}
        <p className="muted" style={{ marginTop: 8, textAlign: "center" }}>
          Sandbox only — no real money involved
        </p>
      </WireBox>

      {/* Sandbox top-up */}
      <WireBox>
        <div className="tiny" style={{ marginBottom: 8 }}>SANDBOX TOP-UP</div>
        <p className="muted" style={{ marginBottom: 10 }}>
          Simulate a participant paying into a night-out pool. Records a real ledger inflow.
        </p>
        <WireInput
          label="NIGHT OUT ID"
          value={topup.night_id}
          onChange={(e) => setTopup((t) => ({ ...t, night_id: e.target.value }))}
          placeholder="paste a night-out UUID"
        />
        <div style={{ marginTop: 8 }}>
          <WireInput
            label="PARTICIPANT NAME"
            value={topup.participant_name}
            onChange={(e) => setTopup((t) => ({ ...t, participant_name: e.target.value }))}
            placeholder="Alice"
          />
        </div>
        <div style={{ marginTop: 8 }}>
          <WireInput
            label="AMOUNT (CENTS)"
            type="number"
            value={String(topup.amount_cents)}
            onChange={(e) => setTopup((t) => ({ ...t, amount_cents: Number(e.target.value) }))}
            placeholder="5000"
          />
        </div>
        <div style={{ marginTop: 10 }}>
          <WireBtn teal small onClick={doTopup} disabled={toppingUp || !topup.night_id || !topup.participant_name}>
            {toppingUp ? <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} /> : "Simulate payment ↗"}
          </WireBtn>
        </div>
        {topupResult && (
          <p style={{ marginTop: 8, fontSize: 12, color: topupResult.startsWith("✅") ? "var(--accent-2)" : "var(--accent)" }}>
            {topupResult}
          </p>
        )}
      </WireBox>

      <WireBox dashed>
        <div className="tiny" style={{ marginBottom: 6 }}>HOW IT WORKS</div>
        <p className="muted">
          1. Connect your Bunq sandbox account via OAuth2 above.{"\n"}
          2. Friends join via bunq.me link and pay into the pool (or use sandbox top-up).{"\n"}
          3. Organiser pays venues from the pool balance.{"\n"}
          4. At end of night, surplus is refunded via real Bunq sandbox payments.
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
        back={<Link href="/" className="tiny" style={{ color: "var(--ink-2)" }}>← home</Link>}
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
