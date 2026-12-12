import { createDb } from "@sva/db";
import { PlacesSearchResponse } from "@sva/contracts";
import { Hono } from "hono";
import { afterAll, describe, expect, it, vi } from "vitest";
import type { AppEnv } from "../src/app";
import { createPlacesClient, PLACES_TIMEOUT_MS, PlacesUnavailable, type PlacesClient } from "../src/clients/places";
import { loadEnv } from "../src/env";
import { AppError, errorResponse } from "../src/errors";
import { createLogger } from "../src/log";
import { placesRoutes, type PlacesEnv } from "../src/routes/places";
import { DEAD_DB_URL, testApp } from "./helpers/app";

const FAKE_KEY = "test-google-places-api-key-000001";
const BASE_MASK = "places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri";

interface CapturedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function fakeFetch(reply: unknown, status = 200): {
  calls: CapturedCall[];
  fetch: typeof fetch;
} {
  const calls: CapturedCall[] = [];
  const fn: typeof fetch = async (input, init) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((v, k) => {
      headers[k.toLowerCase()] = v;
    });
    const rawBody = typeof init?.body === "string" ? init.body : "{}";
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: JSON.parse(rawBody) as Record<string, unknown>,
    });
    return new Response(typeof reply === "string" ? reply : JSON.stringify(reply), {
      status,
      headers: { "content-type": "application/json" },
    });
  };
  return { calls, fetch: fn };
}

function mountPlacesApp(opts: {
  client?: PlacesClient;
  env?: () => PlacesEnv;
  now?: () => number;
}) {
  const lines: string[] = [];
  const handle = createDb(DEAD_DB_URL, { max: 1 });
  const logger = createLogger((l) => lines.push(l), "debug");
  const app = new Hono<AppEnv>();
  app.use("*", async (c, next) => {
    const requestId = crypto.randomUUID();
    c.set("requestId", requestId);
    await next();
    c.header("X-Request-Id", requestId);
    c.header("Cache-Control", "no-store");
    logger.info("request", { requestId, route: `${c.req.method} ${c.req.path}`, status: c.res.status });
  });
  app.onError((err, c) => {
    const requestId = c.get("requestId") ?? crypto.randomUUID();
    if (!(err instanceof AppError) || err.status >= 500) {
      logger.error("request failed", {
        requestId,
        route: `${c.req.method} ${c.req.path}`,
        meta: { code: err instanceof AppError ? err.code : "INTERNAL_ERROR", errorName: err.name },
      });
    }
    return errorResponse(c, err, requestId);
  });
  app.route(
    "/api/v1",
    placesRoutes({ db: handle.db, logger, secret: "test-secret" }, opts.client, {
      env: opts.env,
      now: opts.now,
    }),
  );
  return { app, lines, close: handle.close };
}

describe("createPlacesClient", () => {
  it("sends minimal nearby request and exact field mask for non-toilet categories", async () => {
    const mock = fakeFetch({
      places: [
        {
          id: "place-hosp-1",
          displayName: { text: "General Hospital Ernakulam", languageCode: "en" },
          formattedAddress: "Hospital Road, Ernakulam",
          location: { latitude: 9.97, longitude: 76.28 },
          googleMapsUri: "https://maps.google.com/?cid=101",
        },
      ],
    });
    const client = createPlacesClient(FAKE_KEY, mock.fetch);
    const res = await client.search({ category: "district_hospital", near: { lat: 9.93, lng: 76.26 }, locality: null });

    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0]!;
    expect(call.url).toBe("https://places.googleapis.com/v1/places:searchNearby");
    expect(call.method).toBe("POST");
    expect(call.headers["x-goog-api-key"]).toBe(FAKE_KEY);
    expect(call.headers["x-goog-fieldmask"]).toBe(BASE_MASK);
    expect(call.headers.cookie).toBeUndefined();
    expect(Object.keys(call.body).sort()).toEqual(["includedTypes", "locationRestriction", "maxResultCount"]);
    expect(call.body).toEqual({
      includedTypes: ["hospital"],
      maxResultCount: 10,
      locationRestriction: {
        circle: {
          center: { latitude: 9.93, longitude: 76.26 },
          radius: 5000,
        },
      },
    });
    expect(res.provider).toBe("google_places");
    expect(res.results).toEqual([
      {
        providerId: "place-hosp-1",
        name: "General Hospital Ernakulam",
        address: "Hospital Road, Ernakulam",
        lat: 9.97,
        lng: 76.28,
        mapsUri: "https://maps.google.com/?cid=101",
        accessibility: null,
      },
    ]);
  });

  it("maps pharmacy and diagnostic_lab to confirmed Table A types", async () => {
    const mock = fakeFetch({});
    const client = createPlacesClient(FAKE_KEY, mock.fetch);
    await client.search({ category: "pharmacy", near: { lat: 10.0, lng: 76.3 }, locality: null });
    await client.search({ category: "diagnostic_lab", near: { lat: 10.0, lng: 76.3 }, locality: null });
    expect(mock.calls[0]!.body.includedTypes).toEqual(["pharmacy"]);
    expect(mock.calls[1]!.body.includedTypes).toEqual(["medical_lab"]);
  });

  it("adds accessibilityOptions to field mask for public_toilet and maps missing values to unknown", async () => {
    const mock = fakeFetch({
      places: [
        {
          id: "toilet-1",
          displayName: { text: "Public Toilet", languageCode: "en" },
          accessibilityOptions: {
            wheelchairAccessibleEntrance: true,
            wheelchairAccessibleParking: false,
          },
        },
        {
          id: "toilet-2",
          displayName: { text: "Park Restroom", languageCode: "en" },
        },
      ],
    });
    const client = createPlacesClient(FAKE_KEY, mock.fetch);
    const res = await client.search({ category: "public_toilet", near: { lat: 9.93, lng: 76.26 }, locality: null });

    expect(mock.calls[0]!.headers["x-goog-fieldmask"]).toBe(`${BASE_MASK},places.accessibilityOptions`);
    expect(mock.calls[0]!.body.includedTypes).toEqual(["public_bathroom"]);
    expect(res.results[0]).toEqual({
      providerId: "toilet-1",
      name: "Public Toilet",
      address: "",
      lat: null,
      lng: null,
      mapsUri: null,
      accessibility: { entrance: "yes", parking: "no", seating: "unknown", toilet: "unknown" },
    });
    expect(res.results[1]!.accessibility).toEqual({
      entrance: "unknown",
      parking: "unknown",
      seating: "unknown",
      toilet: "unknown",
    });
  });

  it("uses searchText with pageSize and generic phrase for locality queries without extra identifiers", async () => {
    const mock = fakeFetch({ places: [] });
    const client = createPlacesClient(FAKE_KEY, mock.fetch);
    await client.search({ category: "pharmacy", near: null, locality: "Aluva" });

    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0]!;
    expect(call.url).toBe("https://places.googleapis.com/v1/places:searchText");
    expect(call.headers.cookie).toBeUndefined();
    expect(Object.keys(call.body).sort()).toEqual(["pageSize", "textQuery"]);
    expect(call.body).toEqual({
      textQuery: "pharmacy in Aluva, Kerala",
      pageSize: 10,
    });
  });

  it("throws PlacesUnavailable on 500, malformed JSON, invalid body, and 8s timeout", async () => {
    const err500 = createPlacesClient(FAKE_KEY, fakeFetch({ error: "boom" }, 500).fetch);
    await expect(err500.search({ category: "pharmacy", near: null, locality: "Kochi" })).rejects.toBeInstanceOf(
      PlacesUnavailable,
    );

    const malformed = createPlacesClient(FAKE_KEY, fakeFetch("{not-json", 200).fetch);
    await expect(malformed.search({ category: "pharmacy", near: null, locality: "Kochi" })).rejects.toBeInstanceOf(
      PlacesUnavailable,
    );

    const badBody = createPlacesClient(FAKE_KEY, fakeFetch({ places: "not-an-array" }, 200).fetch);
    await expect(badBody.search({ category: "pharmacy", near: null, locality: "Kochi" })).rejects.toBeInstanceOf(
      PlacesUnavailable,
    );

    vi.useFakeTimers();
    try {
      const slowFetch: typeof fetch = (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason ?? new Error("aborted")));
        });
      const slowClient = createPlacesClient(FAKE_KEY, slowFetch);
      const pending = slowClient.search({ category: "pharmacy", near: null, locality: "Kochi" });
      const assertion = expect(pending).rejects.toBeInstanceOf(PlacesUnavailable);
      await vi.advanceTimersByTimeAsync(PLACES_TIMEOUT_MS);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("places route", () => {
  const t = testApp(DEAD_DB_URL);
  afterAll(() => t.close());

  it("returns 503 PROVIDER_UNAVAILABLE through testApp when no API key is set", async () => {
    const res = await t.app.request("/api/v1/places/search", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({ category: "pharmacy", near: { lat: 9.93, lng: 76.26 }, locality: null }),
    });
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ error: { code: "PROVIDER_UNAVAILABLE" } });
  });

  it("returns 400 INVALID_INPUT for invalid request bodies", async () => {
    const res = await t.app.request("/api/v1/places/search", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.2" },
      body: JSON.stringify({ category: "pharmacy", near: null, locality: null }),
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: "INVALID_INPUT" } });
  });

  it("rate limits the 11th call in a minute per hashed IP with 429 RATE_LIMITED", async () => {
    for (let i = 0; i < 10; i++) {
      const ok = await t.app.request("/api/v1/places/search", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.3" },
        body: JSON.stringify({ category: "pharmacy", near: null, locality: "Kottayam" }),
      });
      expect(ok.status).toBe(503);
    }
    const blocked = await t.app.request("/api/v1/places/search", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.3" },
      body: JSON.stringify({ category: "pharmacy", near: null, locality: "Kottayam" }),
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
    expect(await blocked.json()).toMatchObject({ error: { code: "RATE_LIMITED", retryable: true } });

    const otherIp = await t.app.request("/api/v1/places/search", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.4" },
      body: JSON.stringify({ category: "pharmacy", near: null, locality: "Kottayam" }),
    });
    expect(otherIp.status).toBe(503);
  });

  it("serves search results, maps provider failures to retryable 503, enforces daily cap, and logs no query details", async () => {
    let clock = Date.UTC(2026, 0, 10, 12, 0, 0);
    let shouldFail = false;
    const fakeClient: PlacesClient = {
      async search(req) {
        if (shouldFail) throw new PlacesUnavailable("upstream failed");
        return PlacesSearchResponse.parse({
          provider: "google_places",
          fetchedAt: new Date(clock).toISOString(),
          results: [
            {
              providerId: "p1",
              name: "Kochi Lab",
              address: "MG Road, Kochi",
              lat: req.near?.lat ?? 9.93,
              lng: req.near?.lng ?? 76.26,
              mapsUri: "https://maps.google.com/?cid=1",
              accessibility: null,
            },
          ],
        });
      },
    };

    const m = mountPlacesApp({
      client: fakeClient,
      env: () => ({ GOOGLE_PLACES_API_KEY: FAKE_KEY, PLACES_DAILY_CAP: 2 }),
      now: () => clock,
    });
    try {
      const ok1 = await m.app.request("/api/v1/places/search", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.1.0.1" },
        body: JSON.stringify({ category: "diagnostic_lab", near: { lat: 9.93, lng: 76.26 }, locality: null }),
      });
      expect(ok1.status).toBe(200);
      expect(ok1.headers.get("Cache-Control")).toBe("no-store");
      const body1 = PlacesSearchResponse.parse(await ok1.json());
      expect(body1.results[0]!.name).toBe("Kochi Lab");

      shouldFail = true;
      const failRes = await m.app.request("/api/v1/places/search", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.1.0.2" },
        body: JSON.stringify({ category: "public_toilet", near: null, locality: "Palakkad" }),
      });
      expect(failRes.status).toBe(503);
      expect(await failRes.json()).toMatchObject({ error: { code: "PROVIDER_UNAVAILABLE", retryable: true } });

      shouldFail = false;
      const capped = await m.app.request("/api/v1/places/search", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.1.0.3" },
        body: JSON.stringify({ category: "pharmacy", near: null, locality: "Thrissur" }),
      });
      expect(capped.status).toBe(429);
      expect(await capped.json()).toMatchObject({ error: { code: "RATE_LIMITED", retryable: true } });

      // Next UTC day resets the daily cap.
      clock += 24 * 60 * 60 * 1000;
      const nextDay = await m.app.request("/api/v1/places/search", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.1.0.4" },
        body: JSON.stringify({ category: "pharmacy", near: null, locality: "Thrissur" }),
      });
      expect(nextDay.status).toBe(200);

      const allLogs = [...t.lines, ...m.lines].join("\n");
      for (const forbidden of [
        "9.93",
        "76.26",
        "Palakkad",
        "Thrissur",
        "Kottayam",
        "diagnostic_lab",
        "public_toilet",
        "pharmacy",
        FAKE_KEY,
      ]) {
        expect(allLogs).not.toContain(forbidden);
      }
    } finally {
      await m.close();
    }
  });
});

describe("places env config", () => {
  it("defaults PLACES_DAILY_CAP to 300 and leaves GOOGLE_PLACES_API_KEY optional", () => {
    const base = { BETTER_AUTH_SECRET: "x".repeat(32), DATABASE_URL: "postgres://a/b" };
    const env = loadEnv(base);
    expect(env.GOOGLE_PLACES_API_KEY).toBeUndefined();
    expect(env.PLACES_DAILY_CAP).toBe(300);

    const configured = loadEnv({
      ...base,
      GOOGLE_PLACES_API_KEY: FAKE_KEY,
      PLACES_DAILY_CAP: "500",
    });
    expect(configured.GOOGLE_PLACES_API_KEY).toBe(FAKE_KEY);
    expect(configured.PLACES_DAILY_CAP).toBe(500);
  });
});
