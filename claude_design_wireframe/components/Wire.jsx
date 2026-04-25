// Reusable wireframe primitives — sketchy mobile-frame style

const Phone = ({ label, children, w = 280, h = 580 }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
    <div className="phone-frame" style={{ width: w, height: h }}>
      <div className="phone-notch" />
      <div className="phone-inner">{children}</div>
      <div className="phone-home" />
    </div>
    <div className="phone-label">{label}</div>
  </div>
);

const Row = ({ children, gap = 36, style = {} }) => (
  <div style={{ display: "flex", gap, alignItems: "flex-start", flexWrap: "wrap", justifyContent: "center", ...style }}>
    {children}
  </div>
);

const StatusBar = () => (
  <div className="status-bar">
    <span>9:41</span>
    <span style={{ display: "flex", gap: 4 }}>
      <span>●●●</span><span>📶</span><span>▮</span>
    </span>
  </div>
);

const TopBar = ({ title, back = true, right = null }) => (
  <div className="top-bar">
    {back ? <span className="ink-arrow">←</span> : <span style={{ width: 14 }} />}
    <span className="top-title">{title}</span>
    <span style={{ minWidth: 14, textAlign: "right" }}>{right}</span>
  </div>
);

const TabBar = ({ active = "Home" }) => {
  const items = ["Home", "Cards", "Pool", "Stocks", "More"];
  return (
    <div className="tab-bar">
      {items.map((it) => (
        <div key={it} className={`tab-item ${active === it ? "tab-active" : ""}`}>
          <div className="tab-dot" />
          <span>{it}</span>
        </div>
      ))}
    </div>
  );
};

const Box = ({ children, style = {}, dashed = false, tilt = 0, accent = false, className = "" }) => (
  <div
    className={`wire-box ${dashed ? "dashed" : ""} ${accent ? "accent" : ""} ${className}`}
    style={{ transform: `rotate(${tilt}deg)`, ...style }}
  >
    {children}
  </div>
);

const Btn = ({ children, primary = false, ghost = false, small = false, style = {} }) => (
  <div
    className={`btn ${primary ? "btn-primary" : ""} ${ghost ? "btn-ghost" : ""} ${small ? "btn-small" : ""}`}
    style={style}
  >
    {children}
  </div>
);

const Pill = ({ children, on = false, style = {} }) => (
  <span className={`pill ${on ? "pill-on" : ""}`} style={style}>{children}</span>
);

const Line = ({ w = "100%", thick = false }) => (
  <div className={`scribble-line ${thick ? "thick" : ""}`} style={{ width: w }} />
);

const Avatar = ({ letter = "A", size = 28, color = "#e8d8c4" }) => (
  <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.45, background: color }}>
    {letter}
  </div>
);

const Annot = ({ children, style = {}, arrow = "↘" }) => (
  <div className="annot" style={style}>
    <span className="annot-arrow">{arrow}</span>
    <span>{children}</span>
  </div>
);

const SectionHeader = ({ num, title, subtitle }) => (
  <div className="section-header">
    <div className="section-num">{num}</div>
    <div>
      <div className="section-title">{title}</div>
      {subtitle ? <div className="section-sub">{subtitle}</div> : null}
    </div>
  </div>
);

const VarLabel = ({ letter, name, note }) => (
  <div className="var-label">
    <span className="var-letter">{letter}</span>
    <span className="var-name">{name}</span>
    {note ? <span className="var-note">— {note}</span> : null}
  </div>
);

// Sketchy chat bubble for agent UI
const Bubble = ({ from = "agent", children, style = {} }) => (
  <div className={`bubble ${from === "agent" ? "bubble-agent" : "bubble-user"}`} style={style}>
    {children}
  </div>
);

Object.assign(window, {
  Phone, Row, StatusBar, TopBar, TabBar, Box, Btn, Pill, Line, Avatar, Annot, SectionHeader, VarLabel, Bubble
});
