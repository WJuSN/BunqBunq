// Flow 5: Pre-night attendance confirmation + withdraw
const Flow5 = () => (
  <div>
    <SectionHeader
      num="5"
      title="Pre-first-venue: confirm attendance"
      subtitle="Before the first stop, ping everyone. Withdraw triggers refund from the pool and notifies the group."
    />
    <Row>
      <div>
        <VarLabel letter="A" name="Roll call" note="card per person, see who's in" />
        <Phone label="A · Roll call">
          <StatusBar />
          <TopBar title="Final roll call" />
          <Box accent style={{ textAlign: "center" }}>
            <div className="tiny">FIRST STOP IN</div>
            <div className="eur" style={{ fontSize: 28 }}>1h 12m</div>
            <div className="muted">Bar Brouw · 19:30</div>
          </Box>
          {[
            { n: "Sam", s: "✓ confirmed", ok: 1 },
            { n: "Lina", s: "✓ confirmed", ok: 1 },
            { n: "Jules", s: "pending…", ok: 0 },
            { n: "Mira", s: "✗ withdrew · refunded €70", ok: -1 },
            { n: "Tom", s: "✓ confirmed", ok: 1 },
          ].map((p, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Avatar letter={p.n[0]} color={p.ok === 1 ? "#cfe6df" : p.ok === -1 ? "#f3d2c4" : "#e8e0c4"} />
              <div style={{ flex: 1 }}>
                <div>{p.n}</div>
                <div className="muted">{p.s}</div>
              </div>
              {p.ok === 1 ? <Pill on>in</Pill> : p.ok === -1 ? <Pill>out</Pill> : <Pill>?</Pill>}
            </div>
          ))}
          <Annot arrow="↘" style={{ alignSelf: "flex-start" }}>Withdraw → auto-refund from pool · group notified</Annot>
        </Phone>
      </div>

      <div>
        <VarLabel letter="B" name="Self-confirm" note="joiner-side, single tap" />
        <Phone label="B · 'Are you in?' for the joiner">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Tonight's plan" />
          <Box>
            <div className="muted">FIRST STOP</div>
            <div style={{ fontSize: 16 }}>Bar Brouw · 19:30</div>
            <div className="muted">📍 Eerste van der Helststraat</div>
          </Box>
          <Box accent style={{ textAlign: "center", padding: 12 }}>
            <div style={{ fontSize: 16 }}>Are you still in?</div>
            <div className="muted">Confirm by 18:30 or you'll be marked out</div>
          </Box>
          <div style={{ display: "flex", gap: 8 }}>
            <Btn primary style={{ flex: 1 }}>✓ I'm in</Btn>
            <Btn ghost>can't make it</Btn>
          </div>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 11 }}>
            Withdrawing refunds your €70 to your bunq account.
          </Box>
          <div className="muted" style={{ marginTop: "auto" }}>4 of 6 confirmed so far</div>
        </Phone>
      </div>

      <div>
        <VarLabel letter="C" name="Withdraw flow" note="confirmation + refund preview" />
        <Phone label="C · Withdraw confirmation">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Withdraw" />
          <Box style={{ textAlign: "center", padding: 14 }}>
            <div style={{ fontSize: 24 }}>😬</div>
            <div style={{ fontFamily: "Architects Daughter", fontSize: 18 }}>Sure you can't make it?</div>
            <div className="muted">The group will be notified.</div>
          </Box>
          <Box>
            <div className="kv"><span>Pool contribution</span><span className="eur">€70.00</span></div>
            <div className="kv"><span>Anomaly buffer (held)</span><span className="eur">€8.40</span></div>
            <Line />
            <div className="kv"><span><b>Refunded to your bunq</b></span><span className="eur">€78.40</span></div>
          </Box>
          <Box dashed>
            <div className="tiny">MESSAGE TO GROUP (optional)</div>
            <Line w="80%" /><Line w="60%" />
          </Box>
          <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
            <Btn ghost style={{ flex: 1 }}>Cancel</Btn>
            <Btn primary style={{ flex: 1 }}>Withdraw</Btn>
          </div>
        </Phone>
      </div>
    </Row>
  </div>
);

// Flow 6: During the night — pay + receipt + ledger
const Flow6 = () => (
  <div>
    <SectionHeader
      num="6"
      title="During the night: pay, snap, tag"
      subtitle="Organiser pays from the pool. Everyone gets a notification. Receipt photo + tag who consumed what — three takes on tagging."
    />
    <Row>
      <div>
        <VarLabel letter="A" name="Tap-to-tag chips" note="line items + chips for friends" />
        <Phone label="A · Tap-to-tag">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="Bar Brouw · receipt" right="📷" />
          <Box style={{ padding: 0 }}>
            <div className="receipt">
              <div className="row"><span>2× Tonic</span><span>€8</span></div>
              <div style={{ display: "flex", gap: 4, marginTop: 2 }}>
                <Pill on>Sam</Pill><Pill on>Lina</Pill><Pill>+</Pill>
              </div>
              <Line />
              <div className="row"><span>3× IPA</span><span>€18</span></div>
              <div style={{ display: "flex", gap: 4, marginTop: 2 }}>
                <Pill on>Jules</Pill><Pill on>Tom</Pill><Pill on>Sam</Pill>
              </div>
              <Line />
              <div className="row"><span>Tapas plate</span><span>€24</span></div>
              <div style={{ display: "flex", gap: 4, marginTop: 2 }}>
                <Pill on>everyone</Pill>
              </div>
              <Line />
              <div className="row"><b>Total</b><b>€50</b></div>
              <div className="receipt-zigzag" />
            </div>
          </Box>
          <Btn primary style={{ marginTop: "auto" }}>Save to ledger</Btn>
        </Phone>
      </div>

      <div>
        <VarLabel letter="B" name="Drag friends" note="drag avatars onto items" />
        <Phone label="B · Drag-to-tag">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="Tag the bill" />
          <div className="placeholder" style={{ height: 80 }}>RECEIPT PHOTO</div>
          <Box>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>2× Tonic · €8</span>
              <div style={{ display: "flex", gap: -4 }}>
                <Avatar letter="S" size={20} color="#cfe6df" />
                <Avatar letter="L" size={20} color="#fde3d4" />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
              <span>3× IPA · €18</span>
              <div style={{ display: "flex", gap: 0 }}>
                <Avatar letter="J" size={20} color="#d8d3e8" />
                <Avatar letter="T" size={20} color="#e8e0c4" />
                <Avatar letter="S" size={20} color="#cfe6df" />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
              <span>Tapas · €24</span>
              <Pill on>all</Pill>
            </div>
          </Box>
          <Box dashed style={{ display: "flex", gap: 4, justifyContent: "center" }}>
            <Avatar letter="S" size={24} color="#cfe6df" />
            <Avatar letter="L" size={24} color="#fde3d4" />
            <Avatar letter="J" size={24} color="#d8d3e8" />
            <Avatar letter="T" size={24} color="#e8e0c4" />
            <Avatar letter="M" size={24} color="#f3d2c4" />
          </Box>
          <div className="tiny" style={{ textAlign: "center" }}>drag a friend onto a line ↑</div>
          <Btn primary style={{ marginTop: "auto" }}>Done</Btn>
        </Phone>
      </div>

      <div>
        <VarLabel letter="C" name="Split-evenly default" note="adjust if it wasn't equal" />
        <Phone label="C · Split-then-adjust">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="Bar Brouw · €50" />
          <Box accent style={{ textAlign: "center", padding: 12 }}>
            <div className="tiny">SPLIT EVENLY ACROSS 5</div>
            <div className="eur" style={{ fontSize: 26 }}>€10 each</div>
          </Box>
          <Box>
            <div className="tiny">ADJUSTMENTS</div>
            <div className="kv"><span>Sam</span><span className="eur">€12</span></div>
            <div className="kv"><span>Lina</span><span className="eur">€10</span></div>
            <div className="kv"><span>Jules</span><span className="eur">€10</span></div>
            <div className="kv"><span>Tom</span><span className="eur">€10</span></div>
            <div className="kv"><span>Mira</span><span className="eur">€8</span></div>
          </Box>
          <Box dashed style={{ display: "flex", gap: 4, justifyContent: "center" }}>
            <Btn small>+ shared item</Btn>
            <Btn small>+ scan receipt</Btn>
          </Box>
          <div className="tiny" style={{ marginTop: "auto", textAlign: "center", color: "var(--ink-3)" }}>
            Notification sent to all friends
          </div>
          <Btn primary>Save to ledger</Btn>
        </Phone>
      </div>
    </Row>
  </div>
);

window.Flow5 = Flow5;
window.Flow6 = Flow6;
