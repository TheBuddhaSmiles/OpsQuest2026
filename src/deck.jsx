import React, { useEffect, useRef, useState, useCallback } from "react";
import { pad, clamp, Gear, Icon, Marks, QR, graphemes, playUrl, playUrlShort, slideKey, qLabel } from "./lib.jsx";
import { ConceptPicture } from "./pictures.jsx";

export function DeepCut() {
  return <span className="font-mono text-[11px] uppercase tracking-[.16em] px-2 py-0.5 bg-orange text-ink">Deep cut</span>;
}

export const slideIndex = (slides, round, n, practice = false) =>
  slides.findIndex((s) => s.round === round && (n == null ? s.type === "intro" : s.n === n && !!s.practice === practice));
export const roundSlides = (slides, round) => slides.filter((s) => s.round === round && s.n && !s.practice);
export const practiceSlides = (slides, round) => slides.filter((s) => s.round === round && s.n && s.practice);
const keyOf = slideKey;

export function PracticeTag() {
  return <span className="font-mono text-[11px] uppercase tracking-[.16em] px-2 py-0.5 border border-fg/70 text-fg">Practice · no points</span>;
}

export function ScoreChips({ chips, size = "lg" }) {
  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((c) => {
        const neg = c.v.startsWith("−") || c.v.startsWith("-");
        const zero = c.v === "0";
        return (
          <div key={c.l} className={"flex flex-col items-start border px-3 py-2 min-w-[4.5rem] " + (neg ? "border-stop/60" : zero ? "border-line" : "border-orange/70 bg-orange/10")}>
            <span className={"font-display font-black leading-none " + (size === "lg" ? "text-[clamp(1.8rem,2.6vw,2.6rem)] " : "text-2xl ") + (neg ? "text-stop" : zero ? "text-muted" : "text-orange-ink")}>{c.v}</span>
            <span className="font-mono text-[10px] uppercase tracking-[.16em] text-muted mt-1">{c.l}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Conveyor progress rail ---------- */
export function Conveyor({ slides, rounds, current, revealed, onJump }) {
  const rev = new Set(revealed);
  const cur = slides[current] || {};
  return (
    <div className="flex flex-col gap-[3px] pt-1 pb-1">
      <div className="flex gap-3 sm:gap-4">
        {rounds.map((r) => {
          const items = roundSlides(slides, r.id);
          const prac = practiceSlides(slides, r.id);
          const active = cur.round === r.id;
          const Label = onJump ? "button" : "span";
          return (
            <div key={r.id} className="min-w-0 flex flex-col gap-1" style={{ flex: items.length + prac.length + 1 }}>
              <Label {...(onJump ? { onClick: () => onJump(slideIndex(slides, r.id)) } : {})}
                className={"self-start flex items-baseline gap-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-[.16em] " + (onJump ? "hover:text-fg " : "") + (active ? "text-orange-ink" : "text-muted")}>
                <span>R{r.id}</span><span className="hidden sm:inline truncate">{r.name}</span>
              </Label>
              <div className="flex gap-[2px]">
                {prac.map((it) => {
                  const isCur = active && cur.practice && cur.n === it.n;
                  const done = rev.has(keyOf(it));
                  const cls = "block w-full transition-all border " + (isCur ? "h-4 border-fg bg-fg" : "h-2.5 " + (done ? "border-muted bg-muted/40" : "border-muted/70"));
                  return onJump ? (
                    <button key={"p" + it.n} onClick={() => onJump(slideIndex(slides, r.id, it.n, true))} aria-label={`Round ${r.id}, practice ${it.n}`} className="flex-1 min-w-0 h-4 flex items-end hover:opacity-80"><span className={cls} /></button>
                  ) : (
                    <span key={"p" + it.n} className="flex-1 min-w-0 h-4 flex items-end"><span className={cls} /></span>
                  );
                })}
                {prac.length > 0 && <span className="flex-1 min-w-0" aria-hidden="true" />}
                {items.map((it) => {
                  const isCur = active && !cur.practice && cur.n === it.n && (cur.type === "q" || cur.type === "logo");
                  const done = rev.has(keyOf(it));
                  const base = it.bolly
                    ? isCur ? "bg-pink" : done ? "bg-pink-dim" : "bg-pink/25"
                    : isCur ? "bg-orange" : done ? "bg-orange-dim" : active ? "bg-line" : "bg-line/60";
                  const bar = <span className={"block w-full transition-all " + base + (isCur ? " h-4" : " h-2.5")} />;
                  return onJump ? (
                    <button key={it.n} onClick={() => onJump(slideIndex(slides, r.id, it.n))} aria-label={`Round ${r.id}, question ${it.n}${it.bolly ? ", Bollywood" : ""}`}
                      className="flex-1 min-w-0 h-4 flex items-end hover:opacity-80">{bar}</button>
                  ) : (
                    <span key={it.n} className="flex-1 min-w-0 h-4 flex items-end">{bar}</span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="belt" aria-hidden="true" />
    </div>
  );
}

/* ---------- Station flow ---------- */
export function StationFlow({ rounds, current }) {
  return (
    <div className="flex flex-col sm:flex-row items-stretch gap-2 w-full">
      {rounds.map((R, k) => {
        const state = R.id === current ? "cur" : R.id < current ? "done" : "next";
        return (
          <React.Fragment key={R.id}>
            {k > 0 && <div className={"self-center rotate-90 sm:rotate-0 " + (R.id <= current ? "text-orange-ink" : "text-line")}>{Icon.arrow}</div>}
            <div className={"flex-1 min-w-0 px-4 py-3 border flex items-center gap-3 " + (state === "cur" ? "border-orange bg-orange text-ink" : state === "done" ? "border-orange-dim text-muted" : "border-line text-muted")}>
              <span className="font-mono text-xs">{R.station}</span>
              <span className="font-display font-extrabold uppercase text-xl tracking-wide truncate">{R.name}</span>
              <span className="ml-auto font-mono text-xs tabular-nums">{R.count} Q</span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

/* ---------- Buzz status ---------- */
export function BuzzPill({ buzzer, current }) {
  const isQ = current && (current.type === "q" || current.type === "logo");
  if (!isQ) return null;
  return buzzer.open ? (
    <span className="inline-flex items-center gap-2 px-2.5 py-1 border border-go text-go font-mono text-[11px] uppercase tracking-[.16em]">
      <span className="w-2 h-2 rounded-full bg-go blink" />Buzzers open
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 px-2.5 py-1 border border-line text-muted font-mono text-[11px] uppercase tracking-[.16em]">
      <span className="w-2 h-2 bg-muted" />Locked
    </span>
  );
}

/* Andon board: who buzzed, in order */
export function Andon({ queue, compact }) {
  if (!queue || !queue.length) return null;
  const [first, ...rest] = queue;
  return (
    <div className={"rise border-t border-line flex flex-wrap items-center gap-x-5 gap-y-2 " + (compact ? "px-4 py-3" : "px-5 sm:px-8 py-3")}>
      <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[.2em] text-orange-ink"><span className="w-2.5 h-2.5 rounded-full bg-orange andon" />Andon · first buzz</span>
      <span className="font-display font-black uppercase text-[clamp(1.6rem,3.2vw,2.75rem)] leading-none tracking-wide">{first.name}</span>
      {rest.length > 0 && (
        <ol className="flex flex-wrap gap-2 ml-auto">
          {rest.slice(0, 5).map((e, k) => (
            <li key={e.teamId} className="flex items-baseline gap-2 px-2 py-1 border border-line font-mono text-xs">
              <span className="text-muted">{k + 2}</span><span className="text-fg font-body font-medium">{e.name}</span><span className="text-muted tabular-nums">+{(e.ms / 1000).toFixed(2)}s</span>
            </li>
          ))}
          {rest.length > 5 && <li className="px-2 py-1 font-mono text-xs text-muted">+{rest.length - 5} more</li>}
        </ol>
      )}
    </div>
  );
}

/* ---------- Work-order ticket ---------- */
export function Output({ revealed, answer, alt, tone = "orange" }) {
  const txt = tone === "pink" ? "text-pink" : "text-orange-ink";
  return (
    <div className="border-t border-dashed border-line px-5 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 min-h-[clamp(5rem,12vh,7rem)]" aria-live="polite">
      <span className="font-mono text-[11px] uppercase tracking-[.2em] text-muted shrink-0">Output</span>
      <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start">
        {revealed && answer ? (
          <>
            <p className={"rise font-display font-black uppercase leading-[.95] text-balance tracking-wide text-center sm:text-left text-[clamp(1.9rem,4.4vw,4rem)] " + txt}>{answer}</p>
            {alt && <p className="rise text-sm text-muted mt-1">Also accept: {alt}</p>}
          </>
        ) : (
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.22em] text-muted">
            <span className={"blink inline-block w-2 h-2 " + (tone === "pink" ? "bg-pink" : "bg-orange")} />Awaiting buzz
          </p>
        )}
      </div>
    </div>
  );
}

export function Ticket({ slide, round, revealed, queue }) {
  const film = !!slide.bolly;
  return (
    <div key={keyOf(slide)} className="rise relative w-full max-w-5xl bg-panel/85 border border-line">
      <Marks tone={film ? "pink" : "orange"} />
      <div className={film ? "film h-4" : "hazard h-2.5"} aria-hidden="true" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 sm:px-8 py-3 border-b border-line">
        <span className="font-mono text-xs text-muted tabular-nums">WO-R{slide.round}·{slide.practice ? `P${slide.n}` : pad(slide.n)}</span>
        {slide.practice && <PracticeTag />}
        {!slide.practice && <span className={"font-mono text-[11px] uppercase tracking-[.16em] px-2 py-0.5 border " + (film ? "border-pink text-pink" : "border-blue/60 text-blue")}>{film ? "Interval · Bollywood" : slide.cat}</span>}
        {slide.hard && <DeepCut />}
        <span className="ml-auto font-mono text-[11px] uppercase tracking-[.16em] text-muted">{round.station} · {round.name}</span>
      </div>
      <div className="px-5 sm:px-8 py-[clamp(1.25rem,3.5vh,2.5rem)] flex flex-col items-center gap-[clamp(1rem,3vh,2rem)]">
        {slide.emoji && (
          <div className="flex flex-wrap justify-center gap-x-[.2em] font-emoji leading-none emoji-size" role="img" aria-label={`Emoji clue ${slide.emoji}`}>
            {graphemes(slide.emoji).map((g, k) => <span key={k} className="pop" style={{ animationDelay: `${80 + k * 130}ms` }}>{g}</span>)}
          </div>
        )}
        <p className={"leading-[1.22] text-center text-balance max-w-[34ch] " + (slide.emoji ? "q-size-sm text-muted font-medium" : "q-size font-semibold")}>{slide.q}</p>
      </div>
      <Andon queue={queue} />
      <Output revealed={revealed} answer={slide.a} alt={slide.alt} tone={film ? "pink" : "orange"} />
    </div>
  );
}

/* ---------- Logo images (kept in this browser only) ---------- */
export const logoDefaults = () => ({ zoom: 3, fx: 50, fy: 50, blur: 0, rot: 0, gray: false });

let dbPromise = null;
function openDB() {
  if (!dbPromise) dbPromise = new Promise((res, rej) => {
    try {
      const r = indexedDB.open("opex-quiz-logos", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("slots", { keyPath: "n" });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
  return dbPromise;
}
async function dbAll() { const db = await openDB(); return new Promise((res, rej) => { const q = db.transaction("slots").objectStore("slots").getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); }); }
async function dbPut(rec) { const db = await openDB(); return new Promise((res, rej) => { const tx = db.transaction("slots", "readwrite"); tx.objectStore("slots").put(rec); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
async function dbDel(n) { const db = await openDB(); return new Promise((res, rej) => { const tx = db.transaction("slots", "readwrite"); tx.objectStore("slots").delete(n); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }

export function useLogos(logoMeta, token) {
  const [slots, setSlots] = useState({});
  const metaRef = useRef(logoMeta);
  metaRef.current = logoMeta;
  const base = useCallback((n) => {
    const m = (metaRef.current || []).find((x) => x.n === n);
    return { ...logoDefaults(), ...((m && m.crop) || {}) };
  }, []);
  const [persist, setPersist] = useState(true);
  const timers = useRef({});
  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  useEffect(() => {
    dbAll().then((rows) => {
      const o = {};
      rows.forEach((r) => { o[r.n] = { ...r, url: r.blob ? URL.createObjectURL(r.blob) : null }; });
      setSlots(o);
    }).catch(() => setPersist(false));
  }, []);

  const schedule = (n, rec) => {
    clearTimeout(timers.current[n]);
    timers.current[n] = setTimeout(() => { const { url, ...r } = rec; dbPut({ ...r, n }).catch(() => setPersist(false)); }, 250);
  };
  const update = useCallback((n, patch) => {
    setSlots((s) => { const cur = s[n] || { n, ...base(n) }; const next = { ...cur, ...patch }; schedule(n, next); return { ...s, [n]: next }; });
  }, []);
  const setImage = useCallback((n, file) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setSlots((s) => { const cur = s[n] || { n, ...base(n) }; if (cur.url) URL.revokeObjectURL(cur.url); const next = { ...cur, blob: file, url }; schedule(n, next); return { ...s, [n]: next }; });
  }, []);
  const clear = useCallback((n) => {
    setSlots((s) => { const cur = s[n]; if (cur && cur.url) URL.revokeObjectURL(cur.url); const c = { ...s }; delete c[n]; clearTimeout(timers.current[n]); dbDel(n).catch(() => {}); return c; });
  }, []);
  const bulk = useCallback((fileList) => {
    const meta = logoMeta || [];
    const total = meta.length;
    const files = [...fileList].filter((f) => f.type.startsWith("image/")).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const taken = new Set(); const rest = [];
    const place = (q, f) => { taken.add(q); setImage(q, f); };
    files.forEach((f) => {
      const base = f.name.replace(/\.[^.]+$/, "").toLowerCase();
      const tokens = base.split(/[^a-z0-9]+/).filter(Boolean); const joined = tokens.join("");
      const hit = meta.findIndex((m) => !taken.has(m.n) && (m.keys || []).some((key) => tokens.includes(key) || (key.length >= 5 && joined.includes(key))));
      if (hit >= 0) { place(meta[hit].n, f); return; }
      const num = (base.match(/\d+/) || [])[0];
      if (num && +num >= 1 && +num <= total && !taken.has(+num)) { place(+num, f); return; }
      rest.push(f);
    });
    for (let q = 1; q <= total && rest.length; q++) { if (!taken.has(q) && !(slotsRef.current[q] && slotsRef.current[q].url)) place(q, rest.shift()); }
  }, [setImage, logoMeta]);

  // What a slot shows: this browser's own image and framing if any, else the built-in image and preset crop.
  const resolve = (n) => {
    const m = (logoMeta || []).find((x) => x.n === n);
    const local = slots[n];
    const builtIn = m && m.img && token ? `/api/logo/${n}?token=${encodeURIComponent(token)}` : null;
    return { n, ...base(n), ...(local || {}), url: (local && local.url) || builtIn, own: !!(local && local.url), builtIn: !!builtIn, edited: !!local };
  };

  return { slots, update, setImage, clear, bulk, persist, resolve, base };
}

export function LogoFrame({ n, slot, revealed, setup, onUpdate, onFile, answer, picture }) {
  const box = useRef(null); const drag = useRef(null);
  const [over, setOver] = useState(false);
  const z = revealed ? 1 : slot.zoom, fx = revealed ? 50 : slot.fx, fy = revealed ? 50 : slot.fy, blur = revealed ? 0 : slot.blur, rot = revealed ? 0 : slot.rot;
  const live = !setup;
  const onDown = (e) => { if (!setup || !slot.url) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, fx: slot.fx, fy: slot.fy }; };
  const onMove = (e) => {
    const d = drag.current; if (!d) return; const size = box.current.clientWidth; const a = -slot.rot * Math.PI / 180;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; const rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
    onUpdate({ fx: clamp(d.fx - rx / (size * slot.zoom) * 100, 0, 100), fy: clamp(d.fy - ry / (size * slot.zoom) * 100, 0, 100) });
  };
  const onUp = () => { drag.current = null; };
  const onWheel = (e) => { if (!setup || !slot.url) return; onUpdate({ zoom: clamp(+(slot.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)).toFixed(2), 1, 12) }); };
  return (
    <div className="relative">
      <Marks />
      <div ref={box}
        className={"frame relative overflow-hidden bg-card shadow-[0_30px_80px_-30px_rgba(0,0,0,.8)] " + (setup ? "frame-setup outline-dashed outline-2 outline-offset-4 outline-orange/60 cursor-grab active:cursor-grabbing" : "") + (over ? " ring-4 ring-orange" : "")}
        style={{ touchAction: setup ? "none" : "auto" }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}
        onDragOver={(e) => { if (!setup) return; e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { if (!setup) return; e.preventDefault(); setOver(false); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) onFile(f); }}>
        {picture ? (
          <ConceptPicture id={picture} label={revealed && answer ? `Picture of ${answer}` : `Concept picture, question ${n}`} className="absolute inset-0 w-full h-full" />
        ) : slot.url ? (
          <div className={"absolute inset-0 " + (live ? "anim" : "")} style={{ transform: `rotate(${rot}deg) scale(${z})` }}>
            <div className={"absolute inset-0 " + (live ? "anim" : "")} style={{ transform: `translate(${50 - fx}%, ${50 - fy}%)` }}>
              <img src={slot.url} draggable={false} alt={revealed && answer ? `${answer} logo` : `Mystery logo, question ${n}`}
                className={"absolute inset-0 w-full h-full object-contain p-[7%] select-none " + (live ? "anim" : "")}
                style={{ filter: `blur(${blur}px)${slot.gray && !revealed ? " grayscale(1)" : ""}` }} />
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-card-fg">
            {setup ? (
              <div className="flex flex-col items-center gap-3">
                <p className="font-display font-extrabold text-2xl uppercase">Drop the image here</p>
                <p className="text-sm opacity-70">or use Choose image in the panel</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <p className="font-mono text-xs uppercase tracking-[.2em] opacity-60">No image loaded</p>
                <p className="text-sm opacity-70">Logos and pictures show on an unlocked screen. Press P and enter the host PIN.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function FileButton({ id, label, multiple, onFiles, primary }) {
  return (
    <label htmlFor={id} className={"inline-flex items-center justify-center px-3 py-2 border text-sm font-medium transition-colors " + (primary ? "border-orange text-ink bg-orange hover:brightness-110" : "border-line text-fg hover:border-muted")}>
      {label}
      <input id={id} type="file" accept="image/*" multiple={multiple} className="sr-only"
        onChange={(e) => { if (e.target.files && e.target.files.length) onFiles(e.target.files); e.target.value = ""; }} />
    </label>
  );
}

function Range({ id, label, min, max, step, value, fmt, onChange }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs"><label htmlFor={id} className="uppercase tracking-[.14em] text-muted font-mono">{label}</label><span className="font-mono tabular-nums">{fmt(value)}</span></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="w-full accent-orange" />
    </div>
  );
}

export function BulkLoader({ logos, total }) {
  let loaded = 0;
  for (let n = 1; n <= total; n++) if (logos.resolve(n).url) loaded++;
  return (
    <div className="flex flex-col gap-2">
      <p className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">All logo images</p>
      <FileButton id="bulk-load" label="Replace logos from files" multiple onFiles={logos.bulk} />
      <p className="text-xs text-muted leading-relaxed">The built-in logos are already in place. Load files here only to replace them: name them after the company (amazon.png) or by question number (1.png to {total}.png). Replacements stay in this browser and are never uploaded.</p>
      <p className="text-xs"><span className="font-mono tabular-nums text-orange-ink">{loaded}</span> of {total} loaded</p>
      {!logos.persist && <p className="text-xs text-muted">This browser is not keeping images, so they last until the tab closes.</p>}
    </div>
  );
}

export function SetupPanel({ n, answer, plan, slot, logos, total }) {
  return (
    <aside className="w-full lg:w-80 shrink-0 bg-panel border border-line p-4 flex flex-col gap-4 text-sm">
      <div className="flex flex-col gap-1">
        <p className="font-mono text-[11px] uppercase tracking-[.16em] text-orange-ink">Logo setup · Q{pad(n)}</p>
        <p className="font-display font-extrabold text-2xl uppercase leading-tight">{answer}</p>
        <p className="text-sm"><span className="text-muted">Crop plan: </span>{plan}</p>
        <p className="text-xs text-muted">Only the host should see this panel. Press S to close it.</p>
      </div>
      <FileButton id={`file-${n}`} label={slot.url ? "Replace image" : "Choose image"} primary={!slot.url} onFiles={(f) => logos.setImage(n, f[0])} />
      {slot.builtIn && !slot.own && <p className="text-xs text-muted">Showing the built-in logo.</p>}
      {slot.url && (
        <>
          <Range id={`zoom-${n}`} label="Zoom" min={1} max={12} step={0.1} value={slot.zoom} fmt={(v) => v.toFixed(1) + "×"} onChange={(v) => logos.update(n, { zoom: v })} />
          <Range id={`blur-${n}`} label="Blur" min={0} max={30} step={1} value={slot.blur} fmt={(v) => v + " px"} onChange={(v) => logos.update(n, { blur: v })} />
          <div className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[.14em] text-muted font-mono">Rotate</span>
            <div className="grid grid-cols-4 gap-1">
              {[0, 90, 180, 270].map((r) => (
                <button key={r} onClick={() => logos.update(n, { rot: r })} className={"py-1.5 border font-mono text-xs " + (slot.rot === r ? "border-orange text-orange-ink" : "border-line text-muted hover:text-fg")}>{r}°</button>
              ))}
            </div>
          </div>
          <label htmlFor={`gray-${n}`} className="flex items-center gap-2 text-sm"><input id={`gray-${n}`} type="checkbox" className="accent-orange" checked={!!slot.gray} onChange={(e) => logos.update(n, { gray: e.target.checked })} />Grayscale (drops the colour hint)</label>
          <p className="text-xs text-muted leading-relaxed">Drag the image to choose which part shows. Scroll to zoom. Reveal previews the full logo.</p>
          <div className="flex gap-2">
            <button onClick={() => logos.update(n, logos.base(n))} className="flex-1 py-2 border border-line hover:border-muted">{slot.builtIn ? "Preset crop" : "Reset framing"}</button>
            {slot.edited && <button onClick={() => logos.clear(n)} className="flex-1 py-2 border border-line text-muted hover:text-fg hover:border-muted">{slot.builtIn ? "Undo my changes" : "Remove image"}</button>}
          </div>
        </>
      )}
      <hr className="border-line" />
      <BulkLoader logos={logos} total={total} />
    </aside>
  );
}

/* ---------- Join card ---------- */
export function JoinCard({ compact }) {
  return (
    <div className={"bg-panel/85 border border-line flex items-center gap-4 " + (compact ? "p-3" : "p-4")}>
      <QR text={playUrl()} className={compact ? "w-20 h-20 shrink-0" : "w-28 h-28 shrink-0"} />
      <div className="min-w-0 flex flex-col gap-1">
        <p className="font-mono text-[11px] uppercase tracking-[.18em] text-orange-ink">Grab your buzzer</p>
        <p className="font-display font-extrabold uppercase text-2xl leading-none break-all">{playUrlShort()}</p>
        <p className="text-sm text-muted">Scan or type the link on one phone per team.</p>
      </div>
    </div>
  );
}

/* ---------- Slides ---------- */
export function IntroSlide({ round, rounds, org, children }) {
  const R = rounds.find((r) => r.id === round);
  return (
    <div className="rise relative w-full max-w-6xl flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row gap-8 lg:items-stretch">
        <div className="flex-1 min-w-0 flex flex-col gap-4 justify-center">
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.28em] text-orange-ink"><Gear size={16} className="spin" />{org} · {R.station}</p>
          <h1 className={"font-display font-black uppercase leading-[.85] text-balance " + (R.name.length > 7 ? "text-[clamp(3rem,6.5vw,7rem)]" : "text-[clamp(3.5rem,9vw,8rem)]")}>
            <span className="text-muted">Round {round}</span><br />{R.name}
          </h1>
          <p className="max-w-[44ch] text-lg text-muted leading-relaxed">{R.blurb}</p>
          <p className="font-mono text-xs uppercase tracking-[.18em] text-muted">
            <span className="text-fg tabular-nums">{R.count}</span> questions{R.bolly > 0 && <> · <span className="text-pink tabular-nums">{R.bolly}</span> Bollywood breathers</>}{R.practice > 0 && <> · <span className="text-fg tabular-nums">{R.practice}</span> practice first</>}
          </p>
        </div>
        <section className="lg:w-[34rem] shrink-0 bg-panel/90 border border-line flex flex-col" aria-label="How this round works">
          <div className="hazard h-2" aria-hidden="true" />
          <div className="p-5 flex flex-col gap-4">
            <h2 className="font-mono text-[11px] uppercase tracking-[.2em] text-orange-ink">How this round works</h2>
            <ol className="flex flex-col gap-2.5">
              {R.rulesList.map((t, k) => (
                <li key={k} className="grid grid-cols-[1.75rem_1fr] gap-2 text-[clamp(.95rem,1.15vw,1.1rem)] leading-snug">
                  <span className="font-mono text-sm text-orange-ink tabular-nums pt-0.5">{pad(k + 1)}</span><span>{t}</span>
                </li>
              ))}
            </ol>
            <div className="flex flex-col gap-2">
              <h3 className="font-mono text-[11px] uppercase tracking-[.2em] text-muted">Scoring</h3>
              <ScoreChips chips={R.scoreChips} />
            </div>
            {R.practice > 0 && <p className="text-sm text-muted border-t border-dashed border-line pt-3">We start with {R.practice} practice questions. They score no points.</p>}
          </div>
        </section>
      </div>
      <StationFlow rounds={rounds} current={round} />
      {children}
    </div>
  );
}

export function GoLiveSlide({ round, rounds }) {
  const R = rounds.find((r) => r.id === round);
  return (
    <div className="rise relative w-full max-w-4xl flex flex-col items-center text-center gap-6">
      <div className="hazard h-3 w-full max-w-md" aria-hidden="true" />
      <p className="font-mono text-xs uppercase tracking-[.3em] text-orange-ink">{R.station} · Round {round} · {R.name}</p>
      <h1 className="font-display font-black uppercase leading-[.85] text-[clamp(3.5rem,9vw,8rem)]">Practice over</h1>
      <p className="text-xl text-muted max-w-[36ch]">Points count from the next question. Scores from practice are not kept.</p>
      <ScoreChips chips={R.scoreChips} />
      <div className="hazard h-3 w-full max-w-md" aria-hidden="true" />
    </div>
  );
}

export function Podium({ teams }) {
  const top = teams.slice(0, 3);
  if (!top.length) return <p className="text-muted">No teams joined.</p>;
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const h = { 0: "h-28", 1: "h-20", 2: "h-14" };
  return (
    <div className="flex items-end justify-center gap-3 w-full max-w-2xl">
      {order.map((t) => {
        const rank = top.indexOf(t);
        return (
          <div key={t.id} className="flex-1 min-w-0 flex flex-col items-center gap-2">
            <p className="font-display font-extrabold uppercase text-xl sm:text-2xl text-center leading-tight text-balance">{t.name}</p>
            <p className="font-mono tabular-nums text-orange-ink">{t.score} pts</p>
            <div className={"w-full grid place-items-start justify-center pt-2 border " + h[rank] + (rank === 0 ? " bg-orange text-ink border-orange" : " bg-panel border-line text-muted")}>
              <span className="font-display font-black text-4xl">{rank + 1}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function EndSlide({ rounds, teams }) {
  return (
    <div className="rise flex flex-col items-center text-center gap-6 w-full max-w-3xl">
      <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.3em] text-orange-ink"><Gear size={16} className="spin" />{rounds.length} stations · {rounds.reduce((a, r) => a + r.count, 0)} questions</p>
      <h1 className="font-display font-black uppercase leading-[.85] text-[clamp(3.5rem,9vw,6.5rem)]">End of shift</h1>
      <Podium teams={teams} />
    </div>
  );
}

/* ---------- Overlays shown on the projector ---------- */
export function BoardOverlay({ teams }) {
  const max = Math.max(1, ...teams.map((t) => t.score));
  return (
    <div className="fixed inset-0 z-30 blueprint overflow-auto gutter" role="dialog" aria-label="Leaderboard">
      <div className="max-w-4xl mx-auto py-10 flex flex-col gap-6">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.28em] text-orange-ink"><Gear size={16} className="spin" />Production board</p>
            <h2 className="font-display font-black uppercase text-[clamp(3rem,7vw,5.5rem)] leading-[.9]">Standings</h2>
          </div>
          <p className="font-mono text-xs text-muted">{teams.length} teams</p>
        </div>
        <div className="hazard h-2" aria-hidden="true" />
        {teams.length === 0 && <p className="text-muted text-lg">No teams yet. Show the join code so teams can sign in.</p>}
        <ol className="flex flex-col gap-2">
          {teams.map((t, k) => (
            <li key={t.id} className="grid grid-cols-[3rem_minmax(0,1fr)_5rem] sm:grid-cols-[3.5rem_minmax(0,14rem)_minmax(0,1fr)_5rem] items-center gap-3 bg-panel/85 border border-line px-3 py-2.5">
              <span className={"font-display font-black text-3xl " + (k === 0 ? "text-orange-ink" : "text-muted")}>{k + 1}</span>
              <span className="font-display font-extrabold uppercase text-xl sm:text-2xl truncate">{t.name}</span>
              <span className="hidden sm:block h-3 bg-line"><span className="block h-full bg-orange" style={{ width: `${Math.max(0, t.score) / max * 100}%` }} /></span>
              <span className="font-mono tabular-nums text-xl text-right">{t.score}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function JoinOverlay({ teams }) {
  const online = teams.filter((t) => t.online);
  return (
    <div className="fixed inset-0 z-30 blueprint overflow-auto gutter" role="dialog" aria-label="Join the quiz">
      <div className="min-h-full max-w-5xl mx-auto py-10 flex flex-col lg:flex-row items-center justify-center gap-10">
        <div className="relative bg-white p-4"><Marks /><QR text={playUrl()} className="w-[min(60vh,80vw)] h-[min(60vh,80vw)]" /></div>
        <div className="flex flex-col gap-5 max-w-md">
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.28em] text-orange-ink"><Gear size={16} className="spin" />Clock in</p>
          <h2 className="font-display font-black uppercase text-[clamp(3rem,7vw,5.5rem)] leading-[.9]">Grab your buzzer</h2>
          <p className="font-display font-extrabold uppercase text-3xl break-all text-orange-ink">{playUrlShort()}</p>
          <p className="text-lg text-muted">One phone per team. Scan the code, enter your team name, and keep the page open.</p>
          <div className="flex flex-col gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[.16em] text-muted">{online.length} {online.length === 1 ? "team" : "teams"} on the line</p>
            <div className="flex flex-wrap gap-2">
              {online.map((t) => <span key={t.id} className="rise px-2.5 py-1 border border-line bg-panel text-sm font-medium">{t.name}</span>)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GridOverlay({ slides, rounds, current, revealed, hasLogo, onJump, onClose, onHideAnswers }) {
  const rev = new Set(revealed);
  return (
    <div className="fixed inset-0 z-40 bg-bg/95 backdrop-blur-sm overflow-auto" role="dialog" aria-label="Jump to a question" onClick={onClose}>
      <div className="max-w-3xl mx-auto py-10 flex flex-col gap-8 gutter" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="font-display font-black uppercase text-4xl">Jump to</h2>
          <div className="flex gap-2">
            {onHideAnswers && <button onClick={onHideAnswers} className="px-3 py-2 border border-line text-sm text-muted hover:text-fg">Hide this answer</button>}
            <button onClick={onClose} className="px-3 py-2 border border-orange text-orange-ink text-sm">Close</button>
          </div>
        </div>
        {rounds.map((r) => (
          <section key={r.id} className="flex flex-col gap-3">
            <button onClick={() => onJump(slideIndex(slides, r.id))} className="self-start font-mono text-xs uppercase tracking-[.2em] text-orange-ink hover:underline">Round {r.id} · {r.name}</button>
            {practiceSlides(slides, r.id).length > 0 && (
              <div className="flex gap-2">
                {practiceSlides(slides, r.id).map((it) => {
                  const idx = slideIndex(slides, r.id, it.n, true);
                  const cur = idx === current; const done = rev.has(keyOf(it));
                  return (
                    <button key={"p" + it.n} onClick={() => onJump(idx)} aria-label={`Round ${r.id}, practice ${it.n}`}
                      className={"w-12 h-10 grid place-items-center font-mono text-sm border border-dashed " + (cur ? "border-fg text-fg" : done ? "border-muted text-muted bg-muted/20" : "border-muted/70 text-muted hover:text-fg")}>P{it.n}</button>
                  );
                })}
                <span className="self-center font-mono text-[11px] uppercase tracking-[.16em] text-muted">Practice</span>
              </div>
            )}
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {roundSlides(slides, r.id).map((it) => {
                const idx = slideIndex(slides, r.id, it.n);
                const cur = idx === current; const done = rev.has(keyOf(it));
                const has = it.type === "logo" && hasLogo && hasLogo(it.n);
                const tone = it.bolly
                  ? cur ? "border-pink text-pink" : done ? "border-pink-dim bg-pink-dim/50 text-fg" : "border-pink/50 text-pink/80 hover:border-pink"
                  : cur ? "border-orange text-orange-ink" : done ? "border-orange-dim bg-orange-dim/50 text-fg" : "border-line text-muted hover:text-fg hover:border-muted";
                return (
                  <button key={it.n} onClick={() => onJump(idx)} aria-label={`Round ${r.id}, question ${it.n}${it.bolly ? ", Bollywood" : ""}`}
                    className={"relative aspect-square grid place-items-center font-mono tabular-nums text-sm border transition-colors " + tone}>
                    {pad(it.n)}{it.type === "logo" && <span className={"absolute top-1 right-1 w-1.5 h-1.5 " + (has ? "bg-orange" : "bg-line")} />}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        <button onClick={() => onJump(slides.length - 1)} className="self-start font-mono text-xs uppercase tracking-[.2em] text-orange-ink hover:underline">End slide</button>
        <p className="text-xs text-muted">Dashed P tiles are practice questions (no points). Pink tiles are Bollywood intervals. Filled tiles are answered. In the visual round, an orange dot means the logo or picture is ready.</p>
      </div>
    </div>
  );
}
