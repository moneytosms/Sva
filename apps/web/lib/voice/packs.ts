import type { LocaleCode } from "@/lib/db/profiles";
import { z } from "zod";

const INDEX_CACHE = "sva-speech-index";
const QUOTA_HEADROOM = 1.2;

export const PackFile = z.strictObject({
  name: z.string().regex(/^[A-Za-z0-9._-]{1,100}$/),
  url: z.string().startsWith("/speech/"),
  bytes: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const PackManifest = z.strictObject({
  version: z.string().regex(/^[0-9A-Za-z.-]{1,40}$/),
  locale: z.enum(["en-IN", "ml-IN", "hi-IN"]),
  kind: z.enum(["stt", "tts"]),
  files: z.array(PackFile).min(1).max(20),
});

export type PackManifest = z.infer<typeof PackManifest>;

export type PackDeps = {
  caches: CacheStorage;
  fetch: typeof fetch;
  estimate: () => Promise<{ usage?: number; quota?: number }>;
  sha256: (b: ArrayBuffer) => Promise<string>;
};

export class PackError extends Error {
  constructor(
    readonly code: "no_space" | "network" | "integrity" | "aborted" | "invalid_manifest",
    message?: string,
  ) {
    super(message ?? code);
    this.name = "PackError";
  }
}

const IndexPointer = z.strictObject({
  version: PackManifest.shape.version,
});

export const packBytes = (m: PackManifest): number =>
  m.files.reduce((total, file) => total + file.bytes, 0);

export function cacheName(m: Pick<PackManifest, "locale" | "kind" | "version">): string {
  return `sva-speech-${m.locale}-${m.kind}-${m.version}`;
}

function cachePrefix(locale: LocaleCode, kind: "stt" | "tts"): string {
  return `sva-speech-${locale}-${kind}-`;
}

function indexKey(locale: LocaleCode, kind: "stt" | "tts"): string {
  return `/speech-index/${locale}-${kind}`;
}

// Root-relative key so CacheStorage lookups resolve identically from every app route.
function fileCacheKey(m: Pick<PackManifest, "locale" | "kind" | "version">, name: string): string {
  return `/speech-pack/${m.locale}/${m.kind}/${m.version}/${name}`;
}

function isAbortError(err: unknown): boolean {
  return typeof err === "object" && err !== null && "name" in err && err.name === "AbortError";
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new PackError("aborted");
  }
}

async function hasSpace(d: PackDeps, requiredBytes: number): Promise<boolean> {
  let estimate: { usage?: number; quota?: number };
  try {
    estimate = await d.estimate();
  } catch {
    return true;
  }
  if (typeof estimate.quota !== "number" || !Number.isFinite(estimate.quota)) {
    return true;
  }
  const usage = typeof estimate.usage === "number" && Number.isFinite(estimate.usage) ? estimate.usage : 0;
  return estimate.quota - usage >= QUOTA_HEADROOM * requiredBytes;
}

async function matchesDigest(
  d: PackDeps,
  buffer: ArrayBuffer,
  expectedBytes: number,
  expectedSha256: string,
): Promise<boolean> {
  if (buffer.byteLength !== expectedBytes) {
    return false;
  }
  return (await d.sha256(buffer)) === expectedSha256;
}

async function isCachedFileValid(
  d: PackDeps,
  cache: Cache,
  key: string,
  expectedBytes: number,
  expectedSha256: string,
  signal: AbortSignal,
): Promise<boolean> {
  const existing = await cache.match(key);
  throwIfAborted(signal);
  if (!existing) {
    return false;
  }
  try {
    const buffer = await existing.arrayBuffer();
    throwIfAborted(signal);
    return await matchesDigest(d, buffer, expectedBytes, expectedSha256);
  } catch (err) {
    if (err instanceof PackError) {
      throw err;
    }
    throwIfAborted(signal);
    return false;
  }
}

async function fetchVerifiedFile(
  d: PackDeps,
  url: string,
  expectedBytes: number,
  expectedSha256: string,
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  throwIfAborted(signal);
  let response: Response;
  try {
    response = await d.fetch(url, { signal });
  } catch (err) {
    if (signal.aborted || isAbortError(err)) {
      throw new PackError("aborted");
    }
    throw new PackError("network");
  }
  throwIfAborted(signal);
  if (!response.ok) {
    throw new PackError("network");
  }
  let buffer: ArrayBuffer;
  try {
    buffer = await response.arrayBuffer();
  } catch (err) {
    if (signal.aborted || isAbortError(err)) {
      throw new PackError("aborted");
    }
    throw new PackError("network");
  }
  throwIfAborted(signal);
  if (!(await matchesDigest(d, buffer, expectedBytes, expectedSha256))) {
    throw new PackError("integrity");
  }
  throwIfAborted(signal);
  return buffer;
}

export async function installedVersion(
  d: PackDeps,
  locale: LocaleCode,
  kind: "stt" | "tts",
): Promise<string | null> {
  const keys = await d.caches.keys();
  if (!keys.includes(INDEX_CACHE)) {
    return null;
  }
  const indexCache = await d.caches.open(INDEX_CACHE);
  const response = await indexCache.match(indexKey(locale, kind));
  if (!response) {
    return null;
  }
  try {
    const data: unknown = await response.json();
    const parsed = IndexPointer.safeParse(data);
    return parsed.success ? parsed.data.version : null;
  } catch {
    return null;
  }
}

export async function installPack(
  d: PackDeps,
  manifest: unknown,
  opts: { signal: AbortSignal; onProgress?: (doneBytes: number, totalBytes: number) => void },
): Promise<void> {
  const parsed = PackManifest.safeParse(manifest);
  if (!parsed.success) {
    throw new PackError("invalid_manifest");
  }
  const m = parsed.data;
  throwIfAborted(opts.signal);

  const totalBytes = packBytes(m);
  if (!(await hasSpace(d, totalBytes))) {
    throw new PackError("no_space");
  }
  throwIfAborted(opts.signal);

  const targetCacheName = cacheName(m);
  const cache = await d.caches.open(targetCacheName);
  throwIfAborted(opts.signal);

  let doneBytes = 0;
  opts.onProgress?.(doneBytes, totalBytes);

  for (const file of m.files) {
    throwIfAborted(opts.signal);
    const key = fileCacheKey(m, file.name);
    const alreadyValid = await isCachedFileValid(d, cache, key, file.bytes, file.sha256, opts.signal);
    if (!alreadyValid) {
      const buffer = await fetchVerifiedFile(d, file.url, file.bytes, file.sha256, opts.signal);
      throwIfAborted(opts.signal);
      await cache.put(
        key,
        new Response(buffer, {
          status: 200,
          headers: {
            "Content-Type": "application/octet-stream",
            "Content-Length": String(buffer.byteLength),
          },
        }),
      );
    }
    doneBytes += file.bytes;
    opts.onProgress?.(doneBytes, totalBytes);
  }

  // Commit the pointer only after every file in the new version verifies, so interrupted or
  // corrupted updates never break the currently installed version.
  throwIfAborted(opts.signal);
  const indexCache = await d.caches.open(INDEX_CACHE);
  await indexCache.put(
    indexKey(m.locale, m.kind),
    new Response(JSON.stringify({ version: m.version }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );

  const prefix = cachePrefix(m.locale, m.kind);
  const existingCaches = await d.caches.keys();
  for (const existingName of existingCaches) {
    if (existingName.startsWith(prefix) && existingName !== targetCacheName) {
      await d.caches.delete(existingName);
    }
  }
}

export async function checkPack(d: PackDeps, manifest: PackManifest): Promise<"ok" | "missing" | "corrupt"> {
  const version = await installedVersion(d, manifest.locale, manifest.kind);
  if (version !== manifest.version) {
    return "missing";
  }
  const targetCacheName = cacheName(manifest);
  const keys = await d.caches.keys();
  if (!keys.includes(targetCacheName)) {
    return "missing";
  }
  const cache = await d.caches.open(targetCacheName);
  for (const file of manifest.files) {
    const response = await cache.match(fileCacheKey(manifest, file.name));
    if (!response) {
      return "missing";
    }
    try {
      const buffer = await response.arrayBuffer();
      if (!(await matchesDigest(d, buffer, file.bytes, file.sha256))) {
        return "corrupt";
      }
    } catch {
      return "corrupt";
    }
  }
  return "ok";
}

export async function readPackFile(
  d: PackDeps,
  locale: LocaleCode,
  kind: "stt" | "tts",
  name: string,
): Promise<ArrayBuffer> {
  if (!PackFile.shape.name.safeParse(name).success) {
    throw new PackError("integrity");
  }
  const version = await installedVersion(d, locale, kind);
  if (!version) {
    throw new PackError("integrity");
  }
  const targetCacheName = cacheName({ locale, kind, version });
  const keys = await d.caches.keys();
  if (!keys.includes(targetCacheName)) {
    throw new PackError("integrity");
  }
  const cache = await d.caches.open(targetCacheName);
  const response = await cache.match(fileCacheKey({ locale, kind, version }, name));
  if (!response) {
    throw new PackError("integrity");
  }
  return response.arrayBuffer();
}

export async function removePack(d: PackDeps, locale: LocaleCode, kind: "stt" | "tts"): Promise<void> {
  const keys = await d.caches.keys();
  if (keys.includes(INDEX_CACHE)) {
    const indexCache = await d.caches.open(INDEX_CACHE);
    await indexCache.delete(indexKey(locale, kind));
  }
  const prefix = cachePrefix(locale, kind);
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      await d.caches.delete(key);
    }
  }
}

export function browserPackDeps(): PackDeps | null {
  if (
    typeof globalThis.caches === "undefined" ||
    typeof globalThis.caches.open !== "function" ||
    typeof globalThis.fetch !== "function" ||
    typeof globalThis.crypto === "undefined" ||
    !globalThis.crypto.subtle ||
    typeof globalThis.crypto.subtle.digest !== "function"
  ) {
    return null;
  }
  return {
    caches: globalThis.caches,
    fetch: (input, init) => globalThis.fetch(input, init),
    async estimate() {
      if (typeof navigator === "undefined" || !navigator.storage || typeof navigator.storage.estimate !== "function") {
        return {};
      }
      try {
        const est = await navigator.storage.estimate();
        return { usage: est.usage, quota: est.quota };
      } catch {
        return {};
      }
    },
    async sha256(buffer: ArrayBuffer): Promise<string> {
      const digest = await globalThis.crypto.subtle.digest("SHA-256", buffer);
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    },
  };
}
