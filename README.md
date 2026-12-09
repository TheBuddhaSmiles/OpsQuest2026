# OPEX Buzzer Quiz

A live buzzer quiz for OPEX (Operations Club, IIM Nagpur): 80 questions over three rounds (Buzzer, Visual, Carryover), with Bollywood intervals.

There are three pages, all served by one small Node.js server:

| Page | Who uses it | What it does |
| --- | --- | --- |
| `/play` | One phone per team | Join with a team name, then a big buzzer. Shows the team's score, rank and buzz position. |
| `/screen` | The projector | The quiz deck. Shows who buzzed first, the answer once revealed, the leaderboard and a join QR code. |
| `/host` | The quizmaster | Phone-friendly remote: move slides, reveal answers, open and lock buzzers, mark Correct or Wrong, adjust and undo scores. |

`/` is a landing page that links to all three.

The server has **no dependencies**. It needs Node.js 18 or newer and nothing else.

## Run it on your laptop

```bash
HOST_PIN=4821 npm start
```

Open http://localhost:3000. On Windows PowerShell use `$env:HOST_PIN="4821"; npm start`.

If you don't set `HOST_PIN`, the server picks a random one and prints it when it starts.

## Put it on the web (Render, free)

1. Create a GitHub repository and upload everything in this folder (the `.gitignore` already leaves out `data/` and `node_modules/`).
2. On https://render.com, choose **New > Web Service** and connect the repository.
3. Use these settings:
   - Runtime: **Node**
   - Build command: `npm install`
   - Start command: `npm start`
   - Instance type: **Free**
4. Under **Environment**, add `HOST_PIN` with a PIN only the organisers know.
5. Deploy. Render gives you a link like `https://opex-quiz.onrender.com`.

The included `render.yaml` sets all of this up if you choose **New > Blueprint** instead.

Things to know about Render's free plan:

- The server goes to sleep after 15 minutes with no incoming requests and takes up to a minute to wake, which would wipe teams and scores. While any quiz page is open (screen, remote or a team phone), it pings the server every 4 minutes to keep it awake. Open `/screen` five minutes before you start and keep it open until the end.
- Free servers have no permanent disk. If the server restarts mid-quiz, teams and scores are lost and the host has to unlock again. For a one-evening event this is rarely a problem. A paid plan with a disk, or running it on a laptop, avoids it.

Any host that runs a Node.js web service works the same way (Railway, Fly.io, a college server). Set `PORT` if the host doesn't set it for you.

### Running it on a laptop instead of the web

Start the server on a laptop, then teams open `http://<laptop's IP address>:3000/play`. Campus Wi-Fi often blocks phones from reaching other devices, so a phone hotspot that everyone joins is the safer setup.

## On the day

1. **Projector:** open `/screen` and go full screen (F). Press **P** and enter the PIN to control it from this laptop with the keyboard or a clicker. Without the PIN it's a passive mirror of whatever the host does.
2. **Teams:** show the join code (J on the screen, or **Join code** on the remote). Each team scans it, enters a name and keeps the page open.
3. **Host:** open `/host` on your phone and unlock it with the PIN. Both the remote and the unlocked screen control the same quiz, so use whichever is handy.
4. For each question, buzzers open automatically. The first team to buzz shows up big on the projector, with the rest listed in order and how far behind they were. Tap **Correct** or **Wrong** next to a team on the remote, then **Reveal answer**.
5. Show the leaderboard between rounds (L on the screen, or **Leaderboard** on the remote). The last slide shows the podium.

Buzz order is decided by when each buzz reaches the server, so a phone on a slow connection is at a small disadvantage. Teams see their position (#1, #2 …) on their phone straight away.

If a team's phone dies, they can rejoin from another phone with **Rejoin my team**, using the four-letter team code shown on their old phone and on the host remote.

### Screen shortcuts (after pressing P and entering the PIN)

| Key | Action |
| --- | --- |
| → / ← (or a clicker) | Next / previous slide |
| Space or Enter | Reveal the answer, then move on |
| R | Show or hide the answer |
| B | Open or lock buzzers |
| X | Clear buzzes and reopen |
| L | Leaderboard |
| J | Join code |
| G | Jump to any question |
| S | Logo setup (Round 2) |
| T | Switch between the light blue and navy looks |
| F | Full screen |

### Light or navy look

The site has two looks: light blue (the default) and navy. Switch with **Look on the projector and phones** in the remote's Rules panel, or press T on the screen; every connected screen and phone follows. To compare on one device only, add `?theme=dark` or `?theme=light` to that page's address.

### Round title cards and practice questions

Each round opens on a title card that shows its rules and scoring, so teams know how it works before the first question. Teams see the same rules on their phones. Then come 3 practice questions (P1 to P3) with no points: buzzers work as normal, but the remote hides Correct and Wrong and the server refuses any score. A "Practice over" card follows, then Q01. Edit the rules (`rulesList`), scoring chips (`scoreChips`) and practice questions (`practice`) per round in `quiz-data.js`.

### Round 2, the visual round

Round 2 mixes 14 cropped company logos with 6 concept pictures (Kanban, bottleneck, poka-yoke, jidoka, bullwhip effect and an Ishikawa fishbone). The logos live in `logos/` with a preset crop each in `quiz-data.js`; the pictures are drawn by the app (`src/pictures.jsx`). Both are sent only to a screen unlocked with the PIN and to the host remote, never to team phones, so teams can't peek at the answers.

To adjust a logo crop on the day, unlock the screen with P, go to the logo question and press **S**: drag, zoom, blur or rotate. Adjustments are saved in that browser only; **Preset crop** goes back to the built-in framing.

Questions tagged **Deep cut** (`hard: true` in `quiz-data.js`) are the very difficult ones; the tag shows on the screen, remote and phones.

### Round 3, carryover scoring

Round 3 scores by place in the buzz queue: the first team to buzz gets +10 if right and −5 if wrong; each wrong answer carries the question to the next team in the queue for +15, then +20, then +25. The remote's Correct and Wrong buttons show the right points for each team. Change the ladder with `scoring` in `quiz-data.js`.

## Changing questions

All questions, answers and round rules are in `quiz-data.js`. Edit it and restart the server; there is nothing to rebuild. Answers stay on the server and are only sent to the host remote, or to everyone once revealed, so teams can't find them in the page source.

## Changing the look or the pages

The pages in `public/` are built from `src/`. After editing anything in `src/`:

```bash
npm install --no-save esbuild tailwindcss react react-dom
npm run build
```

## Files

- `server.js`: the server (live updates over Server-Sent Events, buzz order, scores, host PIN)
- `quiz-data.js`: questions and answers
- `public/`: the built pages
- `src/`: page source (React and Tailwind)
- `data/state.json`: created at runtime so teams and scores survive a restart where the disk is kept
