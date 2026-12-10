import { cpSync, existsSync, readFileSync, readdirSync, rmSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Must stay in sync with the Content-Security-Policy in deploy/Caddyfile, except:
// connect-src gains the API origin, and frame-ancestors is dropped (ignored in a meta tag).
const csp = (apiOrigin) =>
  `default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self' ${apiOrigin}; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`;

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return htmlFiles(p);
    return p.endsWith(".html") ? [p] : [];
  });
}

export function stage({ webOut, www, origin }) {
  if (!existsSync(join(webOut, "index.html"))) {
    throw new Error("build apps/web first with NEXT_PUBLIC_SVA_API_ORIGIN set (missing out/index.html)");
  }
  let parsed;
  try {
    parsed = new URL(origin ?? "");
  } catch {
    throw new Error("SVA_API_ORIGIN must be an https:// origin, for example https://api.example.org");
  }
  if (parsed.protocol !== "https:" || parsed.origin !== origin.replace(/\/+$/, "")) {
    throw new Error(`SVA_API_ORIGIN must be a bare https:// origin, got ${origin}`);
  }
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp(parsed.origin)}">`;
  rmSync(www, { recursive: true, force: true });
  mkdirSync(www, { recursive: true });
  cpSync(webOut, www, { recursive: true });
  rmSync(join(www, "sw.js"), { force: true });
  for (const file of htmlFiles(www)) {
    const html = readFileSync(file, "utf8");
    if (!/<head[^>]*>/.test(html)) throw new Error(`no <head> in ${file}`);
    writeFileSync(file, html.replace(/<head([^>]*)>/, (m) => `${m}${meta}`));
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  try {
    stage({ webOut: join(root, "../web/out"), www: join(root, "www"), origin: process.env.SVA_API_ORIGIN });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
