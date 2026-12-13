import { beforeEach, describe, expect, it } from "vitest";
import {
  PROCESSING_FEATURES,
  activeGrant,
  grant,
  revoke,
  revokeAll,
  revokeProfile,
  stillValid,
  subscribe,
  type GrantScope,
} from "../lib/consent/grants";

const scope = (over: Partial<GrantScope> = {}): GrantScope => ({
  profileId: "p1",
  feature: "short_stt",
  route: "/consultation",
  noticeVersion: 1,
  ...over,
});

describe("processing grants", () => {
  beforeEach(() => revokeAll());

  it("lists the processing features", () => {
    expect(PROCESSING_FEATURES).toEqual(["short_stt", "consultation_stt", "playback", "intent", "extraction", "ocr", "places_live"]);
  });

  it("returns the grant after granting", () => {
    const g = grant(scope(), () => 1000);
    expect(activeGrant("p1", "short_stt")).toBe(g);
    expect(g.grantedAt).toBe(1000);
    expect(g.profileId).toBe("p1");
    expect(g.route).toBe("/consultation");
    expect(g.noticeVersion).toBe(1);
    expect(stillValid(g)).toBe(true);
  });

  it("gives every grant a v4 UUID id", () => {
    const g = grant(scope());
    expect(g.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(grant(scope()).id).not.toBe(g.id);
  });

  it("replaces an earlier grant for the same profile and feature", () => {
    const first = grant(scope());
    const second = grant(scope());
    expect(stillValid(first)).toBe(false);
    expect(stillValid(second)).toBe(true);
    expect(activeGrant("p1", "short_stt")).toBe(second);
  });

  it("replaces the grant when the route changes", () => {
    const first = grant(scope({ route: "/consultation" }));
    const second = grant(scope({ route: "/summary" }));
    expect(stillValid(first)).toBe(false);
    expect(activeGrant("p1", "short_stt")?.route).toBe("/summary");
    expect(activeGrant("p1", "short_stt")).toBe(second);
  });

  it("replaces the grant when the notice version changes", () => {
    const first = grant(scope({ noticeVersion: 1 }));
    const second = grant(scope({ noticeVersion: 2 }));
    expect(stillValid(first)).toBe(false);
    expect(activeGrant("p1", "short_stt")?.noticeVersion).toBe(2);
    expect(stillValid(second)).toBe(true);
  });

  it("keeps grants for other features of the same profile", () => {
    const stt = grant(scope({ feature: "short_stt" }));
    grant(scope({ feature: "ocr" }));
    expect(stillValid(stt)).toBe(true);
    expect(activeGrant("p1", "short_stt")).toBe(stt);
  });

  it("revoke clears one feature for one profile", () => {
    const g = grant(scope());
    revoke("p1", "short_stt");
    expect(stillValid(g)).toBe(false);
    expect(activeGrant("p1", "short_stt")).toBeNull();
  });

  it("revokeProfile leaves other profiles' grants", () => {
    const p1 = grant(scope({ profileId: "p1" }));
    const p2 = grant(scope({ profileId: "p2" }));
    revokeProfile("p1");
    expect(stillValid(p1)).toBe(false);
    expect(activeGrant("p1", "short_stt")).toBeNull();
    expect(stillValid(p2)).toBe(true);
    expect(activeGrant("p2", "short_stt")).toBe(p2);
  });

  it("revokeAll clears every grant", () => {
    const a = grant(scope({ profileId: "p1" }));
    const b = grant(scope({ profileId: "p2", feature: "ocr" }));
    revokeAll();
    expect(stillValid(a)).toBe(false);
    expect(stillValid(b)).toBe(false);
    expect(activeGrant("p2", "ocr")).toBeNull();
  });

  it("rejects a feature outside PROCESSING_FEATURES", () => {
    // @ts-expect-error a runtime caller can still pass any string
    expect(() => grant(scope({ feature: "diagnosis" }))).toThrow();
    expect(activeGrant("p1", "short_stt")).toBeNull();
  });

  it("notifies subscribers on grant and revoke, and stops after unsubscribe", () => {
    let calls = 0;
    const unsubscribe = subscribe(() => {
      calls += 1;
    });
    grant(scope());
    expect(calls).toBe(1);
    revoke("p1", "short_stt");
    expect(calls).toBe(2);
    unsubscribe();
    grant(scope());
    revoke("p1", "short_stt");
    expect(calls).toBe(2);
  });
});
