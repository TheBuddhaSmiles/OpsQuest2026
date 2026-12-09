import React, { useEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { pad, slideKey, qLabel, LS, HOST_TOKEN_KEY, useStream, useKeepAlive, hostCmd, Gear, Icon, ToolBtn, PinForm, Toast, useBuzzSound, playUrlShort } from "./lib.jsx";
import {
  Conveyor, Ticket, Output, Andon, BuzzPill, LogoFrame, SetupPanel, IntroSlide, EndSlide,
  BoardOverlay, JoinOverlay, GridOverlay, BulkLoader, useLogos, DeepCut, PracticeTag, GoLiveSlide, JoinCard,
} from "./deck.jsx";

function ScreenApp() {
  const [token, setToken] = useState(() => LS.get(HOST_TOKEN_KEY, null));
  const url = "/api/stream?role=screen" + (token ? "&token=" + encodeURIComponent(token) : "");
  const { init, state, status } = useStream(url);
  useKeepAlive();
  const presenter = !!(init && init.host);
  const [setup, setSetup] = useState(false);
  const [grid, setGrid] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [toast, setToast] = useState("");

  // A stored token stops working when the server restarts.
  useEffect(() => { if (init && token && !init.host) { LS.del(HOST_TOKEN_KEY); setToken(null); } }, [init]);

  const logoMeta = useMemo(() => (init && init.hostSlides ? init.hostSlides.filter((s) => s.type === "logo" && !s.practice).map((s) => ({ n: s.n, keys: s.keys, img: s.img, crop: s.crop })) : []), [init]);
  const logos = useLogos(logoMeta, presenter ? token : null);

  const beep = useBuzzSound();
  const firstBuzz = state && state.buzzer.queue[0] ? state.buzzer.key + ":" + state.buzzer.queue[0].teamId : null;
  const lastBuzz = useRef(null);
  useEffect(() => { if (firstBuzz && firstBuzz !== lastBuzz.current) beep(); lastBuzz.current = firstBuzz; }, [firstBuzz]);

  const cmd = (c, a) => hostCmd(token, c, a).catch((e) => {
    if (e.status === 401) { LS.del(HOST_TOKEN_KEY); setToken(null); setToast("Presenter controls locked. Press P and enter the PIN again."); }
    else setToast(e.message);
  });

  const slides = init ? init.slides : [];
  const i = state ? state.slide : 0;
  const cur = state ? state.current : null;
  const isQ = cur && (cur.type === "q" || cur.type === "logo");
  const curKey = isQ ? slideKey(cur) : null;
  const revealed = !!(curKey && state.revealed.includes(curKey));
  const round = init && cur && cur.round ? init.rounds.find((r) => r.id === cur.round) : null;
  const hostSlide = presenter && init.hostSlides ? init.hostSlides[i] : null;

  const fullscreen = () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); }
    } catch (e) {}
  };

  const handler = useRef(null);
  handler.current = (e) => {
    const t = e.target; const tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") { if (e.key === "Escape") t.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === "f" || k === "F") return fullscreen();
    if (!presenter) { if (k === "p" || k === "P") setPinOpen(true); return; }
    if (k === "ArrowRight" || k === "PageDown") { e.preventDefault(); cmd("next"); }
    else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); cmd("prev"); }
    else if (k === " " || k === "Enter") { if (tag === "BUTTON" || tag === "LABEL") return; e.preventDefault(); if (isQ && !revealed) cmd("reveal", { value: true }); else cmd("next"); }
    else if (k === "r" || k === "R") cmd("reveal");
    else if (k === "b" || k === "B") cmd("buzzer", { action: state.buzzer.open ? "lock" : "open" });
    else if (k === "x" || k === "X") cmd("buzzer", { action: "reset" });
    else if (k === "l" || k === "L") cmd("overlay", { value: state.overlay === "board" ? "none" : "board" });
    else if (k === "j" || k === "J") cmd("overlay", { value: state.overlay === "join" ? "none" : "join" });
    else if (k === "g" || k === "G") setGrid((g) => !g);
    else if (k === "t" || k === "T") cmd("settings", { value: { theme: state.theme === "dark" ? "light" : "dark" } });
    else if (k === "s" || k === "S") setSetup((s) => !s);
    else if (k === "Escape") { setGrid(false); setSetup(false); if (state.overlay !== "none") cmd("overlay", { value: "none" }); }
  };
  useEffect(() => { const h = (e) => handler.current && handler.current(e); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);

  if (!init || !state) {
    return (
      <div className="blueprint min-h-screen grid place-items-center gutter">
        <p className="flex items-center gap-3 font-mono text-sm uppercase tracking-[.2em] text-muted"><Gear size={22} className="spin text-orange-ink" />{status === "reconnecting" ? "Reconnecting to the quiz server" : "Starting the line"}</p>
      </div>
    );
  }

  const slot = cur.type === "logo" ? (cur.practice ? { n: cur.n, zoom: 1, fx: 50, fy: 50, blur: 0, rot: 0, gray: false, url: null } : logos.resolve(cur.n)) : null;
  const picture = hostSlide && hostSlide.type === "logo" ? hostSlide.picture : null;
  const showSetup = presenter && setup && cur.type === "logo" && !picture && !cur.practice;
  const hasVisual = (n) => { const hs = init.hostSlides && init.hostSlides.find((x) => x.type === "logo" && !x.practice && x.n === n); return !!((hs && hs.picture) || logos.resolve(n).url); };
  const inLogoRound = round && round.kind === "logo";
  const online = state.teams.filter((t) => t.online).length;

  return (
    <div className="blueprint h-screen flex flex-col gutter overflow-hidden">
      <header className="flex items-center gap-3 pt-3 pb-2">
        <Gear size={22} className="text-orange-ink shrink-0 spin" />
        <div className="flex items-baseline gap-3 min-w-0 flex-1">
          <span className="font-mono text-[11px] tracking-[.2em] uppercase text-orange-ink shrink-0">{round ? round.station : init.title}</span>
          <span className="font-display font-extrabold text-2xl uppercase tracking-wide truncate">{round ? `Round ${round.id} · ${round.name}` : "Results"}</span>
        </div>
        <BuzzPill buzzer={state.buzzer} current={cur} />
        <span className="hidden md:inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[.14em] text-muted" title="Teams connected">{Icon.users}{online}</span>
        <div className="font-mono tabular-nums text-sm text-muted mx-1 hidden sm:block">
          {isQ ? (cur.practice ? <><span className="text-fg text-lg">P{cur.n}</span> / {round.practice} practice</> : <><span className="text-fg text-lg">Q{pad(cur.n)}</span> / {round.count}</>) : null}
        </div>
        {presenter ? (
          <>
            <ToolBtn label="Jump to question (G)" active={grid} onClick={() => setGrid(true)}>{Icon.grid}</ToolBtn>
            <ToolBtn label="Leaderboard (L)" active={state.overlay === "board"} onClick={() => cmd("overlay", { value: state.overlay === "board" ? "none" : "board" })}>{Icon.board}</ToolBtn>
            <ToolBtn label="Join code (J)" active={state.overlay === "join"} onClick={() => cmd("overlay", { value: state.overlay === "join" ? "none" : "join" })}>{Icon.qr}</ToolBtn>
            {inLogoRound && <ToolBtn label="Logo setup (S)" active={setup} onClick={() => setSetup((s) => !s)}>{Icon.tune}</ToolBtn>}
          </>
        ) : (
          <ToolBtn label="Presenter controls (P)" onClick={() => setPinOpen(true)}>{Icon.key}</ToolBtn>
        )}
        <ToolBtn label="Full screen (F)" onClick={fullscreen}>{Icon.full}</ToolBtn>
      </header>
      <Conveyor slides={slides} rounds={init.rounds} current={i} revealed={state.revealed} onJump={presenter ? (idx) => cmd("goto", { index: idx }) : null} />

      {showSetup && <div className="mt-2 px-3 py-1.5 bg-orange/15 border border-orange/40 text-orange-ink text-xs font-mono uppercase tracking-[.14em] text-center">Setup mode · keep this screen off the projector</div>}
      {status !== "live" && <div className="mt-2 px-3 py-1.5 border border-stop/50 text-stop text-xs font-mono uppercase tracking-[.14em] text-center">Connection lost · reconnecting</div>}

      <main className="flex-1 min-h-0 overflow-auto flex">
        <div className="m-auto w-full flex justify-center py-6 px-2">
          {cur.type === "intro" && (
            <IntroSlide key={i} round={cur.round} rounds={init.rounds} org={init.org}>
              {(cur.round === 1 || (presenter && setup && inLogoRound)) && (
                <div className="flex flex-col md:flex-row gap-4 md:items-center">
                  {cur.round === 1 && <div className="md:max-w-md"><JoinCard compact /></div>}
                  {presenter && setup && inLogoRound && <div className="bg-panel border border-line p-4 max-w-sm"><BulkLoader logos={logos} total={logoMeta.length} /></div>}
                </div>
              )}
            </IntroSlide>
          )}
          {cur.type === "end" && <EndSlide rounds={init.rounds} teams={state.teams} />}
          {cur.type === "golive" && <GoLiveSlide key={i} round={cur.round} rounds={init.rounds} />}
          {cur.type === "q" && <Ticket slide={cur} round={round} revealed={revealed} queue={state.buzzer.queue} />}
          {cur.type === "logo" && (
            <div key={i} className={"rise w-full flex gap-8 " + (showSetup ? "flex-col lg:flex-row items-center lg:items-start justify-center" : "flex-col items-center")}>
              <div className="flex flex-col items-center gap-[clamp(.75rem,2.5vh,1.5rem)] min-w-0 w-full max-w-xl">
                <p className="flex flex-wrap items-center justify-center gap-3 font-mono text-xs tracking-[.25em] uppercase text-muted">WO-R{cur.round}·{cur.practice ? `P${cur.n}` : pad(cur.n)} · {cur.prompt || "Whose logo?"}{cur.practice && <PracticeTag />}{cur.hard && <DeepCut />}</p>
                <LogoFrame n={cur.n} answer={cur.a} slot={slot} revealed={revealed} setup={showSetup} picture={picture}
                  onUpdate={(p) => logos.update(cur.n, p)} onFile={(f) => logos.setImage(cur.n, f)} />
                <div className="w-full bg-panel/85 border border-line">
                  <Andon queue={state.buzzer.queue} compact />
                  <Output revealed={revealed} answer={cur.a} />
                </div>
              </div>
              {showSetup && hostSlide && <SetupPanel n={cur.n} answer={hostSlide.a} plan={hostSlide.plan} slot={slot} logos={logos} total={logoMeta.length} />}
            </div>
          )}
        </div>
      </main>

      <footer className="flex items-center gap-3 py-3 border-t border-line" style={{ paddingBottom: "max(.75rem, env(safe-area-inset-bottom, 0px))" }}>
        {presenter ? (
          <>
            <button onClick={() => cmd("prev")} disabled={i === 0} aria-label="Previous"
              className="h-12 px-3 sm:px-5 flex items-center gap-2 border border-line text-fg hover:border-muted disabled:opacity-30">
              {Icon.left}<span className="hidden sm:inline text-sm font-medium">Previous</span>
            </button>
            <div className="flex-1 flex items-center justify-center gap-2 min-w-0">
              {isQ ? (
                <>
                  <button onClick={() => cmd("reveal")} className={"h-12 px-6 sm:px-10 font-display font-extrabold uppercase tracking-[.12em] text-lg transition-colors " + (revealed ? "border border-line text-muted hover:text-fg" : cur.bolly ? "bg-pink text-ink hover:brightness-110" : "bg-orange text-ink hover:brightness-110")}>{revealed ? "Hide answer" : "Reveal answer"}</button>
                  <button onClick={() => cmd("buzzer", { action: state.buzzer.open ? "lock" : "open" })} className="hidden md:block h-12 px-4 border border-line text-sm text-muted hover:text-fg">{state.buzzer.open ? "Lock buzzers" : "Open buzzers"}</button>
                </>
              ) : (
                <span className="hidden md:block font-mono text-[11px] text-muted">← → move · Space reveals · B buzzers · X clear buzzes · L leaderboard · J join code · T theme · G jump · F full screen{inLogoRound ? " · S logo setup" : ""}</span>
              )}
            </div>
            <button onClick={() => cmd("next")} disabled={i === slides.length - 1} aria-label="Next"
              className="h-12 px-3 sm:px-5 flex items-center gap-2 border border-orange text-orange-ink hover:bg-orange/10 disabled:opacity-30">
              <span className="hidden sm:inline text-sm font-medium">Next</span>{Icon.right}
            </button>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center gap-3 font-mono text-xs uppercase tracking-[.16em] text-muted min-h-12">
            <span className="hazard-thin w-8 h-3" aria-hidden="true" />Buzz in at <span className="text-orange-ink normal-case tracking-normal text-base font-semibold">{playUrlShort()}</span><span className="hazard-thin w-8 h-3" aria-hidden="true" />
          </div>
        )}
      </footer>

      {state.overlay === "board" && <BoardOverlay teams={state.teams} />}
      {state.overlay === "join" && <JoinOverlay teams={state.teams} />}
      {presenter && grid && (
        <GridOverlay slides={slides} rounds={init.rounds} current={i} revealed={state.revealed} hasLogo={hasVisual}
          onJump={(idx) => { cmd("goto", { index: idx }); setGrid(false); }} onClose={() => setGrid(false)} />
      )}
      {pinOpen && !presenter && (
        <div className="fixed inset-0 z-50 bg-bg/90 backdrop-blur-sm grid place-items-center gutter" onClick={() => setPinOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm flex flex-col gap-3">
            <PinForm title="Presenter controls" note="Unlock keyboard and clicker control, logo setup and overlays on this screen." onToken={(t) => { setToken(t); setPinOpen(false); }} />
            <button onClick={() => setPinOpen(false)} className="self-center text-sm text-muted hover:text-fg">Cancel</button>
          </div>
        </div>
      )}
      <Toast msg={toast} onDone={() => setToast("")} />
    </div>
  );
}

createRoot(document.getElementById("root")).render(<ScreenApp />);
