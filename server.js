"use strict";
// OPEX Quiz server. No dependencies: Node's http module, Server-Sent Events for live
// updates and plain POST requests for buzzes and host commands.

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const QUIZ = require("./quiz-data");

const PORT = Number(process.env.PORT) || 3000;
const PIN_FROM_ENV = (process.env.HOST_PIN || "").trim();
const HOST_PIN = PIN_FROM_ENV || String(crypto.randomInt(100000, 1000000));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const STATE_FILE = path.join(DATA_DIR, "state.json");
const PUBLIC_DIR = path.join(__dirname, "public");
const LOGO_DIR = path.join(__dirname, "logos");
const MAX_TEAMS = 80;
const NAME_MAX = 24;

/* ---------- Slides ---------- */
const SLIDES = [];
for (const r of QUIZ.rounds) {
  const type = r.kind === "logo" ? "logo" : "q";
  SLIDES.push({ type: "intro", round: r.id });
  (r.practice || []).forEach((q, k) => SLIDES.push({ ...q, type, round: r.id, n: k + 1, practice: true }));
  if ((r.practice || []).length) SLIDES.push({ type: "golive", round: r.id });
  r.questions.forEach((q, k) => SLIDES.push({ ...q, type, round: r.id, n: k + 1 }));
}
SLIDES.push({ type: "end" });

const keyOf = (s) => (s && s.n ? `${s.round}-${s.practice ? "P" : ""}${s.n}` : null);
const isQuestion = (s) => !!s && (s.type === "q" || s.type === "logo");

const ROUNDS_PUBLIC = QUIZ.rounds.map((r) => ({
  id: r.id, name: r.name, station: r.station, rules: r.rules, blurb: r.blurb, kind: r.kind,
  count: r.questions.length, bolly: r.questions.filter((q) => q.bolly).length,
  ...(r.scoring ? { scoring: r.scoring } : {}),
  rulesList: r.rulesList || [], scoreChips: r.scoreChips || [], practice: (r.practice || []).length,
}));
const SLIDES_PUBLIC = SLIDES.map((s) => {
  const o = { type: s.type };
  if (s.round) o.round = s.round;
  if (s.n) o.n = s.n;
  if (s.bolly) o.bolly = true;
  if (s.hard) o.hard = true;
  if (s.practice) o.practice = true;
  return o;
});
const SLIDES_HOST = SLIDES.map((s) => ({ ...s }));

function slideView(s, revealed, withQuestion) {
  const o = { type: s.type };
  if (s.round) o.round = s.round;
  if (s.n) o.n = s.n;
  if (s.hard) o.hard = true;
  if (s.practice) o.practice = true;
  if (s.type === "logo" && s.prompt) o.prompt = s.prompt;
  if (s.type === "q") {
    o.cat = s.cat;
    if (s.bolly) o.bolly = true;
    if (withQuestion) {
      o.q = s.q;
      if (s.emoji) o.emoji = s.emoji;
    }
  }
  if (revealed) {
    o.a = s.a;
    if (s.alt) o.alt = s.alt;
  }
  return o;
}

/* ---------- State ---------- */
const DEFAULT_SETTINGS = { autoOpen: true, phoneQuestions: true, correct: 10, wrong: 0, theme: "light" };
let state = {
  slide: 0,
  revealed: {},
  buzzer: { open: false, key: null, queue: [] },
  teams: {},
  settings: { ...DEFAULT_SETTINGS },
  overlay: "none",
  log: [],
};

function clampSlide(i) {
  return Math.max(0, Math.min(SLIDES.length - 1, Math.trunc(Number(i)) || 0));
}

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    state = {
      ...state,
      ...raw,
      settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
      buzzer: { open: false, key: keyOf(SLIDES[clampSlide(raw.slide)]), queue: [] },
    };
    state.slide = clampSlide(state.slide);
    console.log(`Restored saved quiz state (${Object.keys(state.teams).length} teams).`);
  } catch (e) {
    /* first run */
  }
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = STATE_FILE + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(state));
      fs.renameSync(tmp, STATE_FILE);
    } catch (e) {
      console.warn("Could not save state:", e.message);
    }
  }, 400);
}

/* ---------- Live streams (Server-Sent Events) ---------- */
const streams = new Set(); // { res, role, teamId, host }
let version = 0;

function send(res, event, data) {
  try {
    res.write(`event: ${event}\ndata: ${data}\n\n`);
  } catch (e) {
    /* closed */
  }
}

function onlineCounts() {
  const m = {};
  for (const c of streams) if (c.teamId) m[c.teamId] = (m[c.teamId] || 0) + 1;
  return m;
}

function teamList() {
  const on = onlineCounts();
  return Object.values(state.teams)
    .map((t) => ({ id: t.id, name: t.name, score: t.score, online: !!on[t.id] }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

function buzzerView() {
  const q = state.buzzer.queue;
  const t0 = q.length ? q[0].at : 0;
  return {
    open: state.buzzer.open,
    key: state.buzzer.key,
    queue: q.map((e) => ({
      teamId: e.teamId,
      name: state.teams[e.teamId] ? state.teams[e.teamId].name : "Removed team",
      ms: Math.round(e.at - t0),
    })),
  };
}

function views() {
  version++;
  const s = SLIDES[state.slide];
  const k = keyOf(s);
  const rev = !!(k && state.revealed[k]);
  const base = {
    v: version,
    slide: state.slide,
    revealed: Object.keys(state.revealed),
    buzzer: buzzerView(),
    teams: teamList(),
    overlay: state.overlay,
    theme: state.settings.theme,
  };
  const screen = JSON.stringify({ ...base, current: slideView(s, rev, true) });
  const play = state.settings.phoneQuestions ? screen : JSON.stringify({ ...base, current: slideView(s, rev, false) });
  const last = state.log[state.log.length - 1];
  const host = JSON.stringify({
    ...base,
    current: slideView(s, rev, true),
    settings: state.settings,
    codes: Object.fromEntries(Object.values(state.teams).map((t) => [t.id, t.code])),
    lastScore: last
      ? { name: state.teams[last.teamId] ? state.teams[last.teamId].name : "Removed team", delta: last.delta }
      : null,
  });
  return { screen, play, host };
}

function payloadFor(c, v) {
  return c.host ? v.host : c.role === "play" ? v.play : v.screen;
}

function broadcast() {
  const v = views();
  for (const c of streams) send(c.res, "state", payloadFor(c, v));
  save();
}

function initPayload(host) {
  return {
    title: QUIZ.title,
    org: QUIZ.org,
    rounds: ROUNDS_PUBLIC,
    slides: SLIDES_PUBLIC,
    host,
    hostSlides: host ? SLIDES_HOST : undefined,
  };
}

function kickTeam(teamId) {
  for (const c of [...streams]) {
    if (c.teamId === teamId) {
      send(c.res, "denied", JSON.stringify({ error: "removed" }));
      streams.delete(c);
      try { c.res.end(); } catch (e) { /* closed */ }
    }
  }
}

function openStream(req, res, url) {
  const role = url.searchParams.get("role");
  const token = url.searchParams.get("token");
  const host = !!(token && tokens.has(token));
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  if (res.socket) res.socket.setNoDelay(true);
  res.write("retry: 2000\n\n");

  if (role === "host" && !host) {
    send(res, "denied", JSON.stringify({ error: "pin" }));
    return res.end();
  }
  let teamId = null;
  if (role === "play") {
    const id = url.searchParams.get("team");
    const secret = url.searchParams.get("secret");
    const t = id && state.teams[id];
    if (!t || !safeEqual(t.secret, secret || "")) {
      send(res, "denied", JSON.stringify({ error: "team" }));
      return res.end();
    }
    teamId = id;
  }
  const c = { res, role: role === "play" ? "play" : role === "host" ? "host" : "screen", teamId, host };
  streams.add(c);
  send(res, "init", JSON.stringify(initPayload(host)));
  if (teamId) broadcast();
  else send(res, "state", payloadFor(c, views()));

  req.on("close", () => {
    if (streams.delete(c) && teamId) broadcast();
  });
}

setInterval(() => {
  for (const c of streams) {
    try { c.res.write(": ping\n\n"); } catch (e) { /* closed */ }
  }
}, 20000);

/* ---------- Helpers ---------- */
function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(data);
}

function fail(status, message) {
  const e = new Error(message);
  e.status = status;
  e.expose = true;
  return e;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (ch) => {
      size += ch.length;
      if (size > 16 * 1024) {
        reject(fail(413, "Request too large"));
        req.destroy();
      } else chunks.push(ch);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")) || {});
      } catch (e) {
        reject(fail(400, "Invalid request"));
      }
    });
    req.on("error", reject);
  });
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function cleanName(name) {
  return String(name || "")
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX);
}

function makeCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let c = "";
  for (let i = 0; i < 4; i++) c += A[crypto.randomInt(A.length)];
  return c;
}

function nameTaken(name, exceptId) {
  const n = name.toLowerCase();
  return Object.values(state.teams).some((t) => t.id !== exceptId && t.name.toLowerCase() === n);
}

function clientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket.remoteAddress || "unknown";
}

/* ---------- Host auth ---------- */
const tokens = new Set();
const pinFails = new Map(); // ip -> { count, until }

function login(req, body) {
  const ip = clientIp(req);
  const f = pinFails.get(ip) || { count: 0, until: 0 };
  if (f.until > Date.now()) throw fail(429, "Too many wrong PINs. Wait a few minutes and try again.");
  if (!safeEqual(String(body.pin || "").trim(), HOST_PIN)) {
    f.count++;
    if (f.count >= 8) {
      f.until = Date.now() + 5 * 60 * 1000;
      f.count = 0;
    }
    pinFails.set(ip, f);
    throw fail(401, "That PIN is not right.");
  }
  pinFails.delete(ip);
  const token = crypto.randomBytes(18).toString("hex");
  tokens.add(token);
  return { token };
}

/* ---------- Quiz actions ---------- */
function setSlide(i) {
  state.slide = clampSlide(i);
  const s = SLIDES[state.slide];
  const k = keyOf(s);
  state.buzzer = { open: isQuestion(s) && state.settings.autoOpen && !state.revealed[k], key: k, queue: [] };
  state.overlay = "none";
}

function join(body) {
  const { teamId, secret } = body;
  const existing = teamId && state.teams[teamId];
  if (existing && safeEqual(existing.secret, secret || "")) {
    return { teamId: existing.id, secret: existing.secret, name: existing.name, code: existing.code };
  }
  const name = cleanName(body.name);
  if (!name) throw fail(400, "Enter a team name.");
  if (body.code != null && String(body.code).trim()) {
    const code = String(body.code).trim().toUpperCase();
    const t = Object.values(state.teams).find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!t) throw fail(404, "No team has that name yet. Check the spelling, or join as a new team.");
    if (!safeEqual(t.code || "", code)) throw fail(403, "That team code doesn't match. It's shown at the top of your teammate's phone.");
    return { teamId: t.id, secret: t.secret, name: t.name, code: t.code };
  }
  if (nameTaken(name)) throw fail(409, "Another team already has that name. If it's your team, choose 'Rejoin my team' and enter its code.");
  if (Object.keys(state.teams).length >= MAX_TEAMS) throw fail(403, "The quiz is full. Ask the host for help.");
  const id = crypto.randomBytes(5).toString("hex");
  const t = { id, name, score: 0, secret: crypto.randomBytes(16).toString("hex"), code: makeCode(), joinedAt: Date.now() };
  state.teams[id] = t;
  broadcast();
  return { teamId: id, secret: t.secret, name, code: t.code };
}

function buzz(body) {
  const t = state.teams[body.teamId];
  if (!t || !safeEqual(t.secret, body.secret || "")) throw fail(403, "Your team is not in this quiz. Join again.");
  const q = state.buzzer.queue;
  const already = q.findIndex((e) => e.teamId === t.id);
  if (already >= 0) return { ok: true, position: already + 1 };
  if (!state.buzzer.open) return { ok: false, locked: true };
  q.push({ teamId: t.id, at: performance.now() });
  broadcast();
  return { ok: true, position: q.length };
}

function hostCommand(body) {
  if (!body.token || !tokens.has(body.token)) throw fail(401, "Enter the host PIN again.");
  const s = SLIDES[state.slide];
  const k = keyOf(s);
  switch (body.cmd) {
    case "goto": setSlide(body.index); break;
    case "next": setSlide(state.slide + 1); break;
    case "prev": setSlide(state.slide - 1); break;
    case "reveal": {
      if (!k) break;
      const value = typeof body.value === "boolean" ? body.value : !state.revealed[k];
      if (value) {
        state.revealed[k] = true;
        state.buzzer.open = false;
      } else delete state.revealed[k];
      break;
    }
    case "buzzer": {
      if (body.action === "open") state.buzzer.open = isQuestion(s);
      else if (body.action === "lock") state.buzzer.open = false;
      else if (body.action === "reset") {
        state.buzzer.queue = [];
        state.buzzer.open = isQuestion(s) && !state.revealed[k];
      }
      break;
    }
    case "score": {
      const t = state.teams[body.teamId];
      if (!t) throw fail(404, "That team has left.");
      if (s && s.practice) throw fail(400, "Practice questions don't score.");
      const delta = Math.max(-1000, Math.min(1000, Math.trunc(Number(body.delta)) || 0));
      if (!delta) break;
      t.score += delta;
      state.log.push({ teamId: t.id, delta, key: k, at: Date.now() });
      if (state.log.length > 500) state.log.shift();
      if (body.mark === "correct") state.buzzer.open = false;
      break;
    }
    case "undo": {
      const e = state.log.pop();
      if (e && state.teams[e.teamId]) state.teams[e.teamId].score -= e.delta;
      break;
    }
    case "renameTeam": {
      const t = state.teams[body.teamId];
      const name = cleanName(body.name);
      if (!t) throw fail(404, "That team has left.");
      if (!name) throw fail(400, "Enter a team name.");
      if (nameTaken(name, t.id)) throw fail(409, "Another team already has that name.");
      t.name = name;
      break;
    }
    case "removeTeam": {
      if (!state.teams[body.teamId]) break;
      delete state.teams[body.teamId];
      state.buzzer.queue = state.buzzer.queue.filter((e) => e.teamId !== body.teamId);
      kickTeam(body.teamId);
      break;
    }
    case "settings": {
      const v = body.value || {};
      if (typeof v.autoOpen === "boolean") state.settings.autoOpen = v.autoOpen;
      if (typeof v.phoneQuestions === "boolean") state.settings.phoneQuestions = v.phoneQuestions;
      if (v.theme === "light" || v.theme === "dark") state.settings.theme = v.theme;
      if (Number.isFinite(Number(v.correct))) state.settings.correct = Math.max(0, Math.min(100, Math.trunc(Number(v.correct))));
      if (Number.isFinite(Number(v.wrong))) state.settings.wrong = Math.max(-100, Math.min(0, Math.trunc(Number(v.wrong))));
      break;
    }
    case "overlay": {
      if (["none", "board", "join"].includes(body.value)) state.overlay = body.value;
      break;
    }
    case "resetScores": {
      for (const t of Object.values(state.teams)) t.score = 0;
      state.log = [];
      break;
    }
    case "restart": {
      for (const t of Object.values(state.teams)) t.score = 0;
      state.log = [];
      state.revealed = {};
      setSlide(0);
      break;
    }
    case "clearTeams": {
      const ids = Object.keys(state.teams);
      state.teams = {};
      state.log = [];
      state.buzzer.queue = [];
      ids.forEach(kickTeam);
      break;
    }
    default:
      throw fail(400, "Unknown command");
  }
  broadcast();
  return { ok: true };
}

/* ---------- Logo images: host token only, so teams can't peek ---------- */
function serveLogo(req, res, url, n) {
  const token = url.searchParams.get("token");
  if (!token || !tokens.has(token)) return json(res, 403, { error: "Logos show only on an unlocked screen." });
  const s = SLIDES.find((x) => x.type === "logo" && !x.practice && x.n === n);
  if (!s || !s.img || !/^[A-Za-z0-9_-]+\.(png|jpe?g|webp|svg)$/.test(s.img)) return json(res, 404, { error: "No image for that question." });
  const file = path.join(LOGO_DIR, s.img);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return json(res, 404, { error: "Image file missing from logos/." });
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "image/png",
      "Content-Length": st.size,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    });
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------- Static files ---------- */
const PAGES = { "/": "index.html", "/play": "play.html", "/host": "host.html", "/screen": "screen.html" };
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
};

function serveStatic(req, res, pathname) {
  let rel = PAGES[pathname.replace(/\/+$/, "") || "/"] || pathname;
  let file;
  try {
    file = path.join(PUBLIC_DIR, decodeURIComponent(rel));
  } catch (e) {
    return json(res, 400, { error: "Bad path" });
  }
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return json(res, 404, { error: "Not found" });
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found. Try / to join the quiz.");
    }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "Content-Length": st.size,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------- Router ---------- */
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const p = url.pathname;
    if (req.method === "GET" && p === "/api/stream") return openStream(req, res, url);
    if (req.method === "GET" && p === "/api/health") return json(res, 200, { ok: true });
    const lm = req.method === "GET" && p.match(/^\/api\/logo\/(\d{1,2})$/);
    if (lm) return serveLogo(req, res, url, Number(lm[1]));
    if (req.method === "POST" && p.startsWith("/api/")) {
      const body = await readBody(req);
      if (p === "/api/join") return json(res, 200, join(body));
      if (p === "/api/buzz") return json(res, 200, buzz(body));
      if (p === "/api/host/login") return json(res, 200, login(req, body));
      if (p === "/api/host/cmd") return json(res, 200, hostCommand(body));
      return json(res, 404, { error: "Not found" });
    }
    if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res, p);
    json(res, 405, { error: "Method not allowed" });
  } catch (e) {
    if (!e.expose) console.error(e);
    if (!res.headersSent) json(res, e.status || 500, { error: e.expose ? e.message : "Something went wrong on the server." });
  }
});

load();
server.listen(PORT, () => {
  console.log(`OPEX Quiz running on http://localhost:${PORT}`);
  console.log(`Host PIN: ${HOST_PIN}${PIN_FROM_ENV ? "" : "  (random, set HOST_PIN to choose your own)"}`);
});
