import React, { useEffect, useRef, useState, useCallback } from "react";
import QRCode from "./vendor/qrcode/index.js";
import QRErrorCorrectLevel from "./vendor/qrcode/QRErrorCorrectLevel.js";

export const pad = (n) => String(n).padStart(2, "0");
export const slideKey = (s) => `${s.round}-${s.practice ? "P" : ""}${s.n}`;
export const qLabel = (s) => (s.practice ? `P${s.n}` : `Q${pad(s.n)}`);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
export const HOST_TOKEN_KEY = "opex-host-token";

/* Light or dark look. The host picks it for everyone; ?theme=dark or ?theme=light in
   a page's address overrides it on that one device (handy for testing projectors). */
const URL_THEME = (() => { try { const v = new URLSearchParams(location.search).get("theme"); return v === "dark" || v === "light" ? v : null; } catch (e) { return null; } })();
export function applyTheme(t) {
  const v = URL_THEME || (t === "dark" || t === "light" ? t : null);
  if (!v) return;
  document.documentElement.dataset.theme = v;
  LS.set("opex-theme", v);
}
applyTheme(LS.get("opex-theme", "light"));

export async function post(path, body) {
  let r;
  try {
    r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  } catch (e) {
    throw Object.assign(new Error("Can't reach the quiz server. Check your connection."), { status: 0 });
  }
  let data = {};
  try { data = await r.json(); } catch (e) {}
  if (!r.ok) throw Object.assign(new Error(data.error || `Request failed (${r.status})`), { status: r.status, data });
  return data;
}

export const hostCmd = (token, cmd, args = {}) => post("/api/host/cmd", { token, cmd, ...args });

/* Live state from the server over Server-Sent Events. */
export function useStream(url) {
  // Everything is tagged with the url it came from, so data from a previous
  // connection is never mistaken for the current one.
  const [d, setD] = useState({ url: null, init: null, state: null, status: "connecting" });
  useEffect(() => {
    if (!url) { setD({ url, init: null, state: null, status: "idle" }); return; }
    setD({ url, init: null, state: null, status: "connecting" });
    const up = (patch) => setD((p) => (p.url === url ? { ...p, ...patch } : p));
    const es = new EventSource(url);
    es.addEventListener("init", (e) => up({ init: JSON.parse(e.data) }));
    es.addEventListener("state", (e) => { const st = JSON.parse(e.data); if (st && st.theme) applyTheme(st.theme); up({ state: st, status: "live" }); });
    es.addEventListener("denied", (e) => { es.close(); let x = {}; try { x = JSON.parse(e.data); } catch (z) {} up({ status: "denied:" + (x.error || "") }); });
    es.onopen = () => up({ status: "live" });
    es.onerror = () => { if (es.readyState !== 2) up({ status: "reconnecting" }); };
    return () => es.close();
  }, [url]);
  if (d.url !== url) return { init: null, state: null, status: "connecting" };
  return { init: d.init, state: d.state, status: d.status };
}

/* Free hosts (Render) sleep after 15 minutes without incoming requests, which
   would wipe the quiz. Open screens and remotes ping the server to keep it awake. */
export function useKeepAlive(minutes = 4) {
  useEffect(() => {
    const t = setInterval(() => { fetch("/api/health", { cache: "no-store" }).catch(() => {}); }, minutes * 60 * 1000);
    return () => clearInterval(t);
  }, [minutes]);
}

export function graphemes(s) {
  try { return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)].map((x) => x.segment); }
  catch (e) { return Array.from(s); }
}

export function playUrl() { return location.origin + "/play"; }
export function playUrlShort() { return location.host + "/play"; }

/* Short two-tone buzz, only after the page has had a click or key press. */
export function useBuzzSound() {
  const ctx = useRef(null);
  useEffect(() => {
    const unlock = () => {
      try {
        if (!ctx.current) ctx.current = new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.current.state === "suspended") ctx.current.resume();
      } catch (e) {}
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);
  return useCallback(() => {
    const c = ctx.current;
    if (!c || c.state !== "running") return;
    const t = c.currentTime;
    [[440, 0], [660, 0.12]].forEach(([f, d]) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.type = "square"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.18, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.22);
      o.connect(g); g.connect(c.destination); o.start(t + d); o.stop(t + d + 0.25);
    });
  }, []);
}

/* ---------- Visual parts ---------- */
export const Gear = ({ size = 18, className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M12 2.5l1.6 2.4 2.8-.8.6 2.8 2.8.6-.8 2.8 2.4 1.6-2.4 1.6.8 2.8-2.8.6-.6 2.8-2.8-.8L12 21.5l-1.6-2.4-2.8.8-.6-2.8-2.8-.6.8-2.8L2.5 12l2.4-1.6-.8-2.8 2.8-.6.6-2.8 2.8.8z" />
    <circle cx="12" cy="12" r="3.2" />
  </svg>
);

const S = { fill: "none", stroke: "currentColor", strokeWidth: "1.8" };
export const Icon = {
  left: <svg viewBox="0 0 24 24" width="20" height="20" {...S} strokeWidth="2" strokeLinecap="square"><path d="M15 5l-7 7 7 7" /></svg>,
  right: <svg viewBox="0 0 24 24" width="20" height="20" {...S} strokeWidth="2" strokeLinecap="square"><path d="M9 5l7 7-7 7" /></svg>,
  grid: <svg viewBox="0 0 24 24" width="18" height="18" {...S}><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><rect x="14" y="14" width="6" height="6" /></svg>,
  tune: <svg viewBox="0 0 24 24" width="18" height="18" {...S}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>,
  full: <svg viewBox="0 0 24 24" width="18" height="18" {...S}><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>,
  arrow: <svg viewBox="0 0 24 24" width="22" height="22" {...S} strokeWidth="2"><path d="M4 12h15M14 6l6 6-6 6" /></svg>,
  board: <svg viewBox="0 0 24 24" width="18" height="18" {...S}><path d="M5 20V10M12 20V4M19 20v-7" /></svg>,
  qr: <svg viewBox="0 0 24 24" width="18" height="18" {...S}><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" /></svg>,
  key: <svg viewBox="0 0 24 24" width="18" height="18" {...S}><circle cx="8" cy="12" r="4" /><path d="M12 12h9M18 12v3M21 12v2" /></svg>,
  users: <svg viewBox="0 0 24 24" width="16" height="16" {...S}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2M16 5.2a3 3 0 010 5.6M18 14.8c1.7.6 2.7 2.4 3 5.2" /></svg>,
};

export function Marks({ tone = "orange" }) {
  const col = tone === "pink" ? "border-pink" : "border-orange";
  return ["top-0 left-0 border-t-2 border-l-2", "top-0 right-0 border-t-2 border-r-2", "bottom-0 left-0 border-b-2 border-l-2", "bottom-0 right-0 border-b-2 border-r-2"].map((c) => (
    <span key={c} aria-hidden="true" className={"pointer-events-none absolute w-5 h-5 " + col + " " + c} style={{ margin: -9 }} />
  ));
}

export function ToolBtn({ label, active, onClick, children }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} aria-pressed={active}
      className={"w-9 h-9 grid place-items-center border transition-colors " + (active ? "border-orange text-orange-ink bg-orange/10" : "border-line text-muted hover:text-fg hover:border-muted")}>
      {children}
    </button>
  );
}

export function QR({ text, className = "" }) {
  const svg = React.useMemo(() => {
    const qr = new QRCode(-1, QRErrorCorrectLevel.M);
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
    return { n, d };
  }, [text]);
  return (
    <svg viewBox={`-3 -3 ${svg.n + 6} ${svg.n + 6}`} className={className} role="img" aria-label={`QR code for ${text}`} shapeRendering="crispEdges">
      <rect x="-3" y="-3" width={svg.n + 6} height={svg.n + 6} fill="#ffffff" />
      <path d={svg.d} fill="#0B1220" />
    </svg>
  );
}

export function PinForm({ onToken, title = "Host access", note }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!pin.trim()) { setErr("Enter the host PIN."); return; }
    setBusy(true); setErr("");
    try {
      const { token } = await post("/api/host/login", { pin });
      LS.set(HOST_TOKEN_KEY, token);
      onToken(token);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="w-full max-w-sm bg-panel border border-line">
      <div className="hazard h-2" aria-hidden="true" />
      <div className="p-5 flex flex-col gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[.18em] text-orange-ink">Control room</p>
          <h1 className="font-display font-extrabold uppercase text-3xl leading-tight">{title}</h1>
          {note && <p className="text-sm text-muted mt-1">{note}</p>}
        </div>
        <label htmlFor="host-pin" className="flex flex-col gap-1.5">
          <span className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">Host PIN</span>
          <input id="host-pin" type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value)}
            className="h-12 px-3 bg-bg border border-line text-lg tracking-[.3em] font-mono focus:border-orange outline-none" />
        </label>
        {err && <p className="text-sm text-stop" role="alert">{err}</p>}
        <button disabled={busy} className="h-12 bg-orange text-ink font-display font-extrabold uppercase tracking-[.12em] text-lg hover:brightness-110 disabled:opacity-60">{busy ? "Checking…" : "Unlock"}</button>
      </div>
    </form>
  );
}

export function Toast({ msg, onDone }) {
  useEffect(() => { if (!msg) return; const t = setTimeout(onDone, 3500); return () => clearTimeout(t); }, [msg]);
  if (!msg) return null;
  return (
    <div role="status" className="fixed left-1/2 -translate-x-1/2 z-50 max-w-[90vw] px-4 py-2.5 bg-panel border border-stop text-sm shadow-lg"
      style={{ bottom: "calc(16px + env(safe-area-inset-bottom, 0px))" }}>{msg}</div>
  );
}

export function ConnDot({ status }) {
  const live = status === "live";
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[.14em] text-muted" title={live ? "Connected" : "Reconnecting"}>
      <span className={"w-2 h-2 rounded-full " + (live ? "bg-go" : "bg-stop blink")} />
      {live ? "Live" : "Reconnecting"}
    </span>
  );
}
