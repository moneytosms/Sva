import { readFileSync } from "node:fs";
import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { askRouted, routeOfGrant } from "@/lib/ayu/routedAsk";
import { intentRouteKey } from "@/lib/ayu/routedIntent";
import { activeGrant, grant, revokeAll } from "@/lib/consent/grants";
import { createT } from "@/lib/i18n/t";
import { setCurrentMode } from "@/lib/processing/mode";
import { ProcessingConsentSection } from "@/components/settings/ProcessingConsentSection";

// Drive the Settings section without a DOM or network: the two availability states
// stand in for the finished status and catalogue requests.
const ui = vi.hoisted(() => ({
  preview: undefined as unknown,
  routes: [] as unknown[],
  switches: [] as Array<(selected: boolean) => void>,
  allow: () => {},
}));
vi.mock("@/components/ui/Switch", () => ({
  Switch: ({ children, onChange }: { children: ReactNode; onChange: (v: boolean) => void }) => {
    ui.switches.push(onChange);
    return children;
  },
}));
vi.mock("@/components/ui/Sheet", () => ({
  Sheet: ({ children }: { children: ReactNode }) => {
    const actions = (children as ReactElement[]).at(-1) as ReactElement<{ children: ReactElement<{ onClick: () => void }>[] }>;
    ui.allow = actions.props.children[1].props.onClick;
    return children;
  },
}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  useState: (init: unknown) => init === undefined ? [ui.preview, (v: unknown) => { ui.preview = v; }]
    : init === null ? [{ speech: false, ocr: false }, () => {}]
      : init === false ? [ui.routes, () => {}]
        : [typeof init === "function" ? (init as () => unknown)() : init, () => {}],
  useEffect: () => {},
}));
vi.mock("@/components/ProfileProvider", () => ({
  useProfiles: () => ({ active: { id: "a", displayName: "Example" } }),
  useSession: () => ({ id: "session", profileId: "a", signal: new AbortController().signal }),
}));
vi.mock("@/lib/i18n/context", () => ({ useT: () => createT("en-IN") }));

const route = { routeId: crypto.randomUUID(), version: 2 };
const catalogueRoute = {
  ...route, capability: "intent", label: "Example brain",
  processors: [{ name: "Example AI", role: "model_provider", region: "IN" }, { name: "Example Cloud", role: "upstream", region: null }],
  locales: ["en-IN"], maxPayloadBytes: 4096, timeoutMs: 10000, retention: "none", training: "no", availability: "available",
};
const meta = {
  routeId: route.routeId, routeVersion: route.version, processingPlace: "external",
  processors: [{ name: "Example AI", role: "model_provider", region: null }],
};
const reply = (result: object) => ({ requestId: crypto.randomUUID(), schemaVersion: "1.0", result });
const today = reply({ intent: "QUERY_TODAY", slots: {}, clarification: null });
const intentGrant = () => grant({ profileId: "a", feature: "intent", route: intentRouteKey(route), noticeVersion: 1 });
const signal = new AbortController().signal;
const respond = (body: unknown, status = 200) => vi.fn<typeof fetch>(async () => Response.json(body, { status }));
const src = readFileSync(new URL("../components/ayu/AskAyu.tsx", import.meta.url), "utf8");
const t = createT("en-IN");

afterEach(() => {
  revokeAll();
  setCurrentMode("connected");
  ui.preview = undefined;
  ui.routes = [];
});

describe("asking Ayu through an approved route", () => {
  it("with no grant uses the local path and never calls the routed endpoint", async () => {
    expect(activeGrant("a", "intent")).toBeNull();
    // The call site only reaches askRouted with a grant; otherwise the existing local path asks.
    expect(src).toContain('const intentGrant = localOnce ? null : activeGrant(active.id, "intent");');
    expect(src).toContain("const routed = intentGrant ? await askRouted(");
    expect(src).toContain('routed && routed.kind !== "no_grant"');
    // A replaced or unreadable grant is no grant: nothing is sent.
    const send = respond({ response: today, meta });
    const replaced = intentGrant();
    intentGrant();
    for (const g of [replaced, { ...intentGrant(), route: "broken" }]) {
      expect(await askRouted("what are my medicines today", "en-IN", crypto.randomUUID(), g, signal, send)).toEqual({ kind: "no_grant" });
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("with a grant asks the routed endpoint and returns the processors for the receipt", async () => {
    const send = respond({ response: today, meta });
    const out = await askRouted("what are my medicines today", "en-IN", crypto.randomUUID(), intentGrant(), signal, send);
    expect(out).toEqual({ kind: "result", result: today.result, processors: ["Example AI"] });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBe("/api/intent/routed");
    expect(t("ayu.panel.routed.place", { names: "Example AI" })).toBe("External provider: Example AI");
    // The receipt renders on every answer that carries external processors.
    expect(src).toContain("step.external && step.external.length > 0");
    expect(src).toContain('t("ayu.panel.routed.place", { names: step.external.join(", ") })');
  });

  it("shows no outside name when Sva's server answered a safety case itself", async () => {
    const local = { processingPlace: "sva_server", processors: [] };
    const dose = reply({ intent: "UNSUPPORTED", slots: { reason: "dose_change" }, clarification: null });
    const out = await askRouted("can I double my dose", "en-IN", crypto.randomUUID(), intentGrant(), signal, respond({ response: dose, meta: local }));
    expect(out).toMatchObject({ kind: "result", processors: [] });
  });

  it("reports a failure with a choice and never answers locally on its own", async () => {
    for (const send of [respond({ error: { code: "x" } }, 503), vi.fn<typeof fetch>(async () => { throw new TypeError("offline"); })]) {
      const out = await askRouted("what are my medicines today", "en-IN", crypto.randomUUID(), intentGrant(), signal, send);
      expect(out).toEqual({ kind: "external_failed" });
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls.every(([url]) => url === "/api/intent/routed")).toBe(true);
    }
    expect(src).toContain('if (routed?.kind === "external_failed") {');
    expect(src).toContain('if (live()) setStep({ kind: "routedFailed"');
    // Ask again keeps the outside service; the local answer needs its own press.
    expect(src).toContain("onClick={() => void run(step.asked)}");
    expect(src).toContain("localNext.current = true;");
    expect(src).toMatch(/const localOnce = localNext\.current;\s+localNext\.current = false;/);
    expect(t("ayu.panel.routed.retry")).toBe("Ask again");
    expect(t("ayu.panel.routed.local")).toBe("Use Sva without it");
    expect(t("ayu.panel.routed.failed")).toContain("did not answer");
  });

  it("drops a reply that arrives after the grant is turned off", async () => {
    let release: () => void = () => {};
    const send = vi.fn<typeof fetch>((_u, init) => new Promise((resolve, reject) => {
      release = () => resolve(Response.json({ response: today, meta }));
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    }));
    const pending = askRouted("what are my medicines today", "en-IN", crypto.randomUUID(), intentGrant(), signal, send);
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    revokeAll();
    release();
    expect(await pending).toEqual({ kind: "external_failed" });
  });

  it("shows the fixed 112 message before any routed call", async () => {
    const send = respond({ response: today, meta });
    expect(await askRouted("chest pain, can't breathe", "en-IN", crypto.randomUUID(), intentGrant(), signal, send)).toEqual({ kind: "urgent" });
    expect(send).not.toHaveBeenCalled();
    // The client urgent check in run() still comes before the routed call.
    expect(src.indexOf("isUrgent(checked.text)) return interrupt")).toBeGreaterThan(-1);
    expect(src.indexOf("isUrgent(checked.text)) return interrupt")).toBeLessThan(src.indexOf("await askRouted("));
    // A server urgent result also interrupts.
    const urgent = reply({ intent: "URGENT_HELP", slots: {}, clarification: null });
    const local = { processingPlace: "sva_server", processors: [] };
    expect(await askRouted("help me", "en-IN", crypto.randomUUID(), intentGrant(), signal, respond({ response: urgent, meta: local })))
      .toEqual({ kind: "urgent" });
  });

  it("never sends an off-topic question out", async () => {
    const send = respond({ response: today, meta });
    const out = await askRouted("tell me a joke", "en-IN", crypto.randomUUID(), intentGrant(), signal, send);
    expect(out).toMatchObject({ kind: "result", processors: [] });
    expect(send).not.toHaveBeenCalled();
  });

  it("reads the route back from a grant", () => {
    expect(routeOfGrant(intentGrant())).toEqual(route);
    expect(routeOfGrant({ ...intentGrant(), route: "nope" })).toBeNull();
    expect(routeOfGrant({ ...intentGrant(), route: `${route.routeId}@0` })).toBeNull();
  });
});

describe("Settings intent row", () => {
  const html = () => {
    ui.switches = [];
    return renderToStaticMarkup(createElement(ProcessingConsentSection));
  };

  it("lists each available intent route with processors, retention and training", () => {
    ui.routes = [catalogueRoute];
    const out = html();
    expect(out).toContain("Ayu&#x27;s answers: Example brain");
    expect(out).toContain("Example AI (IN), Example Cloud");
    expect(out).toContain("The provider keeps no copy.");
    expect(out).toContain("Not used to train models.");
    expect(out).toContain("The words of your question");
  });

  it("shows no row when no route is available", () => {
    ui.routes = [];
    expect(html()).toBe("");
  });

  it("grants only the chosen route version after Allow, and turning off revokes it", () => {
    ui.routes = [catalogueRoute];
    html();
    ui.switches[0](true);
    expect(activeGrant("a", "intent")).toBeNull();
    html();
    ui.allow();
    const g = activeGrant("a", "intent");
    expect(g?.route).toBe(intentRouteKey(route));
    expect(g && routeOfGrant(g)).toEqual(route);
    ui.preview = undefined;
    html();
    ui.switches[0](false);
    expect(activeGrant("a", "intent")).toBeNull();
  });

  it("lists a batch visit-recording route with its deletion note, granted as consultation_stt for that version", () => {
    ui.routes = [{ ...catalogueRoute, capability: "stt_long", label: "Example batch", retention: "temporary" }];
    const out = html();
    expect(out).toContain("Visit recordings for a cloud transcript: Example batch");
    expect(out).toContain("The visit recording you preview");
    expect(out).toContain("may not let Sva cancel or delete a job");
    ui.switches[0](true);
    html();
    ui.allow();
    expect(activeGrant("a", "consultation_stt")?.route).toBe(intentRouteKey(route));
  });
});
