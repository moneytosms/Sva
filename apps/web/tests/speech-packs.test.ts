import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  browserPackDeps,
  cacheName,
  checkPack,
  installPack,
  installedVersion,
  packBytes,
  PackError,
  PackManifest,
  readPackFile,
  removePack,
  type PackDeps,
} from "@/lib/voice/packs";

function requestKey(request: RequestInfo | URL): string {
  if (typeof request === "string") return request;
  if (request instanceof URL) return request.pathname + request.search;
  return request.url;
}

class MemoryCache implements Cache {
  private readonly entries = new Map<string, Uint8Array>();

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    const bytes = this.entries.get(requestKey(request));
    if (!bytes) return undefined;
    return new Response(bytes.slice());
  }

  async matchAll(): Promise<readonly Response[]> {
    return Array.from(this.entries.values(), (bytes) => new Response(bytes.slice()));
  }

  async add(): Promise<void> {
    throw new Error("not implemented");
  }

  async addAll(): Promise<void> {
    throw new Error("not implemented");
  }

  async put(request: RequestInfo | URL, response: Response): Promise<void> {
    const buffer = await response.arrayBuffer();
    this.entries.set(requestKey(request), new Uint8Array(buffer));
  }

  async delete(request: RequestInfo | URL): Promise<boolean> {
    return this.entries.delete(requestKey(request));
  }

  async keys(): Promise<readonly Request[]> {
    return Array.from(this.entries.keys(), (key) => new Request(`https://sva.test${key.startsWith("/") ? key : `/${key}`}`));
  }

  rawKeys(): string[] {
    return Array.from(this.entries.keys());
  }
}

class MemoryCacheStorage implements CacheStorage {
  private readonly stores = new Map<string, MemoryCache>();

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    for (const cache of this.stores.values()) {
      const hit = await cache.match(request);
      if (hit) return hit;
    }
    return undefined;
  }

  async has(cacheNameValue: string): Promise<boolean> {
    return this.stores.has(cacheNameValue);
  }

  async open(cacheNameValue: string): Promise<Cache> {
    let cache = this.stores.get(cacheNameValue);
    if (!cache) {
      cache = new MemoryCache();
      this.stores.set(cacheNameValue, cache);
    }
    return cache;
  }

  async delete(cacheNameValue: string): Promise<boolean> {
    return this.stores.delete(cacheNameValue);
  }

  async keys(): Promise<string[]> {
    return Array.from(this.stores.keys());
  }

  getRawCache(cacheNameValue: string): MemoryCache | undefined {
    return this.stores.get(cacheNameValue);
  }
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function makeFileSpec(name: string, url: string, content: string) {
  const bytes = new TextEncoder().encode(content);
  return {
    bytes,
    spec: {
      name,
      url,
      bytes: bytes.byteLength,
      sha256: sha256Hex(bytes),
    },
  };
}

function makeDeps(options?: {
  caches?: MemoryCacheStorage;
  files?: Record<string, Uint8Array>;
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
  onFetch?: (url: string, init?: RequestInit) => Promise<Response> | Response;
}): { deps: PackDeps; caches: MemoryCacheStorage; fetchedUrls: string[] } {
  const caches = options?.caches ?? new MemoryCacheStorage();
  const files = options?.files ?? {};
  const fetchedUrls: string[] = [];

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    fetchedUrls.push(url);
    if (options?.onFetch) {
      return options.onFetch(url, init);
    }
    if (init?.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    const body = files[url];
    if (!body) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(body.slice());
  };

  const deps: PackDeps = {
    caches,
    fetch: fetchImpl,
    estimate: options?.estimate ?? (async () => ({ usage: 0, quota: 1_000_000 })),
    sha256: async (buffer) => sha256Hex(new Uint8Array(buffer)),
  };

  return { deps, caches, fetchedUrls };
}

async function expectPackError(promise: Promise<unknown>, code: PackError["code"]): Promise<void> {
  try {
    await promise;
    expect.unreachable(`Expected PackError(${code}) to be thrown`);
  } catch (err) {
    expect(err).toBeInstanceOf(PackError);
    expect((err as PackError).code).toBe(code);
  }
}

describe("speech packs", () => {
  it("rejects an invalid manifest with non-same-origin url", async () => {
    const { deps, fetchedUrls } = makeDeps();
    const badManifest = {
      version: "1.0.0",
      locale: "ml-IN",
      kind: "stt",
      files: [
        {
          name: "model.onnx",
          url: "https://x/y",
          bytes: 10,
          sha256: "a".repeat(64),
        },
      ],
    };

    await expectPackError(
      installPack(deps, badManifest, { signal: new AbortController().signal }),
      "invalid_manifest",
    );
    expect(fetchedUrls).toEqual([]);
  });

  it("enforces the 1.2x storage headroom rule and allows unknown quota", async () => {
    const f1 = makeFileSpec("weights.bin", "/speech/ml-IN/stt/v1/weights.bin", "x".repeat(90));
    const manifest: PackManifest = PackManifest.parse({
      version: "1.0.0",
      locale: "ml-IN",
      kind: "stt",
      files: [f1.spec],
    });
    expect(packBytes(manifest)).toBe(90);

    const { deps: tightDeps, fetchedUrls } = makeDeps({
      files: { [f1.spec.url]: f1.bytes },
      estimate: async () => ({ usage: 0, quota: 100 }),
    });

    await expectPackError(
      installPack(tightDeps, manifest, { signal: new AbortController().signal }),
      "no_space",
    );
    expect(fetchedUrls).toEqual([]);

    const { deps: unknownQuotaDeps } = makeDeps({
      files: { [f1.spec.url]: f1.bytes },
      estimate: async () => ({}),
    });
    await installPack(unknownQuotaDeps, manifest, { signal: new AbortController().signal });
    expect(await installedVersion(unknownQuotaDeps, "ml-IN", "stt")).toBe("1.0.0");
  });

  it("installs a fresh pack, sets installedVersion, and reports progress to total bytes", async () => {
    const f1 = makeFileSpec("encoder.onnx", "/speech/hi-IN/stt/v1/encoder.onnx", "encoder-bytes-1");
    const f2 = makeFileSpec("tokens.txt", "/speech/hi-IN/stt/v1/tokens.txt", "tokens-bytes-22");
    const manifest: PackManifest = PackManifest.parse({
      version: "1.0.0",
      locale: "hi-IN",
      kind: "stt",
      files: [f1.spec, f2.spec],
    });
    const total = packBytes(manifest);

    const { deps } = makeDeps({
      files: {
        [f1.spec.url]: f1.bytes,
        [f2.spec.url]: f2.bytes,
      },
    });

    const progress: Array<[number, number]> = [];
    await installPack(deps, manifest, {
      signal: new AbortController().signal,
      onProgress: (done, all) => progress.push([done, all]),
    });

    expect(await installedVersion(deps, "hi-IN", "stt")).toBe("1.0.0");
    expect(progress.length).toBeGreaterThanOrEqual(2);
    expect(progress[progress.length - 1]).toEqual([total, total]);
    expect(await checkPack(deps, manifest)).toBe("ok");

    const read = await readPackFile(deps, "hi-IN", "stt", "tokens.txt");
    expect(new Uint8Array(read)).toEqual(f2.bytes);
  });

  it("resumes by fetching only missing files when one file is already cached", async () => {
    const f1 = makeFileSpec("a.bin", "/speech/en-IN/tts/v1/a.bin", "already-cached-payload");
    const f2 = makeFileSpec("b.bin", "/speech/en-IN/tts/v1/b.bin", "missing-payload");
    const manifest: PackManifest = PackManifest.parse({
      version: "1.0.0",
      locale: "en-IN",
      kind: "tts",
      files: [f1.spec, f2.spec],
    });

    const caches = new MemoryCacheStorage();
    const { deps: seedDeps, fetchedUrls: seedFetches } = makeDeps({
      caches,
      files: { [f1.spec.url]: f1.bytes },
      onFetch: async (url) => {
        if (url === f1.spec.url) return new Response(f1.bytes.slice());
        throw new Error("simulated offline");
      },
    });

    await expectPackError(
      installPack(seedDeps, manifest, { signal: new AbortController().signal }),
      "network",
    );
    expect(seedFetches).toEqual([f1.spec.url, f2.spec.url]);
    expect(await installedVersion(seedDeps, "en-IN", "tts")).toBeNull();

    const { deps: resumeDeps, fetchedUrls: resumeFetches } = makeDeps({
      caches,
      files: {
        [f1.spec.url]: f1.bytes,
        [f2.spec.url]: f2.bytes,
      },
    });

    await installPack(resumeDeps, manifest, { signal: new AbortController().signal });
    expect(resumeFetches).toEqual([f2.spec.url]);
    expect(await installedVersion(resumeDeps, "en-IN", "tts")).toBe("1.0.0");
  });

  it("throws integrity on hash mismatch and preserves previous installedVersion", async () => {
    const v1File = makeFileSpec("model.onnx", "/speech/ml-IN/tts/v1/model.onnx", "v1-valid-model");
    const v1Manifest = PackManifest.parse({
      version: "1.0.0",
      locale: "ml-IN",
      kind: "tts",
      files: [v1File.spec],
    });

    const caches = new MemoryCacheStorage();
    const { deps: v1Deps } = makeDeps({
      caches,
      files: { [v1File.spec.url]: v1File.bytes },
    });
    await installPack(v1Deps, v1Manifest, { signal: new AbortController().signal });
    expect(await installedVersion(v1Deps, "ml-IN", "tts")).toBe("1.0.0");

    const v2Expected = makeFileSpec("model.onnx", "/speech/ml-IN/tts/v2/model.onnx", "v2-expected-bytes");
    const v2TamperedBytes = new TextEncoder().encode("v2-tampered-bytes");
    const v2Manifest = PackManifest.parse({
      version: "2.0.0",
      locale: "ml-IN",
      kind: "tts",
      files: [v2Expected.spec],
    });

    const { deps: v2Deps } = makeDeps({
      caches,
      files: { [v2Expected.spec.url]: v2TamperedBytes },
    });

    await expectPackError(
      installPack(v2Deps, v2Manifest, { signal: new AbortController().signal }),
      "integrity",
    );
    expect(await installedVersion(v2Deps, "ml-IN", "tts")).toBe("1.0.0");
    expect(await checkPack(v2Deps, v1Manifest)).toBe("ok");

    const v2Cache = caches.getRawCache(cacheName(v2Manifest));
    expect(v2Cache?.rawKeys() ?? []).toEqual([]);
  });

  it("removes v1 cache on successful v2 update and keeps v1 on failed update", async () => {
    const v1File = makeFileSpec("model.onnx", "/speech/ml-IN/stt/v1/model.onnx", "v1-stt-model");
    const v1Manifest = PackManifest.parse({
      version: "1.0.0",
      locale: "ml-IN",
      kind: "stt",
      files: [v1File.spec],
    });

    const v2File1 = makeFileSpec("part1.onnx", "/speech/ml-IN/stt/v2/part1.onnx", "v2-part-1");
    const v2File2 = makeFileSpec("part2.onnx", "/speech/ml-IN/stt/v2/part2.onnx", "v2-part-2");
    const v2Manifest = PackManifest.parse({
      version: "2.0.0",
      locale: "ml-IN",
      kind: "stt",
      files: [v2File1.spec, v2File2.spec],
    });

    const caches = new MemoryCacheStorage();
    const { deps: v1Deps } = makeDeps({
      caches,
      files: { [v1File.spec.url]: v1File.bytes },
    });
    await installPack(v1Deps, v1Manifest, { signal: new AbortController().signal });
    expect(await caches.keys()).toContain(cacheName(v1Manifest));

    // Failed v2 update (second file missing -> 404 network error) keeps v1 active and cached.
    const { deps: failingV2Deps } = makeDeps({
      caches,
      files: { [v2File1.spec.url]: v2File1.bytes },
    });
    await expectPackError(
      installPack(failingV2Deps, v2Manifest, { signal: new AbortController().signal }),
      "network",
    );
    expect(await installedVersion(failingV2Deps, "ml-IN", "stt")).toBe("1.0.0");
    expect(await caches.keys()).toContain(cacheName(v1Manifest));
    expect(await checkPack(failingV2Deps, v1Manifest)).toBe("ok");

    // Successful v2 update removes v1 cache.
    const { deps: passingV2Deps } = makeDeps({
      caches,
      files: {
        [v2File1.spec.url]: v2File1.bytes,
        [v2File2.spec.url]: v2File2.bytes,
      },
    });
    await installPack(passingV2Deps, v2Manifest, { signal: new AbortController().signal });
    expect(await installedVersion(passingV2Deps, "ml-IN", "stt")).toBe("2.0.0");
    expect(await caches.keys()).not.toContain(cacheName(v1Manifest));
    expect(await caches.keys()).toContain(cacheName(v2Manifest));
  });

  it("throws aborted when aborted mid-install and leaves pointer unchanged", async () => {
    const f1 = makeFileSpec("first.bin", "/speech/hi-IN/tts/v1/first.bin", "first-bytes");
    const f2 = makeFileSpec("second.bin", "/speech/hi-IN/tts/v1/second.bin", "second-bytes");
    const manifest = PackManifest.parse({
      version: "1.0.0",
      locale: "hi-IN",
      kind: "tts",
      files: [f1.spec, f2.spec],
    });

    const controller = new AbortController();
    const { deps } = makeDeps({
      onFetch: async (url, init) => {
        if (url === f1.spec.url) {
          return new Response(f1.bytes.slice());
        }
        controller.abort();
        if (init?.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }
        return new Response(f2.bytes.slice());
      },
    });

    await expectPackError(installPack(deps, manifest, { signal: controller.signal }), "aborted");
    expect(await installedVersion(deps, "hi-IN", "tts")).toBeNull();
  });

  it("checkPack reports corrupt after body replacement and missing when cache is deleted", async () => {
    const f1 = makeFileSpec("voice.onnx", "/speech/en-IN/stt/v1/voice.onnx", "original-voice-bytes");
    const manifest = PackManifest.parse({
      version: "1.0.0",
      locale: "en-IN",
      kind: "stt",
      files: [f1.spec],
    });

    const caches = new MemoryCacheStorage();
    const { deps } = makeDeps({
      caches,
      files: { [f1.spec.url]: f1.bytes },
    });
    await installPack(deps, manifest, { signal: new AbortController().signal });
    expect(await checkPack(deps, manifest)).toBe("ok");

    // Replace cached body with different bytes of the same length.
    const packCache = caches.getRawCache(cacheName(manifest));
    expect(packCache).toBeDefined();
    const rawKeys = packCache?.rawKeys() ?? [];
    expect(rawKeys.length).toBe(1);
    const corrupted = new TextEncoder().encode("corrupted-voice-byte");
    expect(corrupted.byteLength).toBe(f1.bytes.byteLength);
    await packCache?.put(rawKeys[0]!, new Response(corrupted));
    expect(await checkPack(deps, manifest)).toBe("corrupt");

    // Delete the pack cache to simulate browser/iOS storage eviction.
    await caches.delete(cacheName(manifest));
    expect(await checkPack(deps, manifest)).toBe("missing");
  });

  it("removePack deletes pointer and caches, and readPackFile throws integrity when absent", async () => {
    const f1 = makeFileSpec("voice.onnx", "/speech/ml-IN/stt/v1/voice.onnx", "ml-stt-bytes");
    const manifest = PackManifest.parse({
      version: "1.0.0",
      locale: "ml-IN",
      kind: "stt",
      files: [f1.spec],
    });
    const { deps, caches } = makeDeps({
      files: { [f1.spec.url]: f1.bytes },
    });

    await expectPackError(readPackFile(deps, "ml-IN", "stt", "voice.onnx"), "integrity");

    await installPack(deps, manifest, { signal: new AbortController().signal });
    expect(await installedVersion(deps, "ml-IN", "stt")).toBe("1.0.0");

    await removePack(deps, "ml-IN", "stt");
    expect(await installedVersion(deps, "ml-IN", "stt")).toBeNull();
    expect(await caches.keys()).not.toContain(cacheName(manifest));
    await expectPackError(readPackFile(deps, "ml-IN", "stt", "voice.onnx"), "integrity");
  });

  it("browserPackDeps returns null in Node when caches or crypto.subtle is unavailable", () => {
    expect(browserPackDeps()).toBeNull();
  });
});
