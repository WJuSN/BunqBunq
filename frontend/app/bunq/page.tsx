"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { WireBox, Pill, WireBtn, WireTopBar, WireHr, KV, WireInput } from "@/components/ui/wire";
import { formatCents } from "@/lib/utils";
import { api, type NightOut } from "@/lib/api";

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
  const [nightOuts, setNightOuts] = useState<NightOut[]>([]);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [topup, setTopup] = useState({ night_id: "", participant_name: "", amount_cents: 5000 });
  const [topupResult, setTopupResult] = useState<string | null>(null);
  const [toppingUp, setToppingUp] = useState(false);
  const [sandboxConnecting, setSandboxConnecting] = useState(false);
  const [sandboxConnectResult, setSandboxConnectResult] = useState<string | null>(null);
  const [funding, setFunding] = useState(false);
  const [fundAmount, setFundAmount] = useState(50);
  const [fundResult, setFundResult] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetResult, setResetResult] = useState<string | null>(null);

  const [configAnthropicKey, setConfigAnthropicKey] = useState("");
  const [configDbUrl, setConfigDbUrl] = useState("");
  const [configSaving, setConfigSaving] = useState(false);
  const [configResult, setConfigResult] = useState<string | null>(null);
  const [showAnthropicKey, setShowAnthropicKey] = useState(false);
  const [currentConfig, setCurrentConfig] = useState<{ anthropic_api_key_set: boolean; anthropic_api_key_hint: string; database_url: string } | null>(null);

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

  async function sandboxApiConnect() {
    setSandboxConnecting(true);
    setSandboxConnectResult(null);
    try {
      const r = await fetch(`${API}/api/bunq/sandbox-api-connect`, { method: "POST" });
      const d = await r.json();
      if (r.ok) {
        setSandboxConnectResult(`Connected — IBAN: ${d.iban ?? "n/a"}`);
        await loadStatus();
        await loadAccounts();
      } else {
        setSandboxConnectResult(`Failed: ${d.detail ?? "Unknown error"}`);
      }
    } catch {
      setSandboxConnectResult("Network error");
    } finally {
      setSandboxConnecting(false);
    }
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

  async function doFundAccount() {
    setFunding(true);
    setFundResult(null);
    try {
      const r = await fetch(`${API}/api/bunq/fund-sandbox`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount_euros: fundAmount }),
      });
      const d = await r.json();
      if (r.ok) {
        setFundResult(`Funded! New balance: €${(d.balance_cents / 100).toFixed(2)}`);
        await loadAccounts();
      } else {
        setFundResult(`Failed: ${d.detail ?? "Unknown error"}`);
      }
    } catch {
      setFundResult("Network error");
    } finally {
      setFunding(false);
    }
  }

  async function loadConfig() {
    try {
      const d = await fetch(`${API}/api/dev/config`).then((r) => r.json());
      setCurrentConfig(d);
      if (d.database_url) setConfigDbUrl(d.database_url);
    } catch {}
  }

  async function saveConfig() {
    if (!configAnthropicKey && !configDbUrl) return;
    setConfigSaving(true);
    setConfigResult(null);
    try {
      const body: Record<string, string> = {};
      if (configAnthropicKey) body.anthropic_api_key = configAnthropicKey;
      if (configDbUrl) body.database_url = configDbUrl;
      const r = await fetch(`${API}/api/dev/update-config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (r.ok && d.updated?.length > 0) {
        setConfigResult(`✅ Updated: ${d.updated.join(", ")}${d.updated.includes("database_url") ? " (restart required for DB)" : ""}`);
        setConfigAnthropicKey("");
        await loadConfig();
      } else {
        setConfigResult(`❌ ${d.detail ?? "Nothing updated"}`);
      }
    } catch {
      setConfigResult("❌ Network error");
    } finally {
      setConfigSaving(false);
    }
  }

  async function doReset() {
    if (!confirm("This will delete ALL night outs, participants, and ledger entries and clear the Bunq session. Continue?")) return;
    setResetting(true);
    setResetResult(null);
    try {
      const r = await fetch(`${API}/api/dev/reset`, { method: "POST" });
      const d = await r.json();
      if (r.ok) {
        setResetResult(`Reset complete — ${d.night_outs_deleted} night out(s) deleted, Bunq state cleared.`);
        setAccounts([]);
        setNightOuts([]);
        await loadStatus();
      } else {
        setResetResult(`Failed: ${d.detail ?? "Unknown error"}`);
      }
    } catch {
      setResetResult("Network error");
    } finally {
      setResetting(false);
    }
  }

  useEffect(() => {
    loadStatus();
    loadAuthUrl();
    loadAccounts();
    loadConfig();
    api.nightOuts.list().then(setNightOuts).catch(() => null);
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

      {/* ── App Config ─────────────────────────────────────────────── */}
      <WireBox>
        <div className="tiny" style={{ marginBottom: 8 }}>APP CONFIG</div>
        <p className="muted" style={{ marginBottom: 12, fontSize: 11 }}>
          Update runtime credentials. On AWS App Runner, changes persist until the next
          deployment — set them permanently in the App Runner service environment variables.
        </p>

        {/* Anthropic API Key */}
        <div style={{ marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--ink-2)" }}>
              ANTHROPIC API KEY
            </span>
            {currentConfig && (
              <span style={{ fontSize: 10, color: currentConfig.anthropic_api_key_set ? "var(--accent-2)" : "var(--accent)" }}>
                {currentConfig.anthropic_api_key_set ? `✓ set (${currentConfig.anthropic_api_key_hint})` : "✗ not set"}
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <WireInput
              label=""
              type={showAnthropicKey ? "text" : "password"}
              value={configAnthropicKey}
              onChange={(e) => setConfigAnthropicKey(e.target.value)}
              placeholder="sk-ant-…"
            />
            <button
              onClick={() => setShowAnthropicKey((v) => !v)}
              style={{ flexShrink: 0, fontSize: 10, padding: "0 10px", background: "var(--surface-1)", border: "1px solid var(--border)", borderRadius: 6, color: "var(--ink-2)", cursor: "pointer" }}
            >
              {showAnthropicKey ? "hide" : "show"}
            </button>
          </div>
        </div>

        {/* Database URL */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--ink-2)" }}>
              DATABASE URL
            </span>
            <span style={{ fontSize: 10, color: "var(--ink-3)" }}>auto-filled from backend</span>
          </div>
          <WireInput
            label=""
            value={configDbUrl}
            onChange={(e) => setConfigDbUrl(e.target.value)}
            placeholder="postgresql+pg8000://user:pass@host:5432/db"
          />
          <p className="muted" style={{ fontSize: 10, marginTop: 4 }}>
            On App Runner this is auto-set from the RDS endpoint env var. Changing it here requires a service restart.
          </p>
        </div>

        <WireBtn teal small onClick={saveConfig} disabled={configSaving || (!configAnthropicKey && !configDbUrl)}>
          {configSaving
            ? <><Loader2 className="animate-spin" style={{ width: 12, height: 12, display: "inline", marginRight: 6 }} />Saving…</>
            : "Save config →"}
        </WireBtn>
        {configResult && (
          <p style={{ marginTop: 8, fontSize: 12, color: configResult.startsWith("✅") ? "var(--accent-2)" : "var(--accent)" }}>
            {configResult}
          </p>
        )}
      </WireBox>

      <WireHr />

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
              <KV label="Bunq balance" value={
                <span className="eur" style={{ color: acc.balance_cents > 0 ? "var(--accent-2)" : "var(--ink-2)", fontWeight: 700 }}>
                  {acc.balance_cents != null
                    ? formatCents(acc.balance_cents)
                    : `${acc.currency} ${acc.balance_str}`}
                </span>
              } />
            </div>
          ))}
          <WireHr />
          <p className="muted" style={{ fontSize: 11 }}>
            Bunq account balance reflects only <strong>real received payments</strong>.
            In sandbox mode, participant payments are simulated via the sandbox top-up below and credited to the app ledger only — the Bunq account balance stays €0 until a real sandbox payment arrives.
          </p>
        </WireBox>
      )}

      {/* Fund the sandbox Bunq account with a real payment */}
      {status?.account_discovered && (
        <WireBox>
          <div className="tiny" style={{ marginBottom: 8 }}>FUND BUNQ ACCOUNT</div>
          <p className="muted" style={{ marginBottom: 10 }}>
            Creates a fresh sandbox payer, sets up their installation, and sends a real
            Bunq sandbox payment to your account. Takes ~10 seconds. The payment then
            appears in your transaction history on the bank account screen.
          </p>
          <div style={{ marginBottom: 8 }}>
            <WireInput
              label="AMOUNT (€)"
              type="number"
              value={String(fundAmount)}
              onChange={(e) => setFundAmount(Number(e.target.value))}
              placeholder="50"
            />
          </div>
          <WireBtn teal small onClick={doFundAccount} disabled={funding}>
            {funding
              ? <><Loader2 className="animate-spin" style={{ width: 12, height: 12, display: "inline", marginRight: 6 }} />Creating payer & sending payment…</>
              : `Send €${fundAmount} from sandbox payer →`}
          </WireBtn>
          {fundResult && (
            <p style={{ marginTop: 8, fontSize: 12, color: fundResult.startsWith("Funded") ? "var(--accent-2)" : "var(--accent)" }}>
              {fundResult}
            </p>
          )}
        </WireBox>
      )}

      {/* Pool ledger balance — separate from Bunq account */}
      {nightOuts.length > 0 && (() => {
        const activeNights = nightOuts.filter(n => ["collecting", "planning", "confirmed", "active"].includes(n.status));
        const totalPool = activeNights.reduce((s, n) => s + n.pool_balance_cents, 0);
        if (activeNights.length === 0) return null;
        return (
          <WireBox>
            <div className="tiny" style={{ marginBottom: 10 }}>APP POOL LEDGER</div>
            <p className="muted" style={{ marginBottom: 8, fontSize: 11 }}>
              Funds collected via sandbox top-up live here — tracked in the app database, separate from the Bunq account.
            </p>
            <KV label="Total pool (all nights)" value={
              <span className="eur" style={{ color: totalPool > 0 ? "var(--accent-2)" : "var(--ink-2)", fontWeight: 700 }}>
                {formatCents(totalPool)}
              </span>
            } />
            {activeNights.map(n => (
              <KV key={n.id} label={n.title} value={
                <Link href={`/night/${n.id}`} style={{ color: "var(--accent-2)", fontSize: 12 }}>
                  {formatCents(n.pool_balance_cents)} →
                </Link>
              } />
            ))}
          </WireBox>
        );
      })()}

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
        <WireHr />
        <div className="tiny" style={{ marginBottom: 8, marginTop: 4 }}>SANDBOX SHORTCUT (NO APP NEEDED)</div>
        <p className="muted" style={{ marginBottom: 10 }}>
          Skip the mobile app — connect directly using your sandbox API key.
        </p>
        <WireBtn teal full onClick={sandboxApiConnect} disabled={sandboxConnecting}>
          {sandboxConnecting
            ? <Loader2 className="animate-spin" style={{ width: 14, height: 14 }} />
            : "Connect via Sandbox API Key →"}
        </WireBtn>
        {sandboxConnectResult && (
          <p style={{ marginTop: 8, fontSize: 12, color: sandboxConnectResult.startsWith("Connected") ? "var(--accent-2)" : "var(--accent)" }}>
            {sandboxConnectResult}
          </p>
        )}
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

      {/* Dev tools */}
      <WireBox warn>
        <div className="tiny" style={{ marginBottom: 8 }}>DEV TOOLS — SANDBOX ONLY</div>
        <p className="muted" style={{ marginBottom: 10 }}>
          Wipes all night outs, participants, ledger entries, and clears the Bunq session so you can test from a clean state.
        </p>
        <WireBtn
          small
          onClick={doReset}
          disabled={resetting}
          style={{ borderColor: "var(--accent)", color: "var(--accent)" }}
        >
          {resetting
            ? <Loader2 className="animate-spin" style={{ width: 12, height: 12 }} />
            : "Reset all data →"}
        </WireBtn>
        {resetResult && (
          <p style={{ marginTop: 8, fontSize: 12, color: resetResult.startsWith("Reset") ? "var(--accent-2)" : "var(--accent)" }}>
            {resetResult}
          </p>
        )}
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
