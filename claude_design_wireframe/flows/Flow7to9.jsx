// Flow 7: End of night — settlement + top-up
const Flow7 = () => (
  <div>
    <SectionHeader
      num="7"
      title="End of night: settle up & maybe top up"
      subtitle="Refund leftovers from ledger. If events remain and pool < X, prompt equal top-up via new bunq.me / Request flows."
    />
    <Row>
      <div>
        <VarLabel letter="A" name="Settlement summary" note="who's owed what · one tap to send" />
        <Phone label="A · Settlement card">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="Settle up" />
          <Box accent style={{ textAlign: "center", padding: 12 }}>
            <div className="tiny">POOL LEFTOVER</div>
            <div className="eur" style={{ fontSize: 30 }}>€42.10</div>
            <div className="muted">to refund evenly across 5</div>
          </Box>
          <Box>
            <div className="tiny">REFUNDS</div>
            <div className="kv"><span>Sam</span><span className="eur">+€6.20</span></div>
            <div className="kv"><span>Lina</span><span className="eur">+€11.40</span></div>
            <div className="kv"><span>Jules</span><span className="eur">+€8.80</span></div>
            <div className="kv"><span>Tom</span><span className="eur">+€8.50</span></div>
            <div className="kv"><span>Mira</span><span className="eur">+€7.20</span></div>
          </Box>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 11 }}>
            From the per-person ledger (consumed vs. paid in)
          </Box>
          <Btn primary style={{ marginTop: "auto" }}>Refund all via bunq Payment</Btn>
        </Phone>
      </div>

      <div>
        <VarLabel letter="B" name="Top-up prompt" note="when pool < X and events remain" />
        <Phone label="B · Top-up prompt">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="Pool low" right="⚠" />
          <Box style={{ borderColor: "var(--accent)", background: "var(--accent-soft)", padding: 12 }}>
            <div className="tiny">POOL BALANCE</div>
            <div className="eur" style={{ fontSize: 24 }}>€38</div>
            <div className="muted">below threshold X = €50 · 1 venue left</div>
          </Box>
          <div style={{ fontFamily: "Architects Daughter", fontSize: 16 }}>Top up €15 each?</div>
          <Box>
            <div className="kv"><span>5 friends × €15</span><span className="eur">€75</span></div>
            <div className="kv"><span>New pool total</span><span className="eur">€113</span></div>
          </Box>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 11 }}>
            Sends a fresh bunq.me link + Request to each friend.
          </Box>
          <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
            <Btn ghost>End night</Btn>
            <Btn primary style={{ flex: 1 }}>Send top-ups</Btn>
          </div>
          <Annot arrow="↗" style={{ position: "absolute", right: -130, top: 70 }}>Triggered automatically when pool &lt; X</Annot>
        </Phone>
      </div>

      <div>
        <VarLabel letter="C" name="Joiner refund notif" note="receiver-side, simple" />
        <Phone label="C · Joiner refund">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Lina's bday · wrap" />
          <Box style={{ textAlign: "center", padding: 14 }}>
            <div style={{ fontSize: 22 }}>🎉</div>
            <div style={{ fontFamily: "Architects Daughter", fontSize: 18 }}>Night settled!</div>
            <div className="muted">€11.40 back to your bunq</div>
          </Box>
          <Box>
            <div className="tiny">YOUR LEDGER</div>
            <div className="kv"><span>Paid in</span><span className="eur">€70.00</span></div>
            <div className="kv"><span>Consumed</span><span className="eur">€58.60</span></div>
            <div className="kv"><span>Buffer released</span><span className="eur">€8.40</span></div>
            <Line />
            <div className="kv"><span><b>Refund</b></span><span className="eur"><b>€11.40</b></span></div>
          </Box>
          <Btn ghost>See receipts (3)</Btn>
          <Btn primary style={{ marginTop: "auto" }}>Done</Btn>
        </Phone>
      </div>
    </Row>
  </div>
);

// Flow 8: Anomaly buffer
const Flow8 = () => (
  <div>
    <SectionHeader
      num="8"
      title="Anomaly buffer (personalised Y%)"
      subtitle="Buffer is NOT pooled. It's tracked as pending on the user's own bunq account, used for absorption / settlement only."
    />
    <Row>
      <div>
        <VarLabel letter="A" name="Buffer card" note="explain + show pending hold" />
        <Phone label="A · What's the buffer?">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Anomaly buffer" right="?" />
          <Box accent style={{ padding: 12 }}>
            <div className="tiny">YOUR BUFFER</div>
            <div className="eur" style={{ fontSize: 30 }}>€8.40 <span style={{ fontSize: 14, color: "var(--ink-2)" }}>(12%)</span></div>
            <div className="muted">Held as pending on your bunq · not in the pool</div>
          </Box>
          <Box>
            <div className="tiny">WHY 12%?</div>
            <div style={{ fontFamily: "Inter", fontSize: 12, lineHeight: 1.5 }}>
              Based on your last 18 nights out, your spend deviates ~12% above plan. We hold this so surprises don't bounce.
            </div>
          </Box>
          <Box dashed>
            <div className="tiny">RELEASES WHEN</div>
            <div style={{ fontFamily: "Inter", fontSize: 12 }}>night ends · returned to your account</div>
          </Box>
          <Annot arrow="↘" style={{ alignSelf: "flex-start" }}>Buffer ≠ pool. Per-user, on user's own monetary account.</Annot>
        </Phone>
      </div>

      <div>
        <VarLabel letter="B" name="History viz" note="distribution sketch" />
        <Phone label="B · How we got 12%">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Your spend pattern" />
          <Box style={{ padding: 8 }}>
            <div className="tiny">LAST 18 NIGHTS · SPEND VS. PLAN</div>
            <svg width="100%" height="90" viewBox="0 0 240 90" style={{ marginTop: 4 }}>
              <line x1="0" y1="60" x2="240" y2="60" stroke="var(--ink-3)" strokeDasharray="3 3" />
              <text x="0" y="56" fontSize="8" fontFamily="Inter">plan</text>
              {[20,35,50,65,80,95,110,125,140,155,170,185,200,215].map((x, i) => {
                const h = 12 + ((i * 7) % 36);
                return <rect key={i} x={x} y={60 - h} width="8" height={h} fill="var(--accent)" stroke="var(--ink)" strokeWidth="0.7" />;
              })}
            </svg>
            <div className="tiny" style={{ marginTop: 4 }}>median +12% · p90 +28%</div>
          </Box>
          <Box>
            <div className="tiny">YOUR Y%</div>
            <div style={{ display: "flex", gap: 4 }}>
              <Pill>5%</Pill><Pill>10%</Pill><Pill on>12%</Pill><Pill>20%</Pill>
            </div>
          </Box>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 11 }}>
            Override anytime. Default is data-driven.
          </Box>
          <Btn primary style={{ marginTop: "auto" }}>Use 12%</Btn>
        </Phone>
      </div>

      <div>
        <VarLabel letter="C" name="Absorption moment" note="when an overspend hits" />
        <Phone label="C · Buffer absorbs hit">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Heads up" right="ℹ" />
          <Box style={{ borderColor: "var(--accent)", padding: 12 }}>
            <div className="tiny">UNEXPECTED EXTRA</div>
            <div className="eur" style={{ fontSize: 22 }}>€6.20</div>
            <div className="muted">Garage Noord cover surprise</div>
          </Box>
          <Box accent>
            <div className="tiny">YOUR BUFFER ABSORBED IT</div>
            <div className="eur" style={{ fontSize: 18 }}>€8.40 → €2.20</div>
            <div className="muted">Pool & friends untouched.</div>
          </Box>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 11 }}>
            If buffer runs out, you get a Request for the remainder.
          </Box>
          <Btn primary style={{ marginTop: "auto" }}>Got it</Btn>
        </Phone>
      </div>
    </Row>
  </div>
);

// Flow 9: Join gate (low balance)
const Flow9 = () => (
  <div>
    <SectionHeader
      num="9"
      title="Join gate — low-balance block"
      subtitle="Before joining, app reads bunq monetary account balance. If under X, block participation until topped up."
    />
    <Row>
      <div>
        <VarLabel letter="A" name="Hard block" note="clear stop · top-up CTA" />
        <Phone label="A · Hard block">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Can't join yet" />
          <Box style={{ borderColor: "var(--accent)", padding: 14, textAlign: "center" }}>
            <div style={{ fontSize: 26 }}>🚧</div>
            <div style={{ fontFamily: "Architects Daughter", fontSize: 18 }}>
              Balance too low
            </div>
            <div className="muted">€32 · need €50 to join</div>
          </Box>
          <Box>
            <div className="kv"><span>Your bunq balance</span><span className="eur">€32.00</span></div>
            <div className="kv"><span>Required (X)</span><span className="eur">€50.00</span></div>
            <Line />
            <div className="kv"><span><b>Top up</b></span><span className="eur"><b>€18.00</b></span></div>
          </Box>
          <Btn primary>Top up & join</Btn>
          <Btn ghost>Decline invite</Btn>
          <Annot arrow="↘" style={{ alignSelf: "flex-start" }}>Read via bunq monetary-account API · server-side</Annot>
        </Phone>
      </div>

      <div>
        <VarLabel letter="B" name="Soft warn" note="warn but allow override (organiser opt)" />
        <Phone label="B · Soft warning">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Heads up" />
          <Box style={{ background: "var(--accent-soft)", borderColor: "var(--accent)" }}>
            <div className="tiny">YOUR BALANCE IS LOW</div>
            <div style={{ fontSize: 14 }}>€32 · organiser set €50 minimum</div>
          </Box>
          <Box>
            <div className="tiny">WHAT THIS MEANS</div>
            <div style={{ fontFamily: "Inter", fontSize: 12, lineHeight: 1.5 }}>
              You can still RSVP, but you'll need to top up before paying into the pool.
            </div>
          </Box>
          <div style={{ display: "flex", gap: 6 }}>
            <Btn ghost>RSVP for now</Btn>
            <Btn primary style={{ flex: 1 }}>Top up €18</Btn>
          </div>
          <Box dashed style={{ marginTop: "auto", fontFamily: "Inter", fontSize: 11 }}>
            Organiser can override this gate per-friend.
          </Box>
        </Phone>
      </div>

      <div>
        <VarLabel letter="C" name="Organiser view" note="who's gated, manage exceptions" />
        <Phone label="C · Organiser sees gates">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="Join status" />
          <Box accent>
            <div className="tiny">GATE THRESHOLD</div>
            <div className="eur" style={{ fontSize: 22 }}>€50</div>
          </Box>
          <div className="tiny">FRIENDS</div>
          {[
            { n: "Sam", b: "€420", ok: 1 },
            { n: "Lina", b: "€88", ok: 1 },
            { n: "Jules", b: "€32", ok: -1 },
            { n: "Tom", b: "€61", ok: 1 },
            { n: "Mira", b: "€44", ok: -1 },
          ].map((p, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Avatar letter={p.n[0]} size={24} color={p.ok === 1 ? "#cfe6df" : "#f3d2c4"} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13 }}>{p.n}</div>
                <div className="muted">{p.b} · {p.ok === 1 ? "ok" : "below gate"}</div>
              </div>
              {p.ok === 1 ? <Pill on>✓</Pill> : <Pill>nudge</Pill>}
            </div>
          ))}
          <Btn ghost style={{ marginTop: "auto" }}>Lower gate to €30</Btn>
        </Phone>
      </div>
    </Row>
  </div>
);

window.Flow7 = Flow7;
window.Flow8 = Flow8;
window.Flow9 = Flow9;
