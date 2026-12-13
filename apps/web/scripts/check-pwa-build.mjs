// Headless install checks against the local static export (out/), with no browser.
// Usage after `npm run build`: node scripts/check-pwa-build.mjs [outDir]
// Results are local build evidence only, never a device or hosted result.
import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(process.argv[2] ?? join(WEB_ROOT, "out"));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
};
const INSTALL_DISPLAYS = new Set(["standalone", "fullscreen", "minimal-ui"]);

async function fileFor(pathname) {
  const target = resolve(OUT, `.${decodeURIComponent(pathname)}`);
  if (target !== OUT && !target.startsWith(OUT + sep)) return undefined;
  const info = await stat(target).catch(() => undefined);
  if (info?.isFile()) return target;
  if (info?.isDirectory()) {
    const index = join(target, "index.html");
    if ((await stat(index).catch(() => undefined))?.isFile()) return index;
  }
  return undefined;
}

const server = createServer(async (req, res) => {
  const file = await fileFor(new URL(req.url ?? "/", "http://localhost").pathname);
  if (!file) {
    res.writeHead(404, { "content-type": TYPES[".html"] }).end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(await readFile(file));
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const origin = `http://127.0.0.1:${server.address().port}`;

const rows = [];
function check(name, ok, detail = "") {
  rows.push({ name, ok: Boolean(ok), detail });
}

function pngSize(bytes) {
  const signature = "89504e470d0a1a0a";
  if (bytes.subarray(0, 8).toString("hex") !== signature || bytes.subarray(12, 16).toString("latin1") !== "IHDR") return undefined;
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

async function get(path) {
  const response = await fetch(new URL(path, origin));
  return { status: response.status, type: response.headers.get("content-type") ?? "", body: Buffer.from(await response.arrayBuffer()) };
}

try {
  const home = await get("/");
  const html = home.body.toString("utf8");
  const link = (rel) => html.match(new RegExp(`<link rel="${rel}" href="([^"]+)"`))?.[1];
  const manifestHref = link("manifest");
  check("index.html links a manifest", manifestHref, manifestHref ?? "no <link rel=manifest>");

  const manifestRes = await get(manifestHref ?? "/manifest.webmanifest");
  let manifest = {};
  try {
    manifest = JSON.parse(manifestRes.body.toString("utf8"));
    check("manifest returns 200 and parses", manifestRes.status === 200, `${manifestRes.status} ${manifestRes.type}`);
  } catch (error) {
    check("manifest returns 200 and parses", false, String(error));
  }
  check("manifest has name and short_name", manifest.name && manifest.short_name, `${manifest.name} / ${manifest.short_name}`);
  check("display is standalone", manifest.display === "standalone", String(manifest.display));
  check("display is installable in Chromium", INSTALL_DISPLAYS.has(manifest.display), String(manifest.display));

  const scope = new URL(manifest.scope ?? "/", new URL(manifestHref ?? "/", origin));
  const start = new URL(manifest.start_url ?? "/", new URL(manifestHref ?? "/", origin));
  check("start_url is inside scope", start.href.startsWith(scope.href), `${start.pathname} in ${scope.pathname}`);
  for (const [label, url] of [["start_url", start], ["scope", scope]]) {
    const res = await get(url.pathname);
    check(`${label} resolves to HTML`, res.status === 200 && res.type.startsWith("text/html"), `${url.pathname} ${res.status}`);
  }

  let installIcon = false;
  for (const icon of manifest.icons ?? []) {
    const res = await get(icon.src);
    const size = pngSize(res.body);
    const purposes = (icon.purpose ?? "any").split(/\s+/);
    if (size === icon.sizes && purposes.includes("any") && Number(size.split("x")[0]) >= 144) installIcon = true;
    check(`icon ${icon.src} (${icon.purpose ?? "any"})`, res.status === 200 && res.type === icon.type && size === icon.sizes, `${res.status} ${res.type} declared ${icon.sizes}, file ${size ?? "not a PNG"}`);
  }
  check("an 'any' PNG icon of 144 px or more exists", installIcon);

  for (const rel of ["icon", "apple-touch-icon"]) {
    const href = link(rel);
    const res = href ? await get(href) : { status: 0, body: Buffer.alloc(0) };
    check(`<link rel=${rel}> loads`, res.status === 200 && pngSize(res.body), `${href ?? "missing"} ${res.status} ${pngSize(res.body) ?? ""}`);
  }

  for (const shortcut of manifest.shortcuts ?? []) {
    const url = new URL(shortcut.url, start);
    const res = await get(url.pathname);
    check(`shortcut "${shortcut.name}" resolves`, res.status === 200 && url.href.startsWith(scope.href), `${url.pathname}${url.hash} ${res.status}`);
  }

  const sw = await get("/sw.js");
  const swSource = sw.body.toString("utf8");
  check("sw.js returns 200 as JavaScript", sw.status === 200 && sw.type.startsWith("text/javascript"), `${sw.status} ${sw.type}`);
  check("sw.js has a fetch handler", /addEventListener\(\s*["']fetch["']/.test(swSource));
  const chunksDir = join(OUT, "_next/static/chunks");
  const chunks = (await readdir(chunksDir)).filter((name) => name.endsWith(".js"));
  let registers = false;
  for (const name of chunks) {
    if (/register\("\/sw\.js",\{scope:"\/"/.test(await readFile(join(chunksDir, name), "utf8"))) registers = true;
  }
  check("built client registers /sw.js with scope /", registers, `${chunks.length} chunks searched`);
} finally {
  server.close();
}

// Ayu: every animation must sit inside the no-preference query, and each state needs a static pose for reduced motion.
const css = await readFile(join(WEB_ROOT, "components/ayu/AyuAvatar.module.css"), "utf8");
const stateSource = await readFile(join(WEB_ROOT, "components/ayu/AyuState.ts"), "utf8");
const states = [...(stateSource.match(/export type AyuState =([^;]+);/)?.[1] ?? "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]);

function splitMotion(source) {
  const marker = "@media (prefers-reduced-motion: no-preference)";
  let still = "";
  let motion = "";
  let rest = source;
  for (let at = rest.indexOf(marker); at >= 0; at = rest.indexOf(marker)) {
    still += rest.slice(0, at);
    let depth = 0;
    let end = rest.indexOf("{", at);
    for (; end < rest.length; end += 1) {
      if (rest[end] === "{") depth += 1;
      if (rest[end] === "}" && --depth === 0) break;
    }
    motion += rest.slice(at, end + 1);
    rest = rest.slice(end + 1);
  }
  return { still: still + rest, motion };
}

const { still, motion } = splitMotion(css);
const keyframes = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
const used = [...motion.matchAll(/animation:\s*([^;]+);/g)].map((m) => m[1].split(/\s+/).find((token) => keyframes.has(token)));
check("Ayu: no animation outside prefers-reduced-motion: no-preference", !/(^|[\s;{])animation(-name)?\s*:/.test(still));
check("Ayu: every animation names a defined @keyframes", used.length > 0 && used.every(Boolean), `${used.length} animations`);
for (const state of states.filter((name) => name !== "idle")) {
  check(`Ayu: "${state}" has a static pose under reduced motion`, still.includes(`[data-state="${state}"]`));
}
const globals = await readFile(join(WEB_ROOT, "app/globals.css"), "utf8");
check(
  "globals.css stops transitions and animations under reduce",
  /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\*\s*\{\s*transition: none !important;\s*animation: none !important;/.test(globals),
);

for (const row of rows) process.stdout.write(`${row.ok ? "PASS" : "FAIL"}  ${row.name}${row.detail ? `  (${row.detail})` : ""}\n`);
const failed = rows.filter((row) => !row.ok).length;
process.stdout.write(`\n${rows.length - failed} passed, ${failed} failed. Local static build only, not a device result.\n`);
process.exit(failed ? 1 : 0);
