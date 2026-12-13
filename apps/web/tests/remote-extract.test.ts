import { readFileSync } from "node:fs";
import type { Proposal, TranscriptRevision } from "@sva/contracts";
import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RemoteExtractPreview, type RemoteState, visibleResult } from "@/components/consultation/RemoteExtractPreview";
import { activeGrant, grant, revokeAll } from "@/lib/consent/grants";
import { extractRequest } from "@/lib/consultation/extract";
import type { ConsultationDraft, DraftStore } from "@/lib/consultation/model";
import { checkRemote, extractRouteKey, remoteExtract } from "@/lib/consultation/remoteExtract";
import { extractLocal } from "@/lib/consultation/rules";
import { newSegment } from "@/lib/consultation/segments";
import { createT } from "@/lib/i18n/t";
import { setCurrentMode } from "@/lib/processing/mode";
import type { Session } from "@/lib/session/session";

// Drive the panel without a DOM: its one state value and the preview sheet's buttons are captured.
const ui = vi.hoisted(() => ({
  state: { kind: "idle" } as unknown,
  notNow: () => {},
  send: () => {},
}));
vi.mock("@/components/ui/Sheet", () => ({
  Sheet: ({ children }: { children: ReactNode }) => {
    const actions = (children as ReactElement[]).at(-1) as ReactElement<{ children: ReactElement<{ onClick: () => void }>[] }>;
    ui.notNow = actions.props.children[0].props.onClick;
    ui.send = actions.props.children[1].props.onClick;
    return children;
  },
}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  useState: () => [ui.state, (v: unknown) => { ui.state = v; }],
  useSyncExternalStore: (_s: unknown, get: () => unknown) => get(),
}));
vi.mock("@/components/ProfileProvider", () => ({ useProfiles: () => ({ active: { id: "a", timezone: "Asia/Kolkata" } }) }));
vi.mock("@/lib/i18n/context", () => ({ useT: () => createT("en-IN") }));

const transcript: TranscriptRevision = {
  consultationId: crypto.randomUUID(), profileId: crypto.randomUUID(), revision: 2, source: "local", locale: "en-IN",
  segments: [newSegment("Take examplamine 5 mg every day."), newSegment("Come back in two weeks.")],
};
const req = extractRequest(transcript, crypto.randomUUID(), "2026-11-30T05:00:00Z", "Asia/Kolkata");
const local = extractLocal(req).candidates;
const route = { routeId: crypto.randomUUID(), version: 3 };
const catalogueRoute = {
  ...route, capability: "extraction", label: "Example extractor", processors: [{ name: "Example AI", role: "model_provider", region: null }],
  locales: ["en-IN"], maxPayloadBytes: 65536, timeoutMs: 20000, retention: "none", training: "no", availability: "available",
};
const meta = { routeId: route.routeId, routeVersion: route.version, processingPlace: "external", processors: catalogueRoute.processors };
const routedReply = (candidates: Proposal[], revision = req.revision) => ({
  response: { schemaVersion: "1.0", requestId: crypto.randomUUID(), revision, mode: "llm", candidates, warnings: [] },
  meta,
});
const extractionGrant = () => grant({ profileId: "a", feature: "extraction", route: extractRouteKey(route), noticeVersion: 1 });
const signal = new AbortController().signal;
const respond = (body: unknown, status = 200) => vi.fn<typeof fetch>(async () => Response.json(body, { status }));
// A copy of a sound local proposal whose quote no longer matches the local words.
const forged = (): Proposal => {
  const p = structuredClone(local[0]);
  if (p.kind !== "medication" || !p.name.evidence) throw new Error("fixture");
  p.id = crypto.randomUUID();
  p.name.evidence = { ...p.name.evidence, quote: "x".repeat(Array.from(p.name.evidence.quote).length) };
  return p;
};

const network = vi.fn<typeof fetch>();
beforeEach(() => {
  network.mockReset();
  vi.stubGlobal("fetch", network);
});
afterEach(() => {
  revokeAll();
  vi.unstubAllGlobals();
  setCurrentMode("connected");
  ui.state = { kind: "idle" };
});

const draft = { id: transcript.consultationId, profileId: "a", latestRevision: 2, locale: "en-IN", createdAt: "2026-11-30T05:00:00Z" } as unknown as ConsultationDraft;
const store = { revisions: async () => [transcript] } as unknown as DraftStore;
const session = { id: "s", profileId: "a", signal } as unknown as Session;
const panel = () => renderToStaticMarkup(createElement(RemoteExtractPreview, { store, draft, profileId: "a", session, isCurrent: () => true }));

describe("remote extraction client", () => {
  it("sends nothing without a current grant for this route version", async () => {
    const send = respond(routedReply(local));
    const replaced = extractionGrant();
    extractionGrant();
    for (const g of [null, replaced, grant({ profileId: "a", feature: "intent", route: extractRouteKey(route), noticeVersion: 1 })]) {
      expect(await remoteExtract(req, g, route, signal, send)).toEqual({ kind: "no_grant" });
    }
    expect(await remoteExtract(req, extractionGrant(), { ...route, version: 4 }, signal, send)).toEqual({ kind: "no_grant" });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends the request with its binding and keeps proposals whose evidence matches the local text", async () => {
    const g = extractionGrant();
    const send = respond(routedReply(local));
    const out = await remoteExtract(req, g, route, signal, send);
    expect(out).toEqual({ kind: "ok", proposals: local, dropped: 0, processors: ["Example AI"] });
    const [url, init] = send.mock.calls[0];
    expect(url).toBe("/api/extract/routed");
    const body = JSON.parse(String(init?.body));
    expect(body.binding).toEqual({ grantId: g.id, feature: "extraction", noticeVersion: 1, routeId: route.routeId, routeVersion: 3 });
    expect(Object.keys(body)).toEqual(["request", "binding"]);
  });

  it("does not show a remote proposal whose quote is not in the local text", async () => {
    const out = await remoteExtract(req, extractionGrant(), route, signal, respond(routedReply([...local, forged()])));
    expect(out).toMatchObject({ kind: "ok", dropped: 1 });
    expect(out.kind === "ok" && out.proposals.map((p) => p.id)).toEqual(local.map((p) => p.id));
    // A value that is not inside its own quote is invented, even when the quote matches.
    const invented = structuredClone(local[0]);
    if (invented.kind === "medication" && invented.name.value) invented.name.value = "Otherexample";
    expect(checkRemote(req, [invented]).dropped).toBe(1);
    // A reply for another revision or route is refused whole.
    expect(await remoteExtract(req, extractionGrant(), route, signal, respond(routedReply(local, 1)))).toEqual({ kind: "failed" });
  });

  it("drops results when the grant is revoked in flight", async () => {
    let release: () => void = () => {};
    const send = vi.fn<typeof fetch>((_u, init) => new Promise((resolve, reject) => {
      release = () => resolve(Response.json(routedReply(local)));
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    }));
    const pending = remoteExtract(req, extractionGrant(), route, signal, send);
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    revokeAll();
    release();
    expect(await pending).toEqual({ kind: "revoked" });
    // A result already on screen disappears once its grant is gone or replaced, or the transcript changes.
    const g = extractionGrant();
    const shown: RemoteState = { kind: "result", grantId: g.id, revision: 2, local, remote: local, dropped: 0, processors: ["Example AI"] };
    expect(visibleResult(shown, g, 2)).toBe(shown);
    expect(visibleResult(shown, null, 2)).toBeNull();
    expect(visibleResult(shown, extractionGrant(), 2)).toBeNull();
    expect(visibleResult(shown, g, 3)).toBeNull();
  });

  it("returns proposals only: never verified, active or written", async () => {
    const out = await remoteExtract(req, extractionGrant(), route, signal, respond(routedReply(local)));
    for (const p of out.kind === "ok" ? out.proposals : []) {
      expect(p).not.toHaveProperty("state");
      expect(p).not.toHaveProperty("verification");
    }
    for (const file of ["../lib/consultation/remoteExtract.ts", "../components/consultation/RemoteExtractPreview.tsx"]) {
      const src = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(src).not.toMatch(/\bcommit\(|applyMedication|addRevision|verif(y|ied)\s*:|lib\/db/);
    }
  });
});

describe("visit panel", () => {
  it("is hidden without an extraction grant", () => {
    expect(panel()).toBe("");
  });

  it("previews destination, processors and the exact text, with no request before Send", () => {
    extractionGrant();
    expect(panel()).toContain("Preview what would be sent");
    ui.state = { kind: "preview", revision: transcript, route: catalogueRoute };
    const out = panel();
    expect(out).toContain("External provider");
    expect(out).toContain("Example AI");
    for (const s of transcript.segments) expect(out).toContain(s.text);
    expect(out).toContain("Not now");
    expect(network).not.toHaveBeenCalled();
  });

  it("Not now sends nothing and leaves the review untouched", () => {
    extractionGrant();
    ui.state = { kind: "preview", revision: transcript, route: catalogueRoute };
    panel();
    ui.notNow();
    expect(ui.state).toEqual({ kind: "idle" });
    expect(network).not.toHaveBeenCalled();
    const workspace = readFileSync(new URL("../components/consultation/ConsultationWorkspace.tsx", import.meta.url), "utf8");
    expect(workspace.match(/<RemoteExtractPreview /g)).toHaveLength(1);
  });

  it("Send asks the routed endpoint and shows outside proposals beside the device's, marked unverified", async () => {
    const g = extractionGrant();
    network.mockImplementation(async () => Response.json(routedReply([...local, forged()])));
    ui.state = { kind: "preview", revision: transcript, route: catalogueRoute };
    panel();
    ui.send();
    await vi.waitFor(() => expect((ui.state as RemoteState).kind).toBe("result"));
    expect(network.mock.calls.map(([u]) => u)).toEqual(["/api/extract/routed"]);
    expect(ui.state).toMatchObject({ grantId: g.id, revision: 2, dropped: 1 });
    const out = panel();
    expect(out).toContain("On this device");
    expect(out).toContain("From Example AI");
    expect(out).toContain("Not verified");
    expect(out).toContain("1 outside suggestion did not match");
    revokeAll();
    expect(activeGrant("a", "extraction")).toBeNull();
    expect(panel()).toBe("");
  });
});
