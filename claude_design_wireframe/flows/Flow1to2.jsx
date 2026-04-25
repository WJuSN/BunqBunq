// Flow 1: Organiser creates a night out
// 3 variations: chat-driven setup / form wizard / one-card express
const Flow1 = () => (
  <div>
    <SectionHeader
      num="1"
      title="Organiser creates the night out"
      subtitle="Set target per person, schedule window, low-balance threshold X, confirmation quorum, and invite friends. Three takes on the same setup."
    />
    <Row>
      {/* A — chat with planner */}
      <div>
        <VarLabel letter="A" name="Chat-with-planner" note="conversational setup, AI fills the form" />
        <Phone label="A · Conversational setup">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="New Night Out" right="✕" />
          <Box accent style={{ padding: 8 }}>
            <div className="tiny">PLANNER · ROLE</div>
            <div style={{ fontSize: 16 }}>Friday in Amsterdam? How many friends, and what's the budget per head?</div>
          </Box>
          <Bubble from="user">~6 friends, €70pp, dinner + bar</Bubble>
          <Bubble from="agent">Got it. Low-balance cutoff to block joiners?</Bubble>
          <Bubble from="user">€50</Bubble>
          <Bubble from="agent">Quorum to confirm plan?</Bubble>
          <Box style={{ display: "flex", gap: 6, justifyContent: "center" }}>
            <Pill on>4 of 6</Pill><Pill>5 of 6</Pill><Pill>all</Pill>
          </Box>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 11 }}>
            Draft: <b>Fri 3 May</b> · €70pp · 6 friends · X=€50
          </Box>
          <Btn primary style={{ marginTop: "auto" }}>Send invites →</Btn>
          <Annot arrow="←" style={{ alignSelf: "flex-start" }}>Planner agent in disguise as setup wizard</Annot>
        </Phone>
      </div>

      {/* B — form wizard */}
      <div>
        <VarLabel letter="B" name="Stepped form" note="classic wizard, max control" />
        <Phone label="B · Stepped wizard">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="Step 2 of 4" right="…" />
          <div className="tiny">PROGRESS</div>
          <div style={{ display: "flex", gap: 4 }}>
            <Line w="100%" thick /><Line w="100%" thick /><Line w="100%" /><Line w="100%" />
          </div>
          <div style={{ fontFamily: "Architects Daughter", fontSize: 20, marginTop: 4 }}>The basics</div>
          <Box>
            <div className="tiny">NAME</div>
            <div>Lina's birthday 🎉</div>
          </Box>
          <Box>
            <div className="tiny">DATE WINDOW</div>
            <div>Fri 3 May · 19:00 → late</div>
          </Box>
          <Box>
            <div className="tiny">TARGET / PERSON</div>
            <div className="eur">€ 70.00</div>
          </Box>
          <Box>
            <div className="tiny">LOW-BALANCE GATE (X)</div>
            <div>€50 · block joiners under this</div>
          </Box>
          <Box>
            <div className="tiny">QUORUM TO LOCK PLAN</div>
            <div style={{ display: "flex", gap: 4, marginTop: 2 }}>
              <Pill>50%</Pill><Pill on>67%</Pill><Pill>100%</Pill>
            </div>
          </Box>
          <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
            <Btn ghost>Back</Btn>
            <Btn primary style={{ flex: 1 }}>Next →</Btn>
          </div>
        </Phone>
      </div>

      {/* C — one-card express */}
      <div>
        <VarLabel letter="C" name="Express card" note="all-on-one, defaults pre-filled" />
        <Phone label="C · Single-card express">
          <span className="pov-badge pov-organiser">Organiser</span>
          <StatusBar />
          <TopBar title="Quick night out" />
          <Box style={{ padding: 12, background: "var(--paper-2)" }}>
            <div className="tiny">TITLE</div>
            <Line w="80%" />
            <div className="tiny" style={{ marginTop: 8 }}>WHEN</div>
            <div>this Friday · 19:00</div>
            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              <div style={{ flex: 1 }}>
                <div className="tiny">€ / PERSON</div>
                <div className="eur" style={{ fontSize: 22 }}>€70</div>
              </div>
              <div style={{ flex: 1 }}>
                <div className="tiny">MIN BAL</div>
                <div className="eur" style={{ fontSize: 22 }}>€50</div>
              </div>
              <div style={{ flex: 1 }}>
                <div className="tiny">QUORUM</div>
                <div className="eur" style={{ fontSize: 22 }}>4/6</div>
              </div>
            </div>
            <div className="tiny" style={{ marginTop: 8 }}>INVITE</div>
            <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
              <Avatar letter="L" color="#fde3d4" /><Avatar letter="J" color="#cfe6df" />
              <Avatar letter="M" color="#e8d8c4" /><Avatar letter="S" color="#d8d3e8" />
              <Avatar letter="T" color="#e8e0c4" /><Avatar letter="+" color="var(--paper)" />
            </div>
          </Box>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 10, color: "var(--ink-3)" }}>
            We'll create a bunq.me link per friend and check balances on join.
          </Box>
          <Btn primary style={{ marginTop: "auto" }}>Create & share</Btn>
          <Annot arrow="↗" style={{ position: "absolute", right: -120, top: 90 }}>
            Defaults from past nights · 1-tap edit
          </Annot>
        </Phone>
      </div>
    </Row>
  </div>
);

// Flow 2: Joiner via bunq.me link
const Flow2 = () => (
  <div>
    <SectionHeader
      num="2"
      title="Friend joins via bunq.me link"
      subtitle="Each friend lands on a join page, sees what's being asked, drops prefs (location/activity), and pays into the pool."
    />
    <Row>
      {/* A — landing → prefs → pay */}
      <div>
        <VarLabel letter="A" name="Long form" note="prefs + availability before payment" />
        <Phone label="A · Prefs first, pay last">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="bunq.me/lina-bday" />
          <Box accent>
            <div className="tiny">YOU'RE INVITED</div>
            <div style={{ fontSize: 18 }}>Lina's birthday · Fri 3 May</div>
            <div className="muted">Hosted by Sam · €70 per person</div>
          </Box>
          <div className="tiny">CAN YOU MAKE IT?</div>
          <div style={{ display: "flex", gap: 6 }}>
            <Pill on>Yes</Pill><Pill>Maybe</Pill><Pill>No</Pill>
          </div>
          <div className="tiny">VIBES</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            <Pill on>dinner</Pill><Pill on>cocktails</Pill><Pill>club</Pill><Pill>chill</Pill>
          </div>
          <div className="tiny">STARTING FROM</div>
          <Box style={{ padding: 6 }}>📍 De Pijp</Box>
          <Btn primary style={{ marginTop: "auto" }}>Pay €70 with bunq</Btn>
        </Phone>
      </div>

      {/* B — pay first, prefs after */}
      <div>
        <VarLabel letter="B" name="Pay first" note="lower friction, prefs collected after" />
        <Phone label="B · Pay-first nudge">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="Join the pool" />
          <div style={{ textAlign: "center", padding: "8px 0" }}>
            <Avatar letter="S" size={48} color="#fde3d4" />
            <div style={{ fontFamily: "Architects Daughter", fontSize: 18, marginTop: 4 }}>
              Sam invited you
            </div>
            <div className="muted">Lina's birthday · Friday</div>
          </div>
          <Box style={{ textAlign: "center", padding: 14 }}>
            <div className="tiny">YOUR SHARE</div>
            <div className="eur" style={{ fontSize: 36 }}>€70.00</div>
            <div className="muted">into the night-out pool</div>
          </Box>
          <Btn primary>Pay with bunq →</Btn>
          <div className="tiny" style={{ textAlign: "center" }}>or</div>
          <Btn ghost>Just RSVP first</Btn>
          <Box dashed style={{ fontFamily: "Inter", fontSize: 10 }}>
            We'll ask your prefs after you're in.
          </Box>
          <Annot arrow="↗" style={{ position: "absolute", right: -130, top: 130 }}>
            Lowest-friction join
          </Annot>
        </Phone>
      </div>

      {/* C — combined card */}
      <div>
        <VarLabel letter="C" name="One scroll" note="prefs + pay on a single card" />
        <Phone label="C · Single scroll">
          <span className="pov-badge pov-joiner">Joiner</span>
          <StatusBar />
          <TopBar title="bunq.me/lina-bday" />
          <Box style={{ padding: 10 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Avatar letter="🎂" size={32} color="#fde3d4" />
              <div>
                <div style={{ fontFamily: "Architects Daughter", fontSize: 16 }}>Lina's bday</div>
                <div className="muted">Fri 3 May · 6 going · €70pp</div>
              </div>
            </div>
          </Box>
          <Box>
            <div className="tiny">RSVP</div>
            <div style={{ display: "flex", gap: 4 }}>
              <Pill on>✓ in</Pill><Pill>maybe</Pill><Pill>out</Pill>
            </div>
          </Box>
          <Box>
            <div className="tiny">START / NEIGHBORHOOD</div>
            <Line w="60%" />
          </Box>
          <Box>
            <div className="tiny">VIBES (pick any)</div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 2 }}>
              <Pill on>dinner</Pill><Pill>bar</Pill><Pill on>dance</Pill><Pill>late</Pill>
            </div>
          </Box>
          <Btn primary style={{ marginTop: "auto" }}>Confirm & pay €70</Btn>
        </Phone>
      </div>
    </Row>
  </div>
);

window.Flow1 = Flow1;
window.Flow2 = Flow2;
