// Flow 3: Planner agent proposes itinerary
const Flow3 = () => (
  <div>
    <SectionHeader
      num="3"
      title="Planner agent proposes the itinerary"
      subtitle="Maps + prefs in, ranked itinerary out. Friends vote / confirm. Three layouts, increasingly map-forward."
    />
    <Row>
      {/* A — chat-driven proposal */}
      <div>
        <VarLabel letter="A" name="Chat + cards" note="conversational, with venue cards inline" />
        <Phone label="A · Chat proposal">
          <StatusBar />
          <TopBar title="Planner" right="🤖" />
          <Bubble from="agent">Based on 5 of 6 prefs (dinner + cocktails, De Pijp), here's plan A:</Bubble>
          <Box accent style={{ padding: 8 }}>
            <div style={{ fontFamily: "Architects Daughter", fontSize: 14 }}>① Bar Brouw · 19:30</div>
            <div className="tiny">tapas · ★ 4.5 · 4 min walk</div>
            <div style={{ fontFamily: "Architects Daughter", fontSize: 14, marginTop: 6 }}>② Café Binnen · 21:30</div>
            <div className="tiny">cocktails · ★ 4.6 · 7 min walk</div>
            <div style={{ fontFamily: "Architects Daughter", fontSize: 14, marginTop: 6 }}>③ Garage Noord · 23:30</div>
            <div className="tiny">dance · 12 min metro</div>
          </Box>
          <Bubble from="agent">Estimated €58/person · within budget.</Bubble>
          <div style={{ display: "flex", gap: 6 }}>
            <Btn small>see plan B</Btn><Btn small>tweak</Btn>
          </div>
          <Btn primary style={{ marginTop: "auto" }}>Send to group to vote</Btn>
        </Phone>
      </div>

      {/* B — card stack swipe */}
      <div>
        <VarLabel letter="B" name="Plan stack" note="swipe between A/B/C plans" />
        <Phone label="B · Swipe plans">
          <StatusBar />
          <TopBar title="Pick a plan" right="3 plans" />
          <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
            <Pill on>plan A</Pill><Pill>B</Pill><Pill>C</Pill>
          </div>
          <Box style={{ padding: 0, overflow: "hidden" }}>
            <div className="map-sketch" style={{ height: 110 }}>
              <div style={{ position: "absolute", top: 30, left: 28, fontSize: 14 }}>📍</div>
              <div style={{ position: "absolute", top: 60, left: 90, fontSize: 14 }}>📍</div>
              <div style={{ position: "absolute", top: 80, left: 160, fontSize: 14 }}>📍</div>
            </div>
            <div style={{ padding: 8 }}>
              <div className="kv"><span>Bar Brouw</span><span className="v">19:30</span></div>
              <div className="kv"><span>Café Binnen</span><span className="v">21:30</span></div>
              <div className="kv"><span>Garage Noord</span><span className="v">23:30</span></div>
            </div>
          </Box>
          <div style={{ display: "flex", gap: 6 }}>
            <div className="tile"><div className="tile-num">€58</div><div className="tile-lbl">/ person</div></div>
            <div className="tile"><div className="tile-num">22m</div><div className="tile-lbl">walking</div></div>
            <div className="tile"><div className="tile-num">★4.5</div><div className="tile-lbl">avg rating</div></div>
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
            <Btn ghost>← B</Btn><Btn primary style={{ flex: 1 }}>Lock plan A</Btn>
          </div>
          <Annot arrow="↗" style={{ position: "absolute", right: -130, top: 100 }}>Pulled from Maps via server-side Places</Annot>
        </Phone>
      </div>

      {/* C — map-first */}
      <div>
        <VarLabel letter="C" name="Map-first" note="route on map, list as drawer" />
        <Phone label="C · Map-first">
          <StatusBar />
          <TopBar title="Tonight's route" right="⋯" />
          <div className="map-sketch" style={{ height: 220, borderRadius: 8, position: "relative" }}>
            <svg width="100%" height="100%" viewBox="0 0 200 220" style={{ position: "absolute", inset: 0 }}>
              <path d="M 30 50 Q 80 80 110 110 T 170 180" stroke="var(--accent)" strokeWidth="2.5" strokeDasharray="4 3" fill="none" />
              <circle cx="30" cy="50" r="6" fill="var(--accent)" stroke="var(--ink)" strokeWidth="1.5" />
              <circle cx="110" cy="110" r="6" fill="var(--accent)" stroke="var(--ink)" strokeWidth="1.5" />
              <circle cx="170" cy="180" r="6" fill="var(--accent)" stroke="var(--ink)" strokeWidth="1.5" />
              <text x="38" y="46" fontSize="9" fontFamily="Architects Daughter">①</text>
              <text x="118" y="106" fontSize="9" fontFamily="Architects Daughter">②</text>
              <text x="178" y="176" fontSize="9" fontFamily="Architects Daughter">③</text>
            </svg>
          </div>
          <Box style={{ padding: 8 }}>
            <div className="kv"><span>① Bar Brouw 19:30</span><span className="v">€18pp</span></div>
            <Line />
            <div className="kv"><span>② Café Binnen 21:30</span><span className="v">€22pp</span></div>
            <Line />
            <div className="kv"><span>③ Garage Noord 23:30</span><span className="v">€18pp</span></div>
          </Box>
          <Btn primary style={{ marginTop: "auto" }}>Send to group →</Btn>
        </Phone>
      </div>
    </Row>
  </div>
);

// Flow 4: Reservations agent
const Flow4 = () => (
  <div>
    <SectionHeader
      num="4"
      title="Reservations agent attempts bookings"
      subtitle="Background work with status per venue. Auto-book where possible, deep links where not. Recovery when a venue is full."
    />
    <Row>
      {/* A — status list */}
      <div>
        <VarLabel letter="A" name="Status list" note="one row per venue, live" />
        <Phone label="A · Booking status">
          <StatusBar />
          <TopBar title="Booking status" right="● live" />
          <Box>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div>
                <div>① Bar Brouw</div>
                <div className="muted">19:30 · table for 6</div>
              </div>
              <Pill on>✓ booked</Pill>
            </div>
          </Box>
          <Box>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div>
                <div>② Café Binnen</div>
                <div className="muted">21:30 · walk-in OK</div>
              </div>
              <Pill>no booking needed</Pill>
            </div>
          </Box>
          <Box style={{ borderColor: "var(--accent)" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div>
                <div>③ Garage Noord</div>
                <div className="muted">23:30 · guestlist required</div>
              </div>
              <Pill style={{ background: "var(--accent)", color: "#fff", borderColor: "var(--ink)" }}>action</Pill>
            </div>
            <Btn small style={{ marginTop: 6 }}>Open guestlist link →</Btn>
          </Box>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 11 }}>
            Agent retries failed bookings every 15min until 18:00.
          </Box>
          <Annot arrow="↘" style={{ alignSelf: "flex-start" }}>Returns actionable links when API can't auto-book</Annot>
        </Phone>
      </div>

      {/* B — agent thinking */}
      <div>
        <VarLabel letter="B" name="Agent thinking" note="show the work being done" />
        <Phone label="B · Live agent log">
          <StatusBar />
          <TopBar title="Reservations" right="🤖" />
          <Box accent style={{ padding: 8 }}>
            <div className="tiny">WORKING ON</div>
            <div>Garage Noord guestlist</div>
            <div className="muted">trying webhook · attempt 2/3</div>
          </Box>
          <div style={{ fontFamily: "Inter", fontSize: 11, color: "var(--ink-2)", lineHeight: 1.7 }}>
            <div>✓ called Places API · found id</div>
            <div>✓ checked open hours via Maps</div>
            <div>✓ Bar Brouw → reserved at 19:30</div>
            <div>· Café Binnen → no booking system</div>
            <div>↻ Garage Noord → retrying…</div>
          </div>
          <Bubble from="agent">If Garage doesn't reply by 21:00, I'll suggest Shelter as backup.</Bubble>
          <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
            <Btn ghost>Pause</Btn><Btn primary style={{ flex: 1 }}>OK, keep trying</Btn>
          </div>
        </Phone>
      </div>

      {/* C — timeline */}
      <div>
        <VarLabel letter="C" name="Timeline view" note="venues as a vertical schedule" />
        <Phone label="C · Vertical schedule">
          <StatusBar />
          <TopBar title="Tonight" />
          <div style={{ position: "relative", flex: 1, paddingLeft: 26, marginTop: 4 }}>
            <div style={{ position: "absolute", left: 8, top: 0, bottom: 0, borderLeft: "2px dashed var(--ink-3)" }} />
            {[
              { t: "19:30", v: "Bar Brouw", s: "✓ booked", ok: true },
              { t: "21:30", v: "Café Binnen", s: "walk-in", ok: true },
              { t: "23:30", v: "Garage Noord", s: "needs guestlist", ok: false },
              { t: "01:00", v: "After-bites", s: "tbd", ok: null },
            ].map((it, i) => (
              <div key={i} style={{ display: "flex", gap: 8, marginBottom: 12, position: "relative" }}>
                <div style={{
                  position: "absolute", left: -26, top: 4, width: 14, height: 14,
                  border: "2px solid var(--ink)", borderRadius: "50%",
                  background: it.ok ? "var(--accent-2)" : it.ok === false ? "var(--accent)" : "var(--paper)"
                }} />
                <div>
                  <div style={{ fontSize: 14 }}>{it.t} · {it.v}</div>
                  <div className="muted">{it.s}</div>
                </div>
              </div>
            ))}
          </div>
          <Btn ghost style={{ marginTop: "auto" }}>Add backup venue</Btn>
        </Phone>
      </div>
    </Row>
  </div>
);

window.Flow3 = Flow3;
window.Flow4 = Flow4;
