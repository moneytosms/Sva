import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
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
  const outEntries = Object.entries(manifest.outputs ?? {});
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

function main() {
  const requireOutputs = process.argv.includes("--require-outputs");
  const tokens = JSON.parse(readFileSync(TOKENS_PATH, "utf8"));
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));

  verifyTokensAgainstApp(tokens);
  verifyManifestInputs(manifest);
  verifyManifestOutputs(manifest, requireOutputs);
}

main();
