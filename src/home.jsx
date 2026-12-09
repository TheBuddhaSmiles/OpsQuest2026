import React from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { Gear, Icon, Marks } from "./lib.jsx";

const ROLES = [
  { href: "/play", tag: "Teams", title: "Join with a buzzer", body: "One phone per team. Enter your team name and buzz in when you know the answer.", primary: true },
  { href: "/screen", tag: "Projector", title: "Open the big screen", body: "The quiz deck for the hall. Unlock it with the host PIN to run it from a keyboard or clicker." },
  { href: "/host", tag: "Quizmaster", title: "Host remote", body: "Move slides, open buzzers, mark answers and keep score from your phone or laptop." },
];

function Home() {
  return (
    <div className="blueprint min-h-screen gutter flex">
      <div className="m-auto w-full max-w-5xl py-12 flex flex-col gap-10">
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.28em] text-orange-ink"><Gear size={16} className="spin" />OPEX · IIM Nagpur</p>
          <h1 className="font-display font-black uppercase leading-[.85] text-[clamp(3.5rem,11vw,8rem)]"><span className="text-muted">Operations</span><br />Buzzer Quiz</h1>
          <p className="max-w-[52ch] text-lg text-muted">Three stations, eighty questions and a Bollywood interval or two. Pick your post.</p>
        </div>
        <div className="hazard h-2" aria-hidden="true" />
        <div className="grid gap-4 md:grid-cols-3">
          {ROLES.map((r) => (
            <a key={r.href} href={r.href} className={"group relative flex flex-col gap-3 p-5 border transition-colors " + (r.primary ? "bg-orange text-ink border-orange hover:brightness-110" : "bg-panel/85 border-line hover:border-orange")}>
              {r.primary && <Marks />}
              <span className={"font-mono text-[11px] uppercase tracking-[.18em] " + (r.primary ? "text-ink/70" : "text-orange-ink")}>{r.tag}</span>
              <span className="font-display font-extrabold uppercase text-3xl leading-none">{r.title}</span>
              <span className={"text-sm leading-relaxed " + (r.primary ? "text-ink/80" : "text-muted")}>{r.body}</span>
              <span className="mt-auto pt-2 self-end">{Icon.arrow}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<Home />);
