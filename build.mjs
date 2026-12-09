// Rebuilds public/ from src/. Only needed if you change the page code in src/.
// Questions live in quiz-data.js and need no rebuild.
//   npm install --no-save esbuild tailwindcss react react-dom
//   npm run build
import { build, transform } from "esbuild";
import { compile } from "tailwindcss";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, "src");
const out = path.join(root, "public");
const require = createRequire(import.meta.url);

const PAGES = [
  { file: "index.html", entry: "home", title: "OPEX Buzzer Quiz" },
  { file: "play.html", entry: "play", title: "OPEX Quiz · Buzzer" },
  { file: "screen.html", entry: "screen", title: "OPEX Quiz · Screen" },
  { file: "host.html", entry: "host", title: "OPEX Quiz · Host" },
];

await fs.mkdir(path.join(out, "js"), { recursive: true });

// 1. JavaScript bundles (CSS imports are stripped here and built separately below)
await build({
  entryPoints: Object.fromEntries(PAGES.map((p) => [p.entry, path.join(src, p.entry + ".jsx")])),
  outdir: path.join(out, "js"),
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  jsx: "automatic",
  loader: { ".css": "empty" },
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
  logLevel: "warning",
});

// 2. Tailwind CSS from the class names used in src/
const twDir = path.dirname(require.resolve("tailwindcss/package.json"));
const files = (await fs.readdir(src)).filter((f) => f.endsWith(".jsx"));
const candidates = new Set();
for (const f of files) {
  const text = await fs.readFile(path.join(src, f), "utf8");
  for (const tok of text.split(/[\s"'`]+/)) if (tok) candidates.add(tok);
}
const input = await fs.readFile(path.join(src, "styles.css"), "utf8");
const compiler = await compile(input, {
  base: src,
  async loadStylesheet(id, base) {
    let file;
    if (id === "tailwindcss") file = path.join(twDir, "index.css");
    else if (id.startsWith("tailwindcss/")) file = path.join(twDir, id.slice("tailwindcss/".length));
    else file = path.resolve(base, id);
    if (!path.extname(file)) file += ".css";
    return { path: file, base: path.dirname(file), content: await fs.readFile(file, "utf8") };
  },
  async loadModule() { throw new Error("Plugins are not used in this project"); },
});
const css = (await transform(compiler.build([...candidates]), { loader: "css", minify: true })).code;
await fs.writeFile(path.join(out, "app.css"), css);

// 3. HTML shells
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#0B1220"/><path d="M12 2.5l1.6 2.4 2.8-.8.6 2.8 2.8.6-.8 2.8 2.4 1.6-2.4 1.6.8 2.8-2.8.6-.6 2.8-2.8-.8L12 21.5l-1.6-2.4-2.8.8-.6-2.8-2.8-.6.8-2.8L2.5 12l2.4-1.6-.8-2.8 2.8-.6.6-2.8 2.8.8z" fill="none" stroke="#FF7A1A" stroke-width="1.6"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="#FF7A1A" stroke-width="1.6"/></svg>`;
await fs.writeFile(path.join(out, "favicon.svg"), favicon);
for (const p of PAGES) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0B1220">
<title>${p.title}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<link rel="stylesheet" href="/app.css">
</head>
<body>
<div id="root"></div>
<noscript>This quiz needs JavaScript turned on.</noscript>
<script src="/js/${p.entry}.js" defer></script>
</body>
</html>
`;
  await fs.writeFile(path.join(out, p.file), html);
}

const sizes = await Promise.all(["app.css", ...PAGES.map((p) => `js/${p.entry}.js`)].map(async (f) => `${f} ${((await fs.stat(path.join(out, f))).size / 1024).toFixed(0)} KB`));
console.log("Built public/:", sizes.join(", "));
