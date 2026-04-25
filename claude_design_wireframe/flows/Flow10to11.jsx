// Flow 10: Past nights / history view
const Flow10 = () => (
  <div>
    <SectionHeader
      num="10"
      title="Past nights — history view"
      subtitle="See previous pools: who, where, what was spent, who got refunded. Source of defaults for future invites + buffer training."
    />
    <Row>
      <div>
        <VarLabel letter="A" name="Feed of cards" note="reverse-chronological, glanceable" />
        <Phone label="A · Card feed">
          <StatusBar />
          <TopBar title="Past nights" right="🔍" />
          {[
            { t: "Lina's bday", d: "Fri 3 May", n: 5, sp: "€312", r: "+€11.40" },
            { t: "Jordaan crawl", d: "Sat 12 Apr", n: 7, sp: "€468", r: "+€2.80" },
            { t: "Tom's leaving do", d: "Thu 27 Mar", n: 9, sp: "€612", r: "−€4.20" },
            { t: "Pre-Kingsday", d: "Sun 26 Apr", n: 6, sp: "€255", r: "+€18.10" },
          ].map((p, i) => (
            <Box key={i} style={{ padding: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontFamily: "Architects Daughter", fontSize: 14 }}>{p.t}</div>
                  <div className="muted">{p.d} · {p.n} friends</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="eur" style={{ fontSize: 14 }}>{p.sp}</div>
                  <div className="muted">you {p.r}</div>
                </div>
              </div>
            </Box>
          ))}
          <Annot arrow="↘" style={{ alignSelf: "flex-start" }}>Tap → drills into per-night ledger</Annot>
        </Phone>
      </div>

      <div>
        <VarLabel letter="B" name="Stats dash" note="aggregate insights, your patterns" />
        <Phone label="B · Patterns">
          <StatusBar />
          <TopBar title="Your nights out" />
          <div style={{ display: "flex", gap: 6 }}>
            <div className="tile"><div className="tile-num">18</div><div className="tile-lbl">nights · 6mo</div></div>
            <div className="tile"><div className="tile-num">€61</div><div className="tile-lbl">avg / night</div></div>
            <div className="tile"><div className="tile-num">+12%</div><div className="tile-lbl">over plan</div></div>
          </div>
          <Box style={{ padding: 8 }}>
            <div className="tiny">SPEND BY MONTH</div>
            <svg width="100%" height="70" viewBox="0 0 240 70">
              {[40,28,52,36,60,44].map((h, i) => (
                <rect key={i} x={20 + i * 36} y={64 - h} width="22" height={h}
                      fill="var(--accent)" stroke="var(--ink)" strokeWidth="1" />
              ))}
              <line x1="0" y1="64" x2="240" y2="64" stroke="var(--ink)" strokeWidth="1" />
            </svg>
            <div className="tiny" style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Nov</span><span>Dec</span><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span>
            </div>
          </Box>
          <Box>
            <div className="tiny">TOP CO-CONSPIRATORS</div>
            <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
              <Avatar letter="L" /><Avatar letter="J" color="#cfe6df" />
              <Avatar letter="T" color="#e8e0c4" /><Avatar letter="M" color="#f3d2c4" />
            </div>
          </Box>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 11, marginTop: "auto" }}>
            Used to seed defaults · suggest invites · tune your buffer Y%.
          </Box>
        </Phone>
      </div>

      <div>
        <VarLabel letter="C" name="Single-night detail" note="drill-in: ledger + receipts + map" />
        <Phone label="C · Night detail">
          <StatusBar />
          <TopBar title="Lina's bday · 3 May" right="⋯" />
          <Box style={{ padding: 0 }}>
            <div className="map-sketch" style={{ height: 70 }} />
            <div style={{ padding: 6 }}>
              <div className="kv"><span>① Bar Brouw</span><span className="v">€86</span></div>
              <div className="kv"><span>② Café Binnen</span><span className="v">€124</span></div>
              <div className="kv"><span>③ Garage Noord</span><span className="v">€102</span></div>
            </div>
          </Box>
          <Box>
            <div className="tiny">YOUR LEDGER</div>
            <div className="kv"><span>Paid in</span><span className="eur">€70.00</span></div>
            <div className="kv"><span>Consumed</span><span className="eur">€58.60</span></div>
            <div className="kv"><span>Refund</span><span className="eur">+€11.40</span></div>
          </Box>
          <div style={{ display: "flex", gap: 6 }}>
            <Btn small>📷 receipts (3)</Btn>
            <Btn small>↻ rerun this</Btn>
          </div>
          <Btn ghost style={{ marginTop: "auto" }}>Export to bunq statement</Btn>
        </Phone>
      </div>
    </Row>
  </div>
);

// Flow 11: Group chat thread
const Flow11 = () => (
  <div>
    <SectionHeader
      num="11"
      title="Group chat thread"
      subtitle="Where the agents post, friends banter, and money events appear inline. The thread is the canonical timeline of the night."
    />
    <Row>
      <div>
        <VarLabel letter="A" name="Mixed thread" note="messages + agent cards + money events" />
        <Phone label="A · Unified thread">
          <StatusBar />
          <TopBar title="Lina's bday 🎂" right="6" />
          <Bubble from="agent">
            <b>Plan locked.</b> Bar Brouw → Café Binnen → Garage Noord. 4/6 voted ✓
          </Bubble>
          <Box style={{ padding: 6, fontFamily: "Inter", fontSize: 11, color: "var(--ink-2)", textAlign: "center", borderStyle: "dashed" }}>
            💸 Sam paid €86 to Bar Brouw from pool
          </Box>
          <Bubble from="user" style={{ alignSelf: "flex-end" }}>otw 5 min</Bubble>
          <Bubble from="user" style={{ alignSelf: "flex-start", background: "var(--paper-2)" }}>
            <b>Jules:</b> can someone grab me a tonic
          </Bubble>
          <Bubble from="agent">⚠ Pool below €50. Top up €15 each?</Bubble>
          <div style={{ display: "flex", gap: 4 }}>
            <Btn small>yes</Btn><Btn small>not yet</Btn>
          </div>
          <Box dashed style={{ marginTop: "auto", padding: 4, display: "flex", gap: 4 }}>
            <Line w="80%" />
            <span style={{ fontSize: 14 }}>📷</span>
            <span style={{ fontSize: 14 }}>➤</span>
          </Box>
        </Phone>
      </div>

      <div>
        <VarLabel letter="B" name="Tabs in thread" note="separate Chat / Events / Money" />
        <Phone label="B · Tabbed thread">
          <StatusBar />
          <TopBar title="Lina's bday" />
          <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
            <Pill on>Chat</Pill><Pill>Events</Pill><Pill>Money</Pill>
          </div>
          <Bubble from="user" style={{ alignSelf: "flex-start", background: "var(--paper-2)" }}>
            <b>Lina:</b> what's the dress code
          </Bubble>
          <Bubble from="user" style={{ alignSelf: "flex-end" }}>casual + outerwear</Bubble>
          <Bubble from="user" style={{ alignSelf: "flex-start", background: "var(--paper-2)" }}>
            <b>Tom:</b> running 10 late
          </Bubble>
          <Bubble from="agent">FYI Tom's late — Bar Brouw holding table till 19:45.</Bubble>
          <Annot arrow="↘" style={{ alignSelf: "flex-start" }}>Money + agent live in own tabs · cleaner thread</Annot>
          <Box dashed style={{ marginTop: "auto", padding: 4 }}>
            <Line w="70%" />
          </Box>
        </Phone>
      </div>

      <div>
        <VarLabel letter="C" name="Money-event lens" note="filter to just transactions" />
        <Phone label="C · Money-only filter">
          <StatusBar />
          <TopBar title="Money in this night" right="filter" />
          {[
            { who: "Sam paid", what: "Bar Brouw", amt: "−€86.00", t: "19:42", ok: 1 },
            { who: "Sam paid", what: "Café Binnen", amt: "−€124.00", t: "21:55", ok: 1 },
            { who: "top-up", what: "5× €15 collected", amt: "+€75.00", t: "23:10", ok: 1 },
            { who: "Sam paid", what: "Garage Noord", amt: "−€102.00", t: "23:38", ok: 1 },
            { who: "settled", what: "refunds sent", amt: "−€42.10", t: "01:50", ok: 1 },
          ].map((m, i) => (
            <Box key={i} style={{ padding: 6 }}>
              <div className="kv">
                <span>{m.who} · <span className="muted">{m.what}</span></span>
                <span className="eur">{m.amt}</span>
              </div>
              <div className="muted" style={{ fontSize: 9 }}>{m.t}</div>
            </Box>
          ))}
          <div className="tiny" style={{ marginTop: "auto", textAlign: "center", color: "var(--ink-3)" }}>
            Tap any row → receipt + ledger split
          </div>
        </Phone>
      </div>
    </Row>
  </div>
);

window.Flow10 = Flow10;
window.Flow11 = Flow11;
