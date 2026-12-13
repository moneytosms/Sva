import { createHash } from "node:crypto";
import { lstat, mkdir, open, readFile, rename, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";

// Validate the whole manifest before writing or fetching any of its files.
export function plan(pins, destRoot) {
  if (!Array.isArray(pins)) throw new Error("Expected an array of speech pins");
  const destinations = new Set();
  return pins.flatMap(({ locale, kind, files }) => {
    if (!["ml-IN", "hi-IN", "en-IN"].includes(locale) || !["stt", "tts"].includes(kind)) {
      throw new Error("Invalid speech locale or kind");
    }
    if (!Array.isArray(files) || files.length === 0) throw new Error("Missing pinned files");
    return files.map(({ name, url, bytes, sha256 }) => {
      if (typeof name !== "string" || !/^[a-z0-9][a-z0-9_.-]*$/i.test(name) || /\.part$|\.$/i.test(name)) {
        throw new Error("Invalid speech asset name");
      }
      const source = new URL(url);
      if (typeof url !== "string" || source.protocol !== "https:" || source.username || source.password) {
        throw new Error("Speech assets require HTTPS without credentials");
      }
      if (!Number.isSafeInteger(bytes) || bytes <= 0 || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(sha256)) {
        throw new Error("Invalid speech asset size or SHA-256");
      }
      const dest = join(destRoot, locale, kind, name);
      if (destinations.has(dest.toLowerCase())) throw new Error("Duplicate speech asset path");
      destinations.add(dest.toLowerCase());
      return { url, dest, bytes, sha256: sha256.toLowerCase() };
    });
  });
}

export async function verify(path, bytes, sha256) {
  try {
    const info = await lstat(path);
    if (!info.isFile() || info.size !== bytes) return false;
    const file = await open(path, "r");
    const hash = createHash("sha256");
    for await (const chunk of file.createReadStream()) hash.update(chunk);
    return hash.digest("hex") === sha256.toLowerCase();
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function ensureDirectory(path) {
  await mkdir(path, { recursive: true });
  if (!(await lstat(path)).isDirectory()) throw new Error("Unsafe speech asset directory");
}

export async function fetchAll(pins, destRoot, { fetchImpl = fetch } = {}) {
  for (const { url, dest, bytes, sha256 } of plan(pins, destRoot)) {
    // Do not follow existing directory links out of the chosen asset root.
    await ensureDirectory(destRoot);
    await ensureDirectory(dirname(dirname(dest)));
    await ensureDirectory(dirname(dest));
    if (await verify(dest, bytes, sha256)) continue;

    const part = dest + ".part";
    const file = await open(part, "wx");
    try {
      const response = await fetchImpl(url, { redirect: "error" });
      if (!response.ok || !response.body) throw new Error("Speech asset download failed: " + response.status);
      const hash = createHash("sha256");
      let received = 0;
      await pipeline(response.body, async function* (chunks) {
        for await (const chunk of chunks) {
          received += chunk.byteLength;
          if (received > bytes) throw new Error("Speech asset size mismatch");
          hash.update(chunk);
          yield chunk;
        }
      }, file.createWriteStream());
      if (received !== bytes) throw new Error("Speech asset size mismatch");
      if (hash.digest("hex") !== sha256) throw new Error("Speech asset SHA-256 mismatch");
      await rename(part, dest);
    } catch (error) {
      await file.close();
      await rm(part, { force: true });
      throw error;
    }
  }
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, "..");
  const { values } = parseArgs({
    options: {
      pins: { type: "string", default: join(root, "../../docs/adr/0018-speech-pins.json") },
      dest: { type: "string", default: join(root, "android/app/src/main/assets/speech") },
    },
  });
  const pins = JSON.parse(await readFile(values.pins, "utf8"));
  if (Array.isArray(pins) && pins.length === 0) {
    console.log("No speech assets pinned; offline speech remains unavailable.");
  } else {
    await fetchAll(pins, values.dest);
  }
}
