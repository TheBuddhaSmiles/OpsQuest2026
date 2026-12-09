import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { pad, slideKey, LS, post, useStream, useKeepAlive, Gear, ConnDot, graphemes } from "./lib.jsx";

const TEAM_KEY = "opex-team";

function JoinForm({ onJoined, notice }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [rejoin, setRejoin] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setErr("Enter a team name."); return; }
    if (rejoin && !code.trim()) { setErr("Enter your team code."); return; }
    setBusy(true); setErr("");
    try {
      const me = await post("/api/join", rejoin ? { name, code } : { name });
      LS.set(TEAM_KEY, me);
      onJoined(me);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <div className="blueprint min-h-screen flex flex-col gutter py-8">
      <div className="m-auto w-full max-w-sm flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.24em] text-orange-ink"><Gear size={16} className="spin" />OPEX · IIM Nagpur</p>
          <h1 className="font-display font-black uppercase text-6xl leading-[.85]">Clock in</h1>
          <p className="text-muted">One phone per team. Keep this page open during the quiz and buzz when you know the answer.</p>
        </div>
        {notice && <p className="text-sm border border-stop/60 text-stop px-3 py-2" role="alert">{notice}</p>}
        <form onSubmit={submit} className="bg-panel border border-line">
          <div className="hazard h-2" aria-hidden="true" />
          <div className="p-5 flex flex-col gap-4">
            <label htmlFor="team-name" className="flex flex-col gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">Team name</span>
              <input id="team-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="off" autoCapitalize="words" placeholder="e.g. Kanban Kings"
                className="h-12 px-3 bg-bg border border-line text-lg focus:border-orange outline-none placeholder:text-muted/60" />
            </label>
            {rejoin && (
              <label htmlFor="team-code" className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">Team code</span>
                <input id="team-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={4} autoComplete="off" autoCapitalize="characters" placeholder="ABCD"
                  className="h-12 px-3 bg-bg border border-line text-lg font-mono tracking-[.4em] uppercase focus:border-orange outline-none placeholder:text-muted/60" />
                <span className="text-xs text-muted">Shown at the top of the phone your team joined on.</span>
              </label>
            )}
            {err && <p className="text-sm text-stop" role="alert">{err}</p>}
            <button disabled={busy} className="h-14 bg-orange text-ink font-display font-extrabold uppercase tracking-[.14em] text-xl hover:brightness-110 disabled:opacity-60">{busy ? "Joining…" : rejoin ? "Rejoin my team" : "Join the quiz"}</button>
          </div>
        </form>
        <button type="button" onClick={() => { setRejoin((r) => !r); setErr(""); }} className="self-center text-sm text-muted hover:text-fg underline underline-offset-4">
          {rejoin ? "Join as a new team instead" : "Already joined on another phone? Rejoin my team"}
        </button>
      </div>
    </div>
  );
}

function PlayApp() {
  const [me, setMe] = useState(() => LS.get(TEAM_KEY, null));
  const [notice, setNotice] = useState("");
  const url = me ? `/api/stream?role=play&team=${encodeURIComponent(me.teamId)}&secret=${encodeURIComponent(me.secret)}` : null;
  const { init, state, status } = useStream(url);
  const [pending, setPending] = useState(false);
  useKeepAlive();
  const [msg, setMsg] = useState("");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (status.startsWith("denied")) {
      LS.del(TEAM_KEY); setMe(null);
      setNotice("Your team is no longer in the quiz. The host may have removed it or restarted the quiz. Join again below.");
    }
  }, [status]);

  if (!me) return <JoinForm notice={notice} onJoined={(m) => { setNotice(""); setMe(m); }} />;
  if (!init || !state) {
    return (
      <div className="blueprint min-h-screen grid place-items-center gutter">
        <p className="flex items-center gap-3 font-mono text-sm uppercase tracking-[.2em] text-muted"><Gear size={22} className="spin text-orange-ink" />Connecting</p>
      </div>
    );
  }

  const cur = state.current;
  const isQ = cur.type === "q" || cur.type === "logo";
  const round = cur.round ? init.rounds.find((r) => r.id === cur.round) : null;
  const team = state.teams.find((t) => t.id === me.teamId);
  const rank = team ? state.teams.findIndex((t) => t.id === me.teamId) + 1 : null;
  const pos = state.buzzer.queue.findIndex((e) => e.teamId === me.teamId);
  const mine = pos >= 0 ? state.buzzer.queue[pos] : null;
  const key = isQ ? slideKey(cur) : null;
  const revealed = !!(key && state.revealed.includes(key));
  const canBuzz = isQ && state.buzzer.open && pos < 0 && status === "live";

  const buzz = async () => {
    if (!canBuzz || pending) return;
    setPending(true); setMsg("");
    try { navigator.vibrate && navigator.vibrate(40); } catch (e) {}
    try {
      const r = await post("/api/buzz", { teamId: me.teamId, secret: me.secret });
      if (!r.ok && r.locked) setMsg("Too late. The buzzers were locked.");
    } catch (e) { setMsg(e.message); }
    setPending(false);
  };

  let face, sub, cls;
  if (mine) {
    cls = pos === 0 ? "buzzer-done text-ink" : "buzzer-queued text-white";
    face = <span className="font-display font-black text-[clamp(4rem,22vw,7.5rem)] leading-none">#{pos + 1}</span>;
    sub = pos === 0 ? "You buzzed first. Answer now!" : `You're #${pos + 1}, ${(mine.ms / 1000).toFixed(2)}s behind. Wait for the host.`;
  } else if (canBuzz || (pending && isQ)) {
    cls = "buzzer-live text-ink";
    face = <span className="font-display font-black text-[clamp(3rem,16vw,5.5rem)] uppercase leading-none tracking-wide">Buzz</span>;
    sub = "Tap the button to buzz in.";
  } else {
    cls = "buzzer-idle text-muted";
    face = <span className="font-display font-extrabold text-[clamp(1.6rem,8vw,2.4rem)] uppercase leading-none">{isQ ? "Locked" : "Stand by"}</span>;
    sub = !isQ ? (cur.type === "end" ? "That's the end of the quiz. Thanks for playing!" : cur.type === "golive" ? "Practice over. Points count from the next question." : "Waiting for the next question.") : revealed ? "Answer revealed. Get ready for the next one." : status !== "live" ? "Reconnecting…" : "Buzzers are locked for now.";
  }

  return (
    <div className="blueprint min-h-screen flex flex-col gutter">
      <header className="flex items-center gap-3 pt-3 pb-3 border-b border-line">
        <div className="flex-1 min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[.18em] text-orange-ink">Your team</p>
          <p className="font-display font-extrabold uppercase text-2xl leading-none truncate">{team ? team.name : me.name}</p>
          {me.code && <p className="font-mono text-[11px] text-muted mt-1">Team code <span className="text-fg tracking-[.2em]">{me.code}</span></p>}
        </div>
        <div className="text-right">
          <p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted">Score{rank ? ` · #${rank} of ${state.teams.length}` : ""}</p>
          <p className="font-mono tabular-nums text-2xl leading-none">{team ? team.score : 0}</p>
        </div>
      </header>

      <div className="flex items-center justify-between gap-3 py-2">
        <p className="font-mono text-[11px] uppercase tracking-[.16em] text-muted truncate">
          {round ? `R${round.id} · ${round.name}` : init.title}{isQ ? (cur.practice ? ` · Practice P${cur.n}` : ` · Q${pad(cur.n)}`) : ""}
        </p>
        <ConnDot status={status} />
      </div>

      <main className="flex-1 flex flex-col items-center justify-center gap-6 py-4">
        <div className="buzzer-ring">
          <button type="button" onPointerDown={(e) => { e.preventDefault(); buzz(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); buzz(); } }}
            disabled={!canBuzz} aria-label={canBuzz ? "Buzz" : "Buzzer not available"} className={"buzzer " + cls}>
            {face}
          </button>
        </div>
        <p className="text-center text-lg text-balance max-w-[28ch]" aria-live="polite">{msg || sub}</p>

        {cur.type === "intro" && round && (
          <div className="w-full max-w-md bg-panel/85 border border-line">
            <div className="hazard h-1.5" aria-hidden="true" />
            <div className="p-4 flex flex-col gap-3">
              <p className="font-mono text-[10px] uppercase tracking-[.18em] text-orange-ink">How Round {round.id} works</p>
              <ol className="flex flex-col gap-2 text-sm leading-snug">
                {round.rulesList.map((t, k) => <li key={k} className="grid grid-cols-[1.5rem_1fr]"><span className="font-mono text-orange-ink">{k + 1}</span><span>{t}</span></li>)}
              </ol>
              <div className="flex flex-wrap gap-1.5">
                {round.scoreChips.map((c) => <span key={c.l} className="px-2 py-1 border border-line font-mono text-xs"><span className="text-orange-ink">{c.v}</span> <span className="text-muted">{c.l}</span></span>)}
              </div>
              {round.practice > 0 && <p className="text-xs text-muted">{round.practice} practice questions first, no points.</p>}
            </div>
          </div>
        )}
        {isQ && (cur.q || cur.emoji || revealed || cur.type === "logo") && (
          <div className={"w-full max-w-md bg-panel/85 border " + (cur.bolly ? "border-pink/60" : "border-line")}>
            <div className={cur.bolly ? "film h-3" : "hazard h-1.5"} aria-hidden="true" />
            <div className="p-4 flex flex-col gap-2">
              {cur.bolly && <p className="font-mono text-[10px] uppercase tracking-[.18em] text-pink">Interval · Bollywood</p>}
              {cur.hard && <p className="font-mono text-[10px] uppercase tracking-[.18em] text-orange-ink">Deep cut</p>}
              {cur.practice && <p className="font-mono text-[10px] uppercase tracking-[.18em] text-fg">Practice · no points</p>}
              {cur.emoji && <p className="font-emoji text-4xl">{graphemes(cur.emoji).join(" ")}</p>}
              {cur.q && <p className="leading-snug">{cur.q}</p>}
              {cur.type === "logo" && <p className="text-muted">Look at the screen. {cur.prompt || "Whose logo is it?"}</p>}
              {revealed && cur.a && (
                <p className="rise pt-2 border-t border-dashed border-line">
                  <span className="block font-mono text-[10px] uppercase tracking-[.18em] text-muted">Answer</span>
                  <span className={"font-display font-extrabold uppercase text-2xl " + (cur.bolly ? "text-pink" : "text-orange-ink")}>{cur.a}</span>
                </p>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="py-4 flex justify-center" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))" }}>
        {leaving ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted">Your team stays in. Rejoin later with code {me.code}.</span>
            <button onClick={() => { LS.del(TEAM_KEY); setMe(null); setLeaving(false); }} className="px-3 py-1.5 border border-stop text-stop">Leave</button>
            <button onClick={() => setLeaving(false)} className="px-3 py-1.5 border border-line text-muted">Stay</button>
          </div>
        ) : (
          <button onClick={() => setLeaving(true)} className="text-sm text-muted hover:text-fg underline underline-offset-4">Switch team on this phone</button>
        )}
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<PlayApp />);
