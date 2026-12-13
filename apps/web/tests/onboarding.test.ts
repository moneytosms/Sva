import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import { initialDraft, probeMicrophone, reduce, STEPS, validateName } from "../components/onboarding/flow";
import { openDb } from "../lib/db/idb";
import { DEFAULT_TIMEZONE, ProfileRepository } from "../lib/db/profiles";
import { MESSAGES } from "../lib/i18n/all";

const DIR = join(__dirname, "..", "components", "onboarding");
const source = (f: string) => readFileSync(join(DIR, f), "utf-8");

describe("name step", () => {
  it("needs a trimmed name of 1 to 60 characters", () => {
    expect(validateName({ name: "   " }).ok).toBe(false);
    expect(validateName({ name: "x".repeat(61) }).ok).toBe(false);
    expect(validateName({ name: "  Asha  " })).toEqual({ ok: true, displayName: "Asha" });
    expect(validateName({ name: "x".repeat(60) }).ok).toBe(true);
  });

  it("keeps the name when going back and forward", () => {
    let d = reduce(initialDraft, { type: "next" });
    d = reduce(d, { type: "next" });
    d = reduce(d, { type: "name", name: "Asha" });
    d = reduce(d, { type: "next" });
    d = reduce(d, { type: "back" });
    d = reduce(d, { type: "back" });
    d = reduce(d, { type: "back" });
    expect(d.step).toBe(0);
    expect(d.name).toBe("Asha");
    expect(reduce(d, { type: "back" }).step).toBe(0);
    for (let i = 0; i < 10; i++) d = reduce(d, { type: "next" });
    expect(d.step).toBe(STEPS.length - 1);
  });

  it("has three steps: welcome, how to start, microphone", () => {
    expect(STEPS).toEqual(["welcome", "start", "mic"]);
  });

  it("records how this run started, so going back does not offer the choice again", () => {
    expect(initialDraft.started).toBeNull();
    expect(reduce(initialDraft, { type: "started", how: "demo" }).started).toBe("demo");
    const own = reduce(initialDraft, { type: "created", id: "p1" });
    expect(own).toMatchObject({ createdId: "p1", started: "own" });
  });

  it("offers the sample data as the first-run primary button and never asks for a sign-in", () => {
    const start = source("StartStep.tsx");
    expect(start).toMatch(/button-primary[^\n]*onClick=\{onDemo\}/);
    // The own-name button on that screen is the quiet second way.
    expect(start).toMatch(/className=\{`button \$\{styles\.wide\}`\}[^\n]*onClick=\{onOwn\}/);
    for (const f of readdirSync(DIR).filter((x) => /\.tsx$/.test(x))) expect(source(f)).not.toMatch(/\/account|askAyu|signIn/);
  });

  it("has no who step and starts empty", () => {
    expect(STEPS).not.toContain("who");
    expect(initialDraft.name).toBe("");
  });

  it("setting up again renames the owner and never creates a profile", () => {
    const g = source("GuidedOnboarding.tsx");
    expect(g).toMatch(/if \(owner\)[\s\S]*renameProfile\(owner\.id/);
    expect(g).toMatch(/else \{[\s\S]*createProfile\(/);
  });
});

describe("profile creation", () => {
  it("saves a synthetic local profile and makes it active", async () => {
    const r = new ProfileRepository(await openDb(new IDBFactory()));
    const v = validateName({ name: " Asha " });
    if (!v.ok) throw new Error("invalid");
    const p = await r.create({ displayName: v.displayName, relation: "Self", locale: "ml-IN", timezone: DEFAULT_TIMEZONE });
    await r.setActive(p.id);
    expect((await r.getActive())?.id).toBe(p.id);
    expect(p.synthetic).toBe(true);
    expect(p).toMatchObject({ displayName: "Asha", relation: "Self", locale: "ml-IN" });
  });

  it("the demo skip seeds Meera, the one local profile", async () => {
    const r = new ProfileRepository(await openDb(new IDBFactory()));
    expect((await r.seedDemo()).map((p) => p.displayName).sort()).toEqual(["Meera"]);
  });
});

describe("microphone", () => {
  it("is asked for only when probeMicrophone is called, and released at once", async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop }, { stop }] }) as unknown as MediaStream);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(await probeMicrophone({ getUserMedia })).toBe(true);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(2);
  });

  it("reports a refusal or a missing microphone as false", async () => {
    expect(await probeMicrophone({ getUserMedia: async () => Promise.reject(new Error("NotAllowedError")) })).toBe(false);
    expect(await probeMicrophone(undefined)).toBe(false);
  });

  it("is requested only from a click handler, never on mount", () => {
    const files = readdirSync(DIR).filter((f) => /\.tsx?$/.test(f));
    const users = files.filter((f) => /getUserMedia|probeMicrophone/.test(source(f)) && f !== "flow.ts");
    expect(users).toEqual(["MicExplainerStep.tsx"]);
    const mic = source("MicExplainerStep.tsx");
    expect(mic).not.toMatch(/useEffect/);
    expect(mic).toMatch(/onClick=\{\(\) => void allow\(\)\}/);
  });
});

describe("guide wording", () => {
  it("has every guide string in en, ml and hi", () => {
    const keys = Object.keys(MESSAGES["en"]).filter((k) => k.startsWith("onboarding."));
    expect(keys.length).toBeGreaterThan(15);
    for (const l of ["ml", "hi"] as const) for (const k of keys) expect(MESSAGES[l][k as never]).toBeTruthy();
  });

  it("never uses localStorage or autoplay", () => {
    for (const f of readdirSync(DIR).filter((x) => /\.tsx?$/.test(x))) expect(source(f)).not.toMatch(/localStorage|sessionStorage|autoPlay/);
  });
});
