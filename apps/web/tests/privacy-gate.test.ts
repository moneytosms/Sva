// #33 privacy gate, updated for the static export (#104). Headers, CSP and /api
// routing belong to the edge (Caddy, #105), so this file checks what the client
// code can do: the service worker never handles /api, client code never uses
// localStorage/sessionStorage/cookies or console logging, browser API calls go
// through apiUrl(), and the built client references no third-party host it could fetch from.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { API_PATHS } from "../lib/platform/api";

const WEB = fileURLToPath(new URL("..", import.meta.url));
const ORIGIN = "http://localhost:3000";

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p, ext) : ext.test(n) ? [p] : [];
  });
}

describe("service worker never handles /api", () => {
  function worker() {
    const handlers = new Map<string, (e: unknown) => void>();
    const caches = { keys: vi.fn(async () => []), open: vi.fn(), delete: vi.fn(), match: vi.fn() };
    const fetch = vi.fn();
    const scope = { location: new URL(`${ORIGIN}/`), clients: { claim: vi.fn() }, skipWaiting: vi.fn(), addEventListener: (t: string, h: (e: unknown) => void) => handlers.set(t, h) };
    runInNewContext(readFileSync(join(WEB, "public/sw.js"), "utf-8"), { self: scope, URL, Request, Response, TextEncoder, crypto, caches, fetch });
    const dispatch = (request: Request, navigate = false) => {
      if (navigate) Object.defineProperty(request, "mode", { value: "navigate" });
      const respondWith = vi.fn();
      handlers.get("fetch")!({ request, respondWith, waitUntil: vi.fn() });
      return respondWith;
    };
    return { dispatch, caches, fetch };
  }

  it("passes every speech API path through untouched for GET, POST, query strings and navigations", () => {
    const w = worker();
    for (const api of API_PATHS) {
      for (const path of [api, `${api}?x=1`, `${api}/`]) {
        expect(w.dispatch(new Request(`${ORIGIN}${path}`)), path).not.toHaveBeenCalled();
        expect(w.dispatch(new Request(`${ORIGIN}${path}`, { method: "POST", body: "{}" })), path).not.toHaveBeenCalled();
        expect(w.dispatch(new Request(`${ORIGIN}${path}`), true), path).not.toHaveBeenCalled();
      }
    }
    for (const path of ["/audio/ayu/welcome-en-IN.wav", "/consultation", "/summary", "/appointments"])
      expect(w.dispatch(new Request(`${ORIGIN}${path}`)), path).not.toHaveBeenCalled();
    expect(w.caches.open).not.toHaveBeenCalled();
    expect(w.fetch).not.toHaveBeenCalled();
    // The harness does see the static assets the worker is meant to serve.
    expect(w.dispatch(new Request(`${ORIGIN}/_next/static/chunks/main.js`))).toHaveBeenCalledOnce();
  });
});

const SOURCES = ["app", "components", "lib"].flatMap((d) => files(join(WEB, d), /\.(ts|tsx|js|mjs)$/)).map((p) => relative(WEB, p).replaceAll("\\", "/"));
const scan = (re: RegExp) =>
  SOURCES.flatMap((f) =>
    readFileSync(join(WEB, f), "utf-8")
      .split("\n")
      .flatMap((line, i) => (re.test(line) && !/^\s*(\/\/|\*)/.test(line) ? [`${f}:${i + 1}`] : [])),
  );

describe("client storage and logging", () => {
  it("never touches localStorage, sessionStorage or document.cookie (allowlist: none)", () => {
    expect(SOURCES.length).toBeGreaterThan(50);
    expect(scan(/\b(localStorage|sessionStorage)\b|document\.cookie|cookieStore/)).toEqual([]);
  });

  it("never logs to the console and never writes Cache Storage outside the service worker", () => {
    expect(scan(/\bconsole\.(log|info|debug|warn|error|trace|dir|table)\b/)).toEqual([]);
    // lib/voice/packs.ts alone stores public, hash-checked speech model files (#298); never records or /api responses.
    expect(scan(/\bcaches\.(open|put|match|keys|delete)\b/).filter((hit) => !hit.startsWith("lib/voice/packs.ts:"))).toEqual([]);
    expect(readFileSync(join(WEB, "lib/voice/packs.ts"), "utf-8")).toContain('url: z.string().startsWith("/speech/")');
  });

  it("fetches only same-origin paths from the browser", () => {
    expect(scan(/fetch\(\s*["'`]https?:/)).toEqual([]);
    expect(scan(/sendBeacon|new WebSocket|new EventSource/)).toEqual([]);
  });

  it("keeps the build-time API origin and showcase flag confined to their own modules", () => {
    const variables = [
      [/NEXT_PUBLIC_SVA_API_ORIGIN\b/, "lib/platform/api.ts:"],
      [/NEXT_PUBLIC_SVA_SHOWCASE\b/, "lib/showcase/flag.ts:"],
    ] as const;
    for (const [token, file] of variables) {
      const hits = scan(token);
      expect(hits).toHaveLength(1);
      expect(hits[0]?.startsWith(file)).toBe(true);
    }
    expect(scan(/NEXT_PUBLIC_(?!SVA_API_ORIGIN\b|SVA_SHOWCASE\b)/)).toEqual([]);
  });
});

describe("browser code runs zod without eval", () => {
  it("keeps zod jitless so no 'unsafe-eval' is needed", () => {
    // Zod must skip its `new Function` probe in the browser or every parse reports a violation.
    expect(readFileSync(join(WEB, "lib/zodConfig.ts"), "utf-8")).toMatch(/z\.config\(\{ jitless: true \}\)/);
    for (const f of ["components/ProfileProvider.tsx", "components/shell/AppShell.tsx"])
      expect(readFileSync(join(WEB, f), "utf-8").split(/\r?\n/).find((l) => l.startsWith("import ")), f).toBe('import "@/lib/zodConfig";');
  });
});

// Hosts that appear in the built client only as string constants, never as a request target.
const HOST_ALLOWLIST: Record<string, string> = {
  "www.w3.org": "XML namespace URIs (SVG, XHTML, MathML) in React DOM",
  "nextjs.org": "documentation links inside Next.js error messages",
  "react.dev": "documentation links inside React error messages",
  "github.com": "core-js polyfill license string",
  "json-schema.org": "zod JSON Schema $schema identifiers",
  "web.dev": "documentation link inside onnxruntime-web crossOriginIsolated warning",
  "capacitorjs.com": "documentation link inside @capacitor/camera PWA elements error message",
  "wa.me": "user-opened WhatsApp share link built in lib/platform/share.ts; nothing is fetched (ADR 0010)",
  "www.google.com": "user-opened Google Maps directions link built in lib/civic/maps.ts after a destination preview; nothing is fetched (same rule as wa.me)",
  "maps.google.com":"user-sent SOS location link built in lib/emergency/sosMessage.ts, only after the person chooses to share location; nothing is fetched",
  "t.me": "user-opened Telegram share link built in lib/blood/compose.ts; nothing is fetched (ADR 0010)",
  a: "core-js URL feature-detection with a dummy base",
  x: "URL parsing with a dummy base",
  n: "Next.js server-side dummy base for new URL()",
};
// Exact reviewed destinations for user-opened checklist citations. This does
// not authorize another page on the same host, a fetch, or an embedded asset.
const CITATION_URLS = new Set([
  "https://sgrh.com/en/admission-documents",
  "https://www.starhealth.in/claims/",
  "https://sha.kerala.gov.in/wp-content/uploads/2021/06/TPA-final-volume-2SU-final.pdf",
  "https://nha.gov.in/img/resources/English_FAQs_related_to_the_benefits_for_senior_citizens.pdf",
]);

// Exact reviewed destinations for the Kerala directory. Only the directory
// route can use these in anchors, and opening one requires a user action.
const PLACES_SOURCE_URLS = new Set([
  "https://dhs.kerala.gov.in/wp-content/uploads/2025/10/DH.pdf",
  "https://dhs.kerala.gov.in/wp-content/uploads/2025/10/GH.pdf",
  "https://www.ksacs.kerala.gov.in/wp-content/uploads/2020/11/List-of-Government-Blood-Centers.pdf",
  "https://gmctcr.kerala.gov.in/content?cid=31",
]);

// Exact reviewed official handoff buttons for the directory categories
// (lib/civic/categories/{bloodCentre,pharmacy,diagnosticLab}.ts). They are
// string constants rendered only as user-pressed anchors with
// rel="noopener noreferrer" on the directory route; nothing is fetched or embedded.
const PLACES_HANDOFF_URLS = new Set([
  "https://eraktkosh.mohfw.gov.in/",
  "https://ksacs.kerala.gov.in/en/blood-transfusion-services/",
  "https://janaushadhi.gov.in/locate-kendra",
  "https://nabl-india.org/lab-accreditation-rds/",
]);

// Exact reviewed destinations for the blood hub pointer cards (lib/blood/pointers.ts).
// Only the blood route can use these in anchors, and opening one requires a user action.
const BLOOD_POINTER_URLS = new Set([
  "https://keralapolice.gov.in/pol-blood",
  "https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/stockAvailability.cnt",
]);

// Exact civic citations reviewed in docs/guides-sources.md, plus the 1930 portal.
const SCHEME_SOURCE_URLS = new Set([
  "https://aiimsbhubaneswar.nic.in/schemes/ayushman-bharat-pm-jay/",
  "https://arogyakeralam.gov.in/esanjeevanikerala/",
  "https://sha.kerala.gov.in/?lang=en",
  "https://sha.kerala.gov.in/?page_id=110&lang=en",
  "https://sha.kerala.gov.in/?page_id=742&lang=en",
  "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/jan/doc202513480101.pdf",
  "https://www.onmanorama.com/news/kerala/2025/06/17/kerala-halts-vay-vandana-yojana.html",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1809569&reg=1&lang=1",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1830743&reg=1&lang=1",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2082288&reg=1&lang=1",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2116209&reg=1&lang=1",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2330009&reg=1&lang=1",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2346163&reg=1&lang=1",
]);

const SCAM_SOURCE_URLS = new Set([
  "https://clinicalestablishments.mohfw.gov.in/sites/default/files/2022-07/1491_1.pdf",
  "https://thesouthfirst.com/keralam/kerala-police-warns-public-against-rising-blood-donation-scams/",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2082288&reg=1&lang=1",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2347847&reg=1&lang=1",
  "https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2082761&reg=1&lang=1",
  "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=53185",
  "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=57244",
]);

const REPORT_SOURCE_URLS = new Set([
  "https://cybercrime.gov.in",
  "https://the420.in/cybercrime-helpline-1930-report-fraud-money-recovery-india/",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1814120&reg=1&lang=1",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2287674&reg=1&lang=1",
  "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2347847&reg=1&lang=1",
  "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=57244",
]);

// The shared guide bundle carries these references without rendering them on a civic route.
const BUNDLED_GUIDE_URLS = new Set([
  "https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/eraktkoshfaq.cnt",
]);

const citationUrl = (url: string) => url.replaceAll("&amp;", "&");

const disregardCitationAnchors = (html: string, allowed: ReadonlySet<string>) => html.replace(/<a\s[^<>]*>/gi, (tag) => {
  const href = tag.match(/\shref="([^"]+)"/i);
  const rel = tag.match(/\srel="([^"]+)"/i)?.[1].split(/\s+/) ?? [];
  if (!href || !allowed.has(citationUrl(href[1])) || !rel.includes("noopener") || !rel.includes("noreferrer")) return tag;
  return tag.replace(href[0], "");
});

it("permits only exact reviewed directory citations in user-opened anchors", () => {
  const url = "https://dhs.kerala.gov.in/wp-content/uploads/2025/10/DH.pdf";
  const anchor = `<a href="${url}" target="_blank" rel="noopener noreferrer">Source</a>`;
  expect(disregardCitationAnchors(anchor, PLACES_SOURCE_URLS)).not.toContain("href=");
  const blocked = [
    anchor.replace(url, `${url}?other=1`),
    anchor.replace("noopener noreferrer", "noopener"),
    `<img src="${url}">`,
    `<link rel="prefetch" href="${url}">`,
  ];
  for (const markup of blocked) expect(disregardCitationAnchors(markup, PLACES_SOURCE_URLS)).toBe(markup);
});

const OUT = join(WEB, "out");
const STATIC = join(OUT, "_next/static");
const CITATIONS_BY_PAGE = new Map([
  [join(OUT, "checklists", "index.html"), CITATION_URLS],
  [join(OUT, "help", "places", "index.html"), new Set([...PLACES_SOURCE_URLS, ...PLACES_HANDOFF_URLS])],
  [join(OUT, "help", "schemes", "index.html"), SCHEME_SOURCE_URLS],
  [join(OUT, "help", "scam", "index.html"), SCAM_SOURCE_URLS],
  [join(OUT, "help", "1930", "index.html"), REPORT_SOURCE_URLS],
  [join(OUT, "blood", "index.html"), BLOOD_POINTER_URLS],
  [join(OUT, "blood", "ask", "index.html"), BLOOD_POINTER_URLS],
]);
const CITATION_LITERALS = new Set([...CITATIONS_BY_PAGE.values()].flatMap((urls) => [...urls]).concat([...BUNDLED_GUIDE_URLS]));

it("permits a scheme citation with HTML-encoded query parameters on the scheme page only", () => {
  const url = "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2116209&amp;reg=1&amp;lang=1";
  const anchor = `<a href="${url}" target="_blank" rel="noopener noreferrer">Source</a>`;
  expect(disregardCitationAnchors(anchor, SCHEME_SOURCE_URLS)).not.toContain("href=");
  expect(disregardCitationAnchors(anchor, REPORT_SOURCE_URLS)).toBe(anchor);
  const blocked = [
    anchor.replace("2116209", "2116210"),
    anchor.replace("noopener noreferrer", "noopener"),
    `<iframe src="${url}"></iframe>`,
    `<link rel="prefetch" href="${url}">`,
  ];
  for (const markup of blocked) expect(disregardCitationAnchors(markup, SCHEME_SOURCE_URLS)).toBe(markup);
});

// Skipped with a visible title until `npm run build` has produced apps/web/out.
// CI sets SVA_PRIVACY_REQUIRE_OUT=1 after its build so a missing export fails instead of skipping.
const REQUIRE_OUT = process.env.SVA_PRIVACY_REQUIRE_OUT === "1";
describe.skipIf(!existsSync(OUT) && !REQUIRE_OUT)("built client (static export in apps/web/out; skipped when out/ is missing)", () => {
  // skipIf still runs this body to collect tests, so guard the scan for runs before a build (CI tests before it builds).
  const built = existsSync(OUT) ? [...files(STATIC, /\.(js|css)$/), ...files(OUT, /\.html$/)] : [];

  it("contains no request to a third-party host", () => {
    expect(built.length).toBeGreaterThan(0);
    const hosts = new Map<string, string>();
    for (const f of built) {
      const text = readFileSync(f, "utf-8");
      for (const [, url, host] of text.matchAll(/(https?:\/\/([A-Za-z0-9.-]+)[^"'\s\\<>`]*?)(?=["'\s\\<>`]|$)/g)) {
        if (!CITATION_LITERALS.has(citationUrl(url))) hosts.set(host, relative(WEB, f));
      }
    }
    expect([...hosts.keys()].filter((h) => !(h in HOST_ALLOWLIST))).toEqual([]);
    for (const f of built) {
      const text = readFileSync(f, "utf-8");
      const allowed = CITATIONS_BY_PAGE.get(f);
      const references = allowed ? disregardCitationAnchors(text, allowed) : text;
      expect(references, f).not.toMatch(/(src|href)=["']?(https?:)?\/\/[^"'\s>]/);
      expect(text, f).not.toMatch(/url\(\s*["']?(https?:)?\/\//);
      expect(text, f).not.toMatch(/@import\s+(url\()?["']?(https?:)?\/\//);
      expect(text, f).not.toMatch(/fetch\(\s*["'`]https?:/);
    }
  });
});
