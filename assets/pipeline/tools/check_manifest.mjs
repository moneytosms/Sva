import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PIPELINE_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(PIPELINE_DIR, "../..");
const GLOBALS_CSS_PATH = path.join(REPO_ROOT, "apps/web/app/globals.css");
const AYU_AVATAR_PATH = path.join(REPO_ROOT, "apps/web/components/ayu/AyuAvatar.tsx");
const TOKENS_PATH = path.join(PIPELINE_DIR, "tokens.json");
const MANIFEST_PATH = path.join(PIPELINE_DIR, "manifest.json");
const MAX_BYTES = 150 * 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MEDIA_PREFIX = "site/public/media/";
const MEDIA_DIR = path.join(REPO_ROOT, MEDIA_PREFIX);
const MEDIA_LIMIT = 3_000_000;
const HERO = {
  "hero-ayu.webm": { maxBytes: 700_000, codec: "vp9", frames: 72 },
  "hero-ayu.mp4": { maxBytes: 700_000, codec: "h264", frames: 72 },
  "hero-ayu-poster.avif": { maxBytes: 60_000, codec: "av1", frames: 1 },
  "hero-ayu-poster.webp": { maxBytes: 80_000, codec: "webp", frames: 1 },
};
const HERO_INPUTS = [
  "Makefile",
  "tools/fetch_blender.sh",
  "blender/common.py",
  "blender/ayu_model.py",
  "blender/habitat.py",
  "blender/hero_scene.py",
  "blender/hero_still.py",
  "blender/hero_turntable.py",
  "encode/encode.sh",
].map((relative) => `assets/pipeline/${relative}`);


function sha256File(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function parseRootCssVars(cssText) {
  const rootMatch = cssText.match(/:root\s*\{([\s\S]*?)\}/);
  if (!rootMatch) {
    throw new Error("Could not find :root block in apps/web/app/globals.css");
  }
  const vars = new Map();
  for (const match of rootMatch[1].matchAll(/(--sva-[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    vars.set(match[1], match[2].trim().toLowerCase());
  }
  return vars;
}

function verifyTokensAgainstApp(tokens) {
  const cssVars = parseRootCssVars(readFileSync(GLOBALS_CSS_PATH, "utf8"));
  const cssMap = [
    ["canvas", "--sva-canvas"],
    ["surface", "--sva-surface"],
    ["ink", "--sva-ink"],
    ["primary", "--sva-primary"],
    ["primaryHover", "--sva-primary-hover"],
    ["primarySoft", "--sva-primary-soft"],
  ];
  for (const [tokenKey, cssVar] of cssMap) {
    const cssVal = cssVars.get(cssVar);
    const tokenVal = tokens[tokenKey]?.toLowerCase();
    if (!cssVal || !tokenVal || cssVal !== tokenVal) {
      throw new Error(
        `Token drift: tokens.json.${tokenKey} (${tokenVal}) !== globals.css ${cssVar} (${cssVal})`,
      );
    }
  }

  const ayuSource = readFileSync(AYU_AVATAR_PATH, "utf8").toLowerCase();
  for (const key of ["ayuBody", "ayuShade", "ayuBelly", "ayuGills", "ayuGillTip", "ayuCheek", "ink"]) {
    const hex = tokens[key]?.toLowerCase();
    if (!hex || !ayuSource.includes(hex)) {
      throw new Error(`Token drift: tokens.json.${key} (${hex}) not found in AyuAvatar.tsx`);
    }
  }
}

function verifyManifestInputs(manifest) {
  const entries = Object.entries(manifest.inputs ?? {});
  if (entries.length === 0) {
    throw new Error("manifest.json has no registered inputs");
  }
  for (const [relPath, expectedSha] of entries) {
    const absPath = path.join(REPO_ROOT, relPath);
    if (!existsSync(absPath)) {
      throw new Error(`Missing registered input: ${relPath}`);
    }
    const actualSha = sha256File(absPath);
    if (actualSha !== expectedSha) {
      throw new Error(`Input hash mismatch for ${relPath}: expected ${expectedSha}, got ${actualSha}`);
    }
  }
}

function verifyManifestOutputs(manifest, requireOutputs) {
  const outEntries = Object.entries(manifest.outputs ?? {})
    .filter(([relPath]) => !relPath.startsWith(MEDIA_PREFIX));
  if (outEntries.length === 0) {
    throw new Error("manifest.json has no registered outputs");
  }
  const existingCount = outEntries.filter(([relPath]) =>
    existsSync(path.join(REPO_ROOT, relPath)),
  ).length;
  if (existingCount === 0 && !requireOutputs) {
    console.log("assets-check: inputs and tokens verified (generated outputs not present on clean state)");
    return;
  }

  for (const [relPath, meta] of outEntries) {
    const absPath = path.join(REPO_ROOT, relPath);
    if (!existsSync(absPath)) {
      throw new Error(`Missing generated output: ${relPath}`);
    }
    const buf = readFileSync(absPath);
    if (buf.length > MAX_BYTES) {
      throw new Error(`Output ${relPath} exceeds budget: ${buf.length} > ${MAX_BYTES}`);
    }
    if (relPath.endsWith(".png")) {
      if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_MAGIC)) {
        throw new Error(`Output ${relPath} has invalid PNG header`);
      }
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      if (w !== meta.width || h !== meta.height) {
        throw new Error(`Output ${relPath} dimensions ${w}x${h} !== expected ${meta.width}x${meta.height}`);
      }
    }
    const actualSha = createHash("sha256").update(buf).digest("hex");
    if (actualSha !== meta.sha256) {
      throw new Error(`Output hash mismatch for ${relPath}: expected ${meta.sha256}, got ${actualSha}`);
    }
  }
  console.log(`assets-check: inputs, tokens, and all ${outEntries.length} outputs verified`);
}

function mediaBytes(dir, replaced = []) {
  if (!existsSync(dir)) return 0;
  return readdirSync(dir, { withFileTypes: true }).reduce((total, entry) => {
    if (replaced.includes(entry.name)) return total;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return total + mediaBytes(file);
    if (!entry.isFile()) throw new Error(`Invalid media entry: ${file}`);
    return total + statSync(file).size;
  }, 0);
}

function inspectHero(dir) {
  return Object.fromEntries(Object.entries(HERO).map(([name, { maxBytes, codec, frames }]) => {
    const file = path.join(dir, name);
    const bytes = statSync(file).size;
    if (bytes < 1 || bytes > maxBytes) {
      throw new Error(`Output ${name} exceeds budget or is empty: ${bytes} B (limit ${maxBytes} B)`);
    }
    const { streams } = JSON.parse(execFileSync("ffprobe", [
      "-v", "error", "-count_frames", "-show_entries",
      "stream=codec_type,codec_name,width,height,pix_fmt,nb_read_frames,avg_frame_rate",
      "-of", "json", file,
    ], { encoding: "utf8" }));
    const media = streams[0];
    if (streams.length !== 1 || media.codec_type !== "video" || media.codec_name !== codec
        || media.width !== 1280 || media.height !== 720 || Number(media.nb_read_frames) !== frames
        || (frames > 1 && (media.pix_fmt !== "yuv420p" || media.avg_frame_rate !== "24/1"))) {
      throw new Error(`Unexpected streams, dimensions or frame count for ${name}`);
    }
    return [`${MEDIA_PREFIX}${name}`, { sha256: sha256File(file), bytes, maxBytes, width: media.width, height: media.height, codec, frames }];
  }));
}

function compareHero(manifest, outputs) {
  for (const [relative, actual] of Object.entries(outputs)) {
    const expected = manifest.outputs[relative];
    if (Object.entries(actual).some(([key, value]) => expected?.[key] !== value)) {
      throw new Error(`Hero manifest differs from ${relative}; rerender and encode the hero`);
    }
  }
  console.log(`assets-check: Ayu hero files and ${MEDIA_LIMIT} B media budget verified`);
}

function main() {
  const requireOutputs = process.argv.includes("--require-outputs");
  const recordAt = process.argv.indexOf("--record-hero");
  const staging = recordAt < 0 ? null : process.argv[recordAt + 1];
  const ffmpegVersion = recordAt < 0 ? null : process.argv[recordAt + 2];
  if (recordAt >= 0 && (!staging || !ffmpegVersion)) {
    throw new Error("Usage: --record-hero <staging directory> <ffmpeg version>");
  }

  const tokens = JSON.parse(readFileSync(TOKENS_PATH, "utf8"));
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
  verifyTokensAgainstApp(tokens);
  verifyManifestOutputs(manifest, requireOutputs);

  if (staging) {
    for (const relative of HERO_INPUTS) {
      manifest.inputs[relative] = sha256File(path.join(REPO_ROOT, relative));
    }
    manifest.tools.blender = "5.2.3";
    manifest.tools.ffmpeg = ffmpegVersion;
    manifest.mediaMaxBytes = MEDIA_LIMIT;
  } else if (HERO_INPUTS.some((relative) => !manifest.inputs[relative]) || manifest.mediaMaxBytes !== MEDIA_LIMIT) {
    throw new Error("Missing hero input hashes or media budget");
  }
  verifyManifestInputs(manifest);

  const outputs = inspectHero(staging ?? MEDIA_DIR);
  const newBytes = staging ? Object.values(outputs).reduce((sum, meta) => sum + meta.bytes, 0) : 0;
  const totalBytes = mediaBytes(MEDIA_DIR, staging ? Object.keys(HERO) : []) + newBytes;
  if (totalBytes >= MEDIA_LIMIT) {
    throw new Error(`Total media exceeds budget: ${totalBytes} B (must be below ${MEDIA_LIMIT} B)`);
  }
  if (staging) {
    mkdirSync(MEDIA_DIR, { recursive: true });
    for (const name of Object.keys(HERO)) renameSync(path.join(staging, name), path.join(MEDIA_DIR, name));
    Object.assign(manifest.outputs, outputs);
    const stagedManifest = path.join(staging, "manifest.json");
    writeFileSync(stagedManifest, `${JSON.stringify(manifest, null, 2)}\n`);
    renameSync(stagedManifest, MANIFEST_PATH);
  }
  compareHero(manifest, outputs);
}

main();
