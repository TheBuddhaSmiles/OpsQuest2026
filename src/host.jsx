import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { pad, slideKey, LS, HOST_TOKEN_KEY, useStream, useKeepAlive, hostCmd, Gear, Icon, PinForm, Toast, ConnDot } from "./lib.jsx";
import { BuzzPill, DeepCut } from "./deck.jsx";
import { ConceptPicture } from "./pictures.jsx";

const slideLabel = (s, rounds) => {
  if (s.type === "intro") return `Round ${s.round} intro · ${rounds.find((r) => r.id === s.round).name}`;
  if (s.type === "end") return "End of shift (podium)";
  if (s.type === "golive") return `R${s.round} · Practice over`;
  if (s.practice) return `R${s.round} · Practice P${s.n}`;
  return `R${s.round} · Q${pad(s.n)}${s.bolly ? " · Bollywood" : ""}`;
};

function Panel({ title, right, children, tone }) {
  return (
    <section className="bg-panel border border-line">
      <div className={tone === "pink" ? "film h-3" : "hazard h-1.5"} aria-hidden="true" />
      <div className="flex items-center gap-3 px-4 pt-3">
        <h2 className="font-mono text-[11px] uppercase tracking-[.18em] text-muted flex-1">{title}</h2>
        {right}
      </div>
      <div className="p-4 pt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function ConfirmButton({ label, confirm, onConfirm, className = "" }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  return armed ? (
    <button onClick={() => { setArmed(false); onConfirm(); }} className={"px-3 py-2 border border-stop bg-stop/15 text-stop text-sm font-medium " + className}>{confirm}</button>
  ) : (
    <button onClick={() => setArmed(true)} className={"px-3 py-2 border border-line text-sm text-muted hover:text-fg hover:border-muted " + className}>{label}</button>
  );
}

function Toggle({ id, label, checked, onChange, hint }) {
  return (
    <label htmlFor={id} className="flex items-start gap-3">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 w-4 h-4 accent-orange" />
      <span className="flex flex-col"><span className="text-sm font-medium">{label}</span>{hint && <span className="text-xs text-muted">{hint}</span>}</span>
    </label>
  );
}

function NumberField({ id, label, value, onCommit, min, max }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">{label}</span>
      <input id={id} type="number" inputMode="numeric" min={min} max={max} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => onCommit(Number(v))}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        className="h-10 w-24 px-2 bg-bg border border-line font-mono tabular-nums focus:border-orange outline-none" />
    </label>
  );
}

function TeamRow({ t, rank, cmd, code }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(t.name);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 border-b border-line last:border-b-0">
      <span className="w-6 font-mono text-xs text-muted tabular-nums">{rank}</span>
      <span className={"w-2 h-2 rounded-full shrink-0 " + (t.online ? "bg-go" : "bg-line")} title={t.online ? "Phone connected" : "Phone not connected"} />
      {editing ? (
        <form className="flex-1 min-w-0 flex gap-2" onSubmit={(e) => { e.preventDefault(); cmd("renameTeam", { teamId: t.id, name }).then((ok) => ok && setEditing(false)); }}>
          <label htmlFor={`rename-${t.id}`} className="sr-only">Team name</label>
          <input id={`rename-${t.id}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={24} className="flex-1 min-w-0 h-9 px-2 bg-bg border border-line focus:border-orange outline-none" />
          <button className="px-3 border border-orange text-orange-ink text-sm">Save</button>
        </form>
      ) : (
        <button onClick={() => { setName(t.name); setEditing(true); }} className="flex-1 min-w-0 text-left truncate hover:text-orange-ink" title="Rename team">
          <span className="font-medium">{t.name}</span>{code && <span className="ml-2 font-mono text-[11px] text-muted tracking-[.15em]">{code}</span>}
        </button>
      )}
      <span className="font-mono tabular-nums text-lg w-12 text-right">{t.score}</span>
      <div className="flex gap-1">
        <button onClick={() => cmd("score", { teamId: t.id, delta: -5 })} className="w-10 h-9 border border-line font-mono text-sm hover:border-muted" aria-label={`Take 5 points from ${t.name}`}>−5</button>
        <button onClick={() => cmd("score", { teamId: t.id, delta: 5 })} className="w-10 h-9 border border-line font-mono text-sm hover:border-muted" aria-label={`Give 5 points to ${t.name}`}>+5</button>
        <ConfirmButton label="Remove" confirm="Remove team" onConfirm={() => cmd("removeTeam", { teamId: t.id })} />
      </div>
    </li>
  );
}

function HostApp() {
  const [token, setToken] = useState(() => LS.get(HOST_TOKEN_KEY, null));
  const [expired, setExpired] = useState(false);
  const { init, state, status } = useStream(token ? "/api/stream?role=host&token=" + encodeURIComponent(token) : null);
  const [toast, setToast] = useState("");
  useKeepAlive();

  useEffect(() => { if (status.startsWith("denied")) { LS.del(HOST_TOKEN_KEY); setToken(null); setExpired(true); } }, [status]);

  const cmd = (c, a) => hostCmd(token, c, a).then(() => true).catch((e) => {
    if (e.status === 401) { LS.del(HOST_TOKEN_KEY); setToken(null); setExpired(true); }
    else setToast(e.message);
    return false;
  });

  if (!token) {
    return (
      <div className="blueprint min-h-screen grid place-items-center gutter py-10">
        <PinForm title="Host remote" note={expired ? "Your session ended, most likely because the server restarted. Enter the PIN again." : "Run the quiz from this phone or laptop: move slides, open buzzers and score teams."} onToken={(t) => { setExpired(false); setToken(t); }} />
      </div>
    );
  }
  if (!init || !state) {
    return <div className="blueprint min-h-screen grid place-items-center"><p className="flex items-center gap-3 font-mono text-sm uppercase tracking-[.2em] text-muted"><Gear size={22} className="spin text-orange-ink" />Connecting</p></div>;
  }

  const s = init.hostSlides[state.slide];
  const cur = state.current;
  const isQ = s.type === "q" || s.type === "logo";
  const key = isQ ? slideKey(s) : null;
  const revealed = !!(key && state.revealed.includes(key));
  const round = s.round ? init.rounds.find((r) => r.id === s.round) : null;
  const q = state.buzzer.queue;
  const set = state.settings;
  // Carryover rounds score by place in the buzz queue; other rounds use the Rules panel values.
  const ladder = round && round.scoring && round.scoring.ladder;
  const ptsCorrect = (k) => (ladder ? ladder[Math.min(k, ladder.length - 1)] : set.correct);
  const ptsWrong = round && round.scoring && typeof round.scoring.wrong === "number" ? round.scoring.wrong : set.wrong;

  return (
    <div className="blueprint min-h-screen gutter pb-24">
      <header className="sticky top-0 z-20 -mx-4 px-4 bg-bg/95 backdrop-blur border-b border-line flex items-center gap-3 py-3" style={{ top: "env(safe-area-inset-top, 0px)" }}>
        <Gear size={20} className="text-orange-ink spin" />
        <div className="flex-1 min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[.18em] text-orange-ink">{init.org}</p>
          <h1 className="font-display font-extrabold uppercase text-xl leading-none truncate">Host remote</h1>
        </div>
        <ConnDot status={status} />
        <a href="/screen" target="_blank" rel="noopener" className="hidden sm:inline px-3 py-1.5 border border-line text-sm text-muted hover:text-fg">Open screen</a>
      </header>

      <div className="max-w-6xl mx-auto pt-4 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
        <div className="flex flex-col gap-4 min-w-0">
          <Panel title={round ? `${round.station} · Round ${round.id} · ${round.name}` : "Quiz"} tone={s.bolly ? "pink" : undefined}
            right={<span className="font-mono text-xs tabular-nums text-muted">{state.slide + 1} / {init.slides.length}</span>}>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-display font-extrabold uppercase text-2xl leading-none">{isQ ? (s.practice ? `Practice P${s.n}` : `Q${pad(s.n)}`) : s.type === "intro" ? "Round intro" : s.type === "golive" ? "Practice over" : "End of shift"}</span>
              {s.practice && <span className="font-mono text-[11px] uppercase tracking-[.16em] px-2 py-0.5 border border-fg/70">No points</span>}
              {s.cat && <span className={"font-mono text-[11px] uppercase tracking-[.16em] px-2 py-0.5 border " + (s.bolly ? "border-pink text-pink" : "border-blue/60 text-blue")}>{s.bolly ? "Bollywood" : s.cat}</span>}
              {s.hard && <DeepCut />}
              <span className="ml-auto"><BuzzPill buzzer={state.buzzer} current={cur} /></span>
            </div>
            {s.emoji && <p className="font-emoji text-4xl">{s.emoji}</p>}
            {s.q && <p className="text-lg leading-snug">{s.q}</p>}
            {s.type === "logo" && (
              <div className="flex items-center gap-3">
                {s.img && <img src={`/api/logo/${s.n}?token=${encodeURIComponent(token)}`} alt={`${s.a} logo`} className="w-24 h-16 object-contain bg-card p-1 shrink-0" />}
                {s.picture && <ConceptPicture id={s.picture} label={`Picture of ${s.a}`} className="w-20 h-20 shrink-0" />}
                <p className="text-sm text-muted">{s.prompt ? <><span className="text-fg">{s.prompt}</span> </> : null}{s.plan}</p>
              </div>
            )}
            {isQ && (
              <div className={"border border-dashed px-3 py-2.5 " + (revealed ? "border-orange" : "border-line")}>
                <p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted">{revealed ? "Answer · showing on screen" : "Answer · only you can see this"}</p>
                <p className={"font-display font-extrabold uppercase text-2xl leading-tight " + (s.bolly ? "text-pink" : "text-orange-ink")}>{s.a}</p>
                {s.alt && <p className="text-xs text-muted">Also accept: {s.alt}</p>}
              </div>
            )}
            <div className="grid grid-cols-[auto_1fr_auto] gap-2">
              <button onClick={() => cmd("prev")} disabled={state.slide === 0} className="h-14 px-4 border border-line flex items-center gap-1 disabled:opacity-30" aria-label="Previous slide">{Icon.left}</button>
              {isQ ? (
                <button onClick={() => cmd("reveal")} className={"h-14 font-display font-extrabold uppercase tracking-[.12em] text-lg " + (revealed ? "border border-line text-muted" : s.bolly ? "bg-pink text-ink" : "bg-orange text-ink")}>{revealed ? "Hide answer" : "Reveal answer"}</button>
              ) : (
                <button onClick={() => cmd("next")} className="h-14 bg-orange text-ink font-display font-extrabold uppercase tracking-[.12em] text-lg">{s.type === "end" ? "Last slide" : "Start"}</button>
              )}
              <button onClick={() => cmd("next")} disabled={state.slide === init.slides.length - 1} className="h-14 px-4 border border-orange text-orange-ink flex items-center gap-1 disabled:opacity-30" aria-label="Next slide">{Icon.right}</button>
            </div>
            <label htmlFor="jump" className="flex flex-col gap-1">
              <span className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">Jump to</span>
              <select id="jump" value={state.slide} onChange={(e) => cmd("goto", { index: Number(e.target.value) })} className="h-10 px-2 bg-bg border border-line">
                {init.hostSlides.map((x, k) => <option key={k} value={k}>{slideLabel(x, init.rounds)}{x.a ? ` · ${x.a}` : ""}</option>)}
              </select>
            </label>
          </Panel>

          <Panel title="Buzzers" right={isQ && (
            <div className="flex gap-1">
              <button onClick={() => cmd("buzzer", { action: state.buzzer.open ? "lock" : "open" })} className={"px-3 py-1.5 border text-sm " + (state.buzzer.open ? "border-line text-muted hover:text-fg" : "border-go text-go")}>{state.buzzer.open ? "Lock" : "Open"}</button>
              <button onClick={() => cmd("buzzer", { action: "reset" })} className="px-3 py-1.5 border border-line text-sm text-muted hover:text-fg">Clear and reopen</button>
            </div>
          )}>
            {!isQ && <p className="text-sm text-muted">Buzzers open on question slides{set.autoOpen ? " automatically" : " when you press Open"}.</p>}
            {isQ && s.practice && <p className="text-xs text-muted">Practice question: buzzers work as normal, but nothing is scored.</p>}
            {isQ && !s.practice && ladder && <p className="text-xs text-muted">Carryover scoring: {ladder.map((v) => "+" + v).join(", ")} by place in the queue; wrong {ptsWrong}.</p>}
            {isQ && q.length === 0 && <p className="text-sm text-muted">{state.buzzer.open ? "Waiting for the first buzz." : "Buzzers are locked."}</p>}
            {q.length > 0 && (
              <ol className="flex flex-col">
                {q.map((e, k) => (
                  <li key={e.teamId} className={"flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 border-b border-line last:border-b-0 " + (k === 0 ? "text-fg" : "text-muted")}>
                    <span className={"w-7 h-7 grid place-items-center font-display font-black text-lg " + (k === 0 ? "bg-orange text-ink" : "border border-line")}>{k + 1}</span>
                    <span className={"flex-1 min-w-0 truncate " + (k === 0 ? "font-display font-extrabold uppercase text-xl" : "font-medium")}>{e.name}</span>
                    <span className="font-mono text-xs tabular-nums">{k === 0 ? "first" : `+${(e.ms / 1000).toFixed(2)}s`}</span>
                    {s.practice ? <span className="text-xs text-muted">Practice, no points</span> : <div className="flex gap-1">
                      <button onClick={() => cmd("score", { teamId: e.teamId, delta: ptsCorrect(k), mark: "correct" })} className="px-3 h-9 border border-go text-go text-sm font-medium hover:bg-go/10">Correct +{ptsCorrect(k)}</button>
                      <button onClick={() => ptsWrong ? cmd("score", { teamId: e.teamId, delta: ptsWrong }) : setToast(`No negative marking. ${e.name} gets 0.`)} className="px-3 h-9 border border-stop/70 text-stop text-sm font-medium hover:bg-stop/10">Wrong {ptsWrong ? ptsWrong : "0"}</button>
                    </div>}
                  </li>
                ))}
              </ol>
            )}
            {state.lastScore && (
              <div className="flex items-center gap-3 text-sm text-muted">
                <span className="flex-1 min-w-0 truncate">Last change: {state.lastScore.name} {state.lastScore.delta > 0 ? "+" : ""}{state.lastScore.delta}</span>
                <button onClick={() => cmd("undo")} className="px-3 py-1.5 border border-line hover:text-fg">Undo</button>
              </div>
            )}
          </Panel>

          <Panel title="On the projector">
            <div className="grid grid-cols-3 gap-1">
              {[["none", "Quiz"], ["board", "Leaderboard"], ["join", "Join code"]].map(([v, l]) => (
                <button key={v} onClick={() => cmd("overlay", { value: v })} className={"py-2.5 border text-sm " + (state.overlay === v ? "border-orange text-orange-ink bg-orange/10" : "border-line text-muted hover:text-fg")}>{l}</button>
              ))}
            </div>
          </Panel>
        </div>

        <div className="flex flex-col gap-4 min-w-0">
          <Panel title={`Teams · ${state.teams.length}`} right={<span className="font-mono text-[11px] text-muted">{state.teams.filter((t) => t.online).length} online</span>}>
            {state.teams.length === 0 ? (
              <p className="text-sm text-muted">No teams yet. Put the join code on the projector so teams can sign in from their phones.</p>
            ) : (
              <ul className="flex flex-col">{state.teams.map((t, k) => <TeamRow key={t.id} t={t} rank={k + 1} cmd={cmd} code={state.codes && state.codes[t.id]} />)}</ul>
            )}
          </Panel>

          <Panel title="Rules">
            <Toggle id="auto-open" label="Open buzzers on each new question" checked={set.autoOpen} onChange={(v) => cmd("settings", { value: { autoOpen: v } })} />
            <div className="flex flex-col gap-2">
              <span className="text-sm">Look on the projector and phones</span>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Theme">
                {[["light", "Light blue"], ["dark", "Navy"]].map(([v, l]) => (
                  <button key={v} onClick={() => cmd("settings", { value: { theme: v } })} aria-pressed={(set.theme || "light") === v}
                    className={"h-11 border text-sm font-medium " + ((set.theme || "light") === v ? "border-orange bg-orange/15 text-fg" : "border-line text-muted hover:text-fg")}>{l}</button>
                ))}
              </div>
            </div>
            <Toggle id="phone-q" label="Show question text on phones" hint="Helps teams at the back. Answers only show after you reveal them." checked={set.phoneQuestions} onChange={(v) => cmd("settings", { value: { phoneQuestions: v } })} />
            <p className="text-xs text-muted">These points apply to Rounds 1 and 2. Round 3 uses carryover scoring.</p>
            <div className="flex gap-4">
              <NumberField id="pts-correct" label="Correct" value={set.correct} min={0} max={100} onCommit={(v) => cmd("settings", { value: { correct: v } })} />
              <NumberField id="pts-wrong" label="Wrong" value={set.wrong} min={-100} max={0} onCommit={(v) => cmd("settings", { value: { wrong: v } })} />
            </div>
          </Panel>

          <Panel title="Reset">
            <div className="flex flex-wrap gap-2">
              <ConfirmButton label="Reset scores" confirm="Set all scores to 0" onConfirm={() => cmd("resetScores")} />
              <ConfirmButton label="Restart quiz" confirm="Restart: scores 0, slide 1" onConfirm={() => cmd("restart")} />
              <ConfirmButton label="Remove all teams" confirm="Remove every team" onConfirm={() => cmd("clearTeams")} />
            </div>
            <button onClick={() => { LS.del(HOST_TOKEN_KEY); setToken(null); }} className="self-start text-sm text-muted hover:text-fg underline underline-offset-4">Lock this remote</button>
          </Panel>
        </div>
      </div>
      <Toast msg={toast} onDone={() => setToast("")} />
    </div>
  );
}

createRoot(document.getElementById("root")).render(<HostApp />);
