import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const VAD_DIST = join(WEB_ROOT, "node_modules/@ricky0123/vad-web/dist");
const ORT_DIST = join(WEB_ROOT, "node_modules/onnxruntime-web/dist");
const OUT_DIR = join(WEB_ROOT, "public/vad");

const VAD_FILES = ["silero_vad_v5.onnx", "vad.worklet.bundle.min.js"];
const ORT_REQUIRED = ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];

function fail(message) {
  console.error(`copy-vad-assets: ${message}`);
  process.exit(1);
}

if (!existsSync(VAD_DIST)) fail(`missing @ricky0123/vad-web dist directory at ${VAD_DIST}`);
if (!existsSync(ORT_DIST)) fail(`missing onnxruntime-web dist directory at ${ORT_DIST}`);

const copies = [];

for (const name of VAD_FILES) {
  const src = join(VAD_DIST, name);
  if (!existsSync(src)) fail(`missing required vad-web asset: ${src}`);
  copies.push([src, name]);
}

for (const name of ORT_REQUIRED) {
  const src = join(ORT_DIST, name);
  if (!existsSync(src)) fail(`missing required onnxruntime-web asset: ${src}`);
  copies.push([src, name]);
}

mkdirSync(OUT_DIR, { recursive: true });
const keep = new Set(copies.map(([, name]) => name));
for (const existing of readdirSync(OUT_DIR)) {
  if (!keep.has(existing)) rmSync(join(OUT_DIR, existing), { recursive: true, force: true });
}
for (const [src, name] of copies) {
  copyFileSync(src, join(OUT_DIR, name));
}
