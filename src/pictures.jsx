import React from "react";

/* Concept pictures for the visual round, drawn on the light logo card.
   Each is a 400 x 400 SVG in the quiz palette. Ids match `picture` in quiz-data.js. */

const C = {
  navy: "#0B1220", ink: "#1B2A44", steel: "#5B6B85", mist: "#C9D2DF", line: "#8A98AE",
  orange: "#FF7A1A", blue: "#4D8DF0", red: "#E5484D", green: "#2FA866", white: "#FFFFFF",
};
const MONO = "'IBM Plex Mono', ui-monospace, monospace";
const Label = ({ x, y, children, size = 15, fill = C.steel, anchor = "middle", weight = 600 }) => (
  <text x={x} y={y} textAnchor={anchor} fontFamily={MONO} fontSize={size} fontWeight={weight} letterSpacing="2" fill={fill}>{children}</text>
);
const Box = ({ x, y, w = 26, h = 22, fill = C.orange }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx="3" fill={fill} />
    <line x1={x + 4} y1={y + h / 2} x2={x + w - 4} y2={y + h / 2} stroke={C.navy} strokeOpacity=".25" strokeWidth="2" />
  </g>
);

function Kanban() {
  const cols = [{ x: 24, t: "TO DO", n: 4 }, { x: 148, t: "DOING", n: 2 }, { x: 272, t: "DONE", n: 3 }];
  return (
    <g>
      {cols.map((c) => (
        <g key={c.t}>
          <rect x={c.x} y="40" width="104" height="320" rx="8" fill={C.white} stroke={C.mist} strokeWidth="2" />
          <rect x={c.x} y="40" width="104" height="38" rx="8" fill={C.ink} />
          <rect x={c.x} y="64" width="104" height="14" fill={C.ink} />
          <Label x={c.x + 52} y="65" fill={C.white} size={14}>{c.t}</Label>
          {Array.from({ length: c.n }, (_, k) => (
            <g key={k}>
              <rect x={c.x + 10} y={94 + k * 62} width="84" height="50" rx="5" fill={c.t === "DONE" ? "#E3F4EA" : c.t === "DOING" ? "#FFE8D6" : "#E7EEFA"} stroke={c.t === "DONE" ? C.green : c.t === "DOING" ? C.orange : C.blue} strokeWidth="2" />
              <rect x={c.x + 18} y={104 + k * 62} width="44" height="6" rx="3" fill={C.steel} opacity=".6" />
              <rect x={c.x + 18} y={118 + k * 62} width="62" height="6" rx="3" fill={C.steel} opacity=".35" />
            </g>
          ))}
        </g>
      ))}
      <g transform="rotate(-6 200 290)">
        <rect x="150" y="262" width="84" height="50" rx="5" fill="#FFE8D6" stroke={C.orange} strokeWidth="3" />
        <rect x="158" y="272" width="44" height="6" rx="3" fill={C.steel} opacity=".6" />
      </g>
      <path d="M244 290 C 262 290, 270 282, 284 274" fill="none" stroke={C.orange} strokeWidth="4" strokeLinecap="round" markerEnd="url(#arrowO)" />
    </g>
  );
}

function Bottleneck() {
  return (
    <g>
      {[110, 160, 210, 260].map((y, k) => (
        <g key={y}>
          <rect x="20" y={y} width="120" height="18" rx="3" fill={C.mist} />
          <Box x={28 + (k % 2) * 30} y={y - 2} />
          <Box x={92 - (k % 2) * 20} y={y - 2} />
        </g>
      ))}
      <path d="M140 104 L196 178 L196 222 L140 296" fill="none" stroke={C.line} strokeWidth="3" strokeDasharray="6 6" />
      {[[150, 168], [170, 180], [154, 196], [174, 206], [152, 222], [166, 236], [160, 150], [158, 250]].map(([x, y], k) => (
        <Box key={k} x={x - 4} y={y - 6} w={22} h={18} fill={k % 3 === 0 ? C.red : C.orange} />
      ))}
      <rect x="200" y="160" width="64" height="80" rx="8" fill={C.ink} />
      <circle cx="232" cy="200" r="20" fill={C.white} />
      <line x1="232" y1="200" x2="232" y2="186" stroke={C.ink} strokeWidth="4" strokeLinecap="round" />
      <line x1="232" y1="200" x2="242" y2="206" stroke={C.ink} strokeWidth="4" strokeLinecap="round" />
      <rect x="264" y="191" width="120" height="18" rx="3" fill={C.mist} />
      <Box x={340} y={189} />
      <path d="M296 182 L366 182" stroke={C.line} strokeWidth="3" markerEnd="url(#arrowG)" />
    </g>
  );
}

function PokaYoke() {
  const Fixture = ({ x }) => (
    <g>
      <path d={`M${x} 300 h130 v-70 h-40 v-30 h-50 v30 h-40 z`} fill={C.mist} stroke={C.steel} strokeWidth="3" />
    </g>
  );
  return (
    <g>
      <Fixture x={25} />
      <path d="M50 168 h80 v-36 h-40 v-24 h-40 z" transform="translate(15 34)" fill={C.blue} stroke={C.ink} strokeWidth="3" />
      <path d="M90 120 v40" stroke={C.green} strokeWidth="4" markerEnd="url(#arrowGreen)" />
      <circle cx="90" cy="345" r="22" fill={C.green} />
      <path d="M79 345 l8 8 l14 -16" fill="none" stroke={C.white} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />

      <Fixture x={245} />
      <path d="M270 110 h80 v36 h-40 v24 h-40 z" fill={C.blue} stroke={C.ink} strokeWidth="3" transform="rotate(180 310 140)" />
      <line x1="262" y1="186" x2="358" y2="186" stroke={C.red} strokeWidth="5" />
      <circle cx="310" cy="345" r="22" fill={C.red} />
      <path d="M301 336 l18 18 M319 336 l-18 18" stroke={C.white} strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

function Jidoka() {
  return (
    <g>
      <line x1="200" y1="70" x2="200" y2="190" stroke={C.steel} strokeWidth="8" />
      <rect x="176" y="40" width="48" height="60" rx="10" fill={C.ink} />
      <circle cx="200" cy="70" r="18" fill={C.red} />
      {[[-1, -1], [1, -1], [-1.3, 0], [1.3, 0]].map(([dx, dy], k) => (
        <line key={k} x1={200 + dx * 34} y1={70 + dy * 26} x2={200 + dx * 52} y2={70 + dy * 40} stroke={C.red} strokeWidth="5" strokeLinecap="round" />
      ))}
      <rect x="10" y="250" width="380" height="26" rx="13" fill={C.ink} />
      {[30, 90, 150, 210, 270, 330, 370].map((x) => <circle key={x} cx={x} cy="263" r="7" fill={C.steel} />)}
      {[40, 120, 280, 340].map((x) => <rect key={x} x={x - 22} y="206" width="44" height="40" rx="5" fill={C.orange} />)}
      <rect x="178" y="206" width="44" height="40" rx="5" fill={C.red} />
      <path d="M190 216 l20 20 M210 216 l-20 20" stroke={C.white} strokeWidth="5" strokeLinecap="round" />
      <rect x="140" y="300" width="120" height="44" rx="8" fill={C.white} stroke={C.red} strokeWidth="3" />
      <rect x="166" y="311" width="10" height="22" rx="2" fill={C.red} />
      <rect x="184" y="311" width="10" height="22" rx="2" fill={C.red} />
      <Label x={226} y={328} fill={C.red} size={14} anchor="middle">STOP</Label>
    </g>
  );
}

function Bullwhip() {
  const wave = (x0, amp) => {
    let d = `M${x0} 200`;
    for (let i = 1; i <= 24; i++) { const x = x0 + i * 4; d += ` L${x} ${200 - amp * Math.sin((i / 24) * Math.PI * 2)}`; }
    return d;
  };
  return (
    <g>
      <line x1="16" y1="200" x2="384" y2="200" stroke={C.mist} strokeWidth="2" strokeDasharray="4 6" />
      <path d={wave(20, 10)} fill="none" stroke={C.blue} strokeWidth="5" strokeLinecap="round" />
      <path d={wave(144, 38)} fill="none" stroke={C.blue} strokeWidth="5" strokeLinecap="round" />
      <path d={wave(268, 96)} fill="none" stroke={C.orange} strokeWidth="6" strokeLinecap="round" />
      <g transform="translate(46 300)">
        <rect x="-26" y="0" width="52" height="40" rx="4" fill={C.ink} /><rect x="-30" y="-10" width="60" height="12" rx="3" fill={C.blue} /><rect x="-8" y="18" width="16" height="22" fill={C.mist} />
      </g>
      <g transform="translate(170 300)">
        <rect x="-34" y="4" width="46" height="30" rx="4" fill={C.ink} /><rect x="12" y="14" width="22" height="20" rx="3" fill={C.steel} />
        <circle cx="-20" cy="38" r="7" fill={C.steel} /><circle cx="22" cy="38" r="7" fill={C.steel} />
      </g>
      <g transform="translate(316 300)">
        <path d="M-34 40 V8 L-16 18 V8 L2 18 V8 L20 18 V-14 H34 V40 Z" fill={C.ink} />
      </g>
      <path d="M60 372 L340 372" stroke={C.line} strokeWidth="3" markerEnd="url(#arrowG)" />
    </g>
  );
}

function Fishbone() {
  const bones = [
    { x: 120, up: true, t: "MAN" }, { x: 240, up: true, t: "MACHINE" },
    { x: 120, up: false, t: "METHOD" }, { x: 240, up: false, t: "MATERIAL" },
  ];
  return (
    <g>
      <line x1="24" y1="200" x2="300" y2="200" stroke={C.ink} strokeWidth="6" />
      <path d="M300 160 L376 160 L376 240 L300 240 Z" fill={C.orange} />
      <rect x="312" y="186" width="52" height="8" rx="4" fill={C.white} opacity=".85" />
      <rect x="312" y="202" width="36" height="8" rx="4" fill={C.white} opacity=".6" />
      {bones.map((b) => {
        const y2 = b.up ? 70 : 330;
        return (
          <g key={b.t}>
            <line x1={b.x} y1={y2} x2={b.x + 60} y2="200" stroke={C.ink} strokeWidth="4" />
            {[0.35, 0.65].map((f) => {
              const x = b.x + 60 * f; const y = y2 + (200 - y2) * f;
              return <line key={f} x1={x} y1={y} x2={x - 40} y2={y} stroke={C.steel} strokeWidth="3" />;
            })}
            <Label x={b.x} y={b.up ? 56 : 356} size={14}>{b.t}</Label>
          </g>
        );
      })}
    </g>
  );
}


function Gantt() {
  const rows = [[40, 120, C.blue], [110, 150, C.blue], [200, 90, C.orange], [240, 110, C.blue], [300, 70, C.orange]];
  return (
    <g>
      {[0, 1, 2, 3, 4, 5, 6].map((k) => <line key={k} x1={40 + k * 52} y1="70" x2={40 + k * 52} y2="340" stroke={C.mist} strokeWidth="2" />)}
      <line x1="30" y1="340" x2="372" y2="340" stroke={C.steel} strokeWidth="3" />
      {rows.map(([x, w, col], k) => (
        <g key={k}>
          <rect x="16" y={96 + k * 48} width="16" height="10" rx="3" fill={C.steel} opacity=".5" />
          <rect x={x} y={88 + k * 48} width={w} height="26" rx="5" fill={col} />
        </g>
      ))}
      <line x1="200" y1="60" x2="200" y2="350" stroke={C.red} strokeWidth="3" strokeDasharray="6 6" />
      <path d="M270 126 C 290 126, 300 140, 300 166" fill="none" stroke={C.ink} strokeWidth="2.5" markerEnd="url(#arrowG)" />
    </g>
  );
}

function Pareto() {
  const h = [200, 130, 80, 50, 34, 22, 14];
  let cum = 0; const total = h.reduce((a, b) => a + b, 0);
  const pts = h.map((v, k) => { cum += v; return [62 + k * 44, 330 - (cum / total) * 250]; });
  return (
    <g>
      <line x1="40" y1="330" x2="370" y2="330" stroke={C.steel} strokeWidth="3" />
      <line x1="40" y1="70" x2="40" y2="330" stroke={C.steel} strokeWidth="3" />
      {h.map((v, k) => <rect key={k} x={44 + k * 44} y={330 - v} width="36" height={v} fill={k < 2 ? C.orange : C.blue} />)}
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={C.ink} strokeWidth="4" strokeLinejoin="round" />
      {pts.map(([x, y], k) => <circle key={k} cx={x} cy={y} r="6" fill={C.white} stroke={C.ink} strokeWidth="3" />)}
      <line x1="40" y1={330 - 0.8 * 250} x2="370" y2={330 - 0.8 * 250} stroke={C.red} strokeWidth="2" strokeDasharray="6 6" />
    </g>
  );
}

function Forklift() {
  return (
    <g>
      <line x1="20" y1="320" x2="380" y2="320" stroke={C.mist} strokeWidth="4" />
      <rect x="110" y="200" width="150" height="80" rx="10" fill={C.orange} />
      <path d="M150 200 V120 H230 L250 200" fill="none" stroke={C.ink} strokeWidth="8" strokeLinejoin="round" />
      <rect x="236" y="230" width="34" height="50" rx="6" fill={C.ink} />
      <rect x="280" y="90" width="10" height="210" fill={C.steel} />
      <rect x="296" y="90" width="10" height="210" fill={C.steel} />
      <rect x="290" y="252" width="80" height="8" fill={C.ink} />
      <rect x="300" y="238" width="66" height="14" rx="2" fill="#C68A4E" />
      <rect x="306" y="190" width="54" height="48" rx="3" fill="#E3B47C" />
      <line x1="306" y1="214" x2="360" y2="214" stroke="#C68A4E" strokeWidth="3" />
      <circle cx="145" cy="292" r="28" fill={C.ink} /><circle cx="145" cy="292" r="10" fill={C.mist} />
      <circle cx="235" cy="296" r="24" fill={C.ink} /><circle cx="235" cy="296" r="8" fill={C.mist} />
    </g>
  );
}

const PICTURES = { kanban: Kanban, bottleneck: Bottleneck, pokayoke: PokaYoke, jidoka: Jidoka, bullwhip: Bullwhip, fishbone: Fishbone, gantt: Gantt, pareto: Pareto, forklift: Forklift };
export const hasPicture = (id) => !!PICTURES[id];

export function ConceptPicture({ id, label, className = "" }) {
  const P = PICTURES[id];
  if (!P) return null;
  return (
    <svg viewBox="0 0 400 400" className={className} role="img" aria-label={label || "Concept picture"}>
      <defs>
        <marker id="arrowO" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill={C.orange} /></marker>
        <marker id="arrowG" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill={C.line} /></marker>
        <marker id="arrowGreen" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill={C.green} /></marker>
      </defs>
      <rect width="400" height="400" fill="#F2F3F5" />
      <P />
    </svg>
  );
}
