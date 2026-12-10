// SOS safety rules (#158, AGENTS.md section 5): wording, no auto-dial, no auto-play, location only on a press,
// no storage, and the fixed 112 message untouched. Static checks over source and catalogs.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sos } from "@/lib/i18n/messages/sos";

const WEB = new URL("..", import.meta.url).pathname;
const read = (p: string) => readFileSync(join(WEB, p), "utf-8");
const sources = [
  ...readdirSync(join(WEB, "components/sos")).filter((f) => /\.tsx?$/.test(f)).map((f) => `components/sos/${f}`),
  ...readdirSync(join(WEB, "lib/sos")).map((f) => `lib/sos/${f}`),
  "components/today/slots/SosSlot.tsx",
];

describe("wording", () => {
  const FORBIDDEN = /help is (coming|on (its|the) way)|on the way|we are notifying|notifying (the )?(hospital|ambulance)|monitor|watching over|we('| wi)ll call|calling 112 for you/i;
  const text = (v: unknown): string[] => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(text) : []);

  it("no English string promises help, monitoring or a call", () => {
    for (const [key, v] of Object.entries(sos.en)) expect(text(v).join(" "), key).not.toMatch(FORBIDDEN);
  });
  it("keeps the fixed line and says Sva does not call", () => {
    expect(sos.en["sos.fixed"]).toBe("If this is an emergency, call 112 now. Sva does not call anyone for you.");
    for (const l of ["ml", "hi"] as const) expect(JSON.stringify(sos[l]["sos.fixed"])).toContain("112");
  });
  it("never uses the words the product avoids", () => {
    for (const [key, v] of Object.entries(sos.en)) expect(text(v).join(" "), key).not.toMatch(/\bmissed\b|diagnos|prescrib/i);
  });
  it("sent copy says they may not see it right away and points to 112", () => {
    expect(JSON.stringify(sos.en["sos.alert.sent"])).toContain("They may not see it right away. Call 112 for emergencies.");
  });
});

describe("source", () => {
  it("finds the SOS files", () => {
    expect(sources.length).toBeGreaterThan(8);
  });
  it("never dials: only tel: anchors for 112 and 108, no navigation or programmatic click", () => {
    for (const f of sources) {
      const s = read(f);
      expect(s, f).not.toMatch(/window\.open|location\.(href|assign|replace)\s*[=(]|\.click\(\)/);
      for (const m of s.matchAll(/tel:([^"'`\s>]*)/g)) expect(["112", "108"], f).toContain(m[1]);
    }
  });
  it("uses no web storage, console or beacon", () => {
    for (const f of sources) expect(read(f), f).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|console\.|sendBeacon/);
  });
  it("geolocation is touched in one place, once, and never watched", () => {
    const hits = sources.filter((f) => /geolocation/.test(read(f)));
    expect(hits).toEqual(["components/sos/useSos.ts"]);
    const s = read("components/sos/useSos.ts");
    expect(s.match(/getCurrentPosition\(/g)).toHaveLength(1);
    expect(s).not.toMatch(/watchPosition/);
    expect(s).toMatch(/maximumAge: 0/);
    expect(s).toMatch(/timeout: 5000/);
    // Inside requestLocation, which only the LocationChoice button calls.
    const body = s.slice(s.indexOf("const requestLocation"));
    expect(body).toMatch(/geolocation/);
    expect(s.slice(0, s.indexOf("const requestLocation"))).not.toMatch(/geolocation/);
    expect(read("components/sos/LocationChoice.tsx")).toMatch(/onClick=\{requestLocation\}/);
    for (const f of sources.filter((x) => x !== "components/sos/LocationChoice.tsx")) expect(read(f), f).not.toMatch(/requestLocation\(/);
  });
  it("read aloud starts only from a press, never on its own", () => {
    const s = read("components/sos/SosScreen.tsx");
    expect(s.match(/readAloud\.play\(/g)).toHaveLength(1);
    expect(s).toMatch(/onClick=\{\(\) => readAloud\.play\(/);
    expect(s).not.toMatch(/autoPlay/);
  });
  it("only the machine's send effect reaches the transport", () => {
    for (const f of sources.filter((x) => x !== "lib/sos/send.ts")) {
      const s = read(f);
      expect(s, f).not.toMatch(/transport\.send|setSosTransport/);
      if (f !== "components/sos/useSos.ts") expect(s, f).not.toMatch(/sendSos\(/);
    }
  });
  it("the hash only opens the confirm step", () => {
    const s = read("components/sos/Sos.tsx");
    expect(s).toMatch(/h === "#sos"\) dispatch\(\{ type: "openConfirm" \}\)/);
    expect(s).not.toMatch(/type: "confirm"[^}]*\}\);\s*\n\s*else/);
  });
});

describe("Ayu entry points", () => {
  it("an SOS word shows the urgent panel and never starts SOS", () => {
    const s = read("components/ayu/AskAyu.tsx");
    expect(s).toContain("if (isSosCommand(question)) return interrupt();");
    expect(s).not.toMatch(/holdStart|"confirm"|openConfirm/);
  });
  it("UrgentHelp keeps the fixed 112 message and its order; the SOS button comes after it", () => {
    const s = read("components/ayu/UrgentHelp.tsx");
    const at = (needle: string) => s.indexOf(needle);
    const order = ['t("today.urgent.message")', 't("today.urgent.call112")', 't("today.urgent.disclaimer")', 't("today.urgent.nothingSaved")', '<Sos variant="open" />', 't("today.urgent.back")'].map(at);
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(s).toContain('href="tel:112"');
    expect(read("lib/i18n/messages/en/today.ts")).toContain('"today.urgent.call112": "Call 112"');
  });
  it("isUrgent is not reused for SOS words", () => {
    expect(read("lib/sos/phrases.ts")).not.toMatch(/from "@\/lib\/plan\/urgent"/);
  });
});
