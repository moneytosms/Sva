import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

const require = createRequire(import.meta.url);
const worker = require.resolve("tesseract.js/dist/worker.min.js");
const dist = dirname(worker);
const core = dirname(createRequire(worker).resolve("tesseract.js-core/package.json"));
const output = fileURLToPath(new URL("../public/ocr/", import.meta.url));
const revision = "87416418657359cb625c412a48b6e1d6d41c29bd";
const hashes = {
  eng: "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2",
  mal: "bd05cbf1b197e7810d2903419aedb06f9ef77bfedf50b358673c1d18d707cdb4",
  hin: "4c73ffc59d497c186b19d1e90f5d721d678ea6b2e277b719bee4e2af12271825",
};
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function installLanguage([language, expected]) {
  const file = `${language}.traineddata`;
  const target = resolve(output, "lang", `${file}.gz`);
  try {
    if (sha256(gunzipSync(await readFile(target))) === expected) return;
  } catch (error) {
    if (!["ENOENT", "Z_DATA_ERROR", "Z_BUF_ERROR"].includes(error.code)) throw error;
  }
  const response = await fetch(`https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/${revision}/${file}`);
  if (!response.ok) throw new Error(`${file}: download failed (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha256(bytes) !== expected) throw new Error(`${file}: SHA-256 mismatch`);
  const temporary = `${target}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, gzipSync(bytes));
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
}

// Tesseract 7 spawns synchronously but exposes the worker only after setup.
// This module-local constructor provides a termination handle during setup as well.
const workerLifecycle = `
let spawned;
class Worker extends globalThis.Worker {
  constructor(...args) {
    super(...args);
    spawned = this;
  }
}
export function startWorker(...args) {
  const ready = tesseract_min.createWorker(...args);
  const worker = spawned;
  spawned = undefined;
  return { ready, terminate: () => worker?.terminate() };
}
`;

async function installScript(source, target) {
  // ESLint scans public/; the copied third-party distribution is generated.
  const vendor = (await readFile(source, "utf8"))
    .replace(/"https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js@v"\.concat\(\w+,"\/dist\/worker\.min\.js"\)/g, '"/ocr/worker.min.js"')
    .replace(/"https:\/\/cdn\.jsdelivr\.net\/npm\/@tesseract\.js-data\/"\.concat\(\w+,\w+\?"\/4\.0\.0_best_int":"\/4\.0\.0"\)/g, '"/ocr/lang"')
    .replace(/"https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js-core@v"\.concat\(\w+\.substring\(1\)\)/g, '"/ocr/core"')
    .replace(/^\/\/# sourceMappingURL=.*$/gm, "");
  if (vendor.includes("https://cdn.jsdelivr.net/")) throw new Error(`Unexpected CDN fallback in ${source}`);
  const runtime = source.endsWith("/tesseract.esm.min.js");
  await writeFile(target, runtime ? vendor + workerLifecycle : "/* eslint-disable */\n" + vendor);
}

const coreDir = resolve(output, "core");
await Promise.all(["core", "lang"].map((dir) => mkdir(resolve(output, dir), { recursive: true })));
// Tesseract v7 runs with OEM.LSTM_ONLY, so only the -lstm cores are needed.
const coreFiles = (await readdir(core)).filter((file) => /^tesseract-core.*-lstm\.wasm\.js$/.test(file));
const keepCore = new Set(coreFiles);
await Promise.all([
  installScript(worker, resolve(output, "worker.min.js")),
  installScript(resolve(dist, "tesseract.esm.min.js"), resolve(output, "tesseract.esm.min.js")),
  copyFile(resolve(dist, "../LICENSE.md"), resolve(output, "LICENSE.txt")),
  copyFile(resolve(dist, "tesseract.min.js.LICENSE.txt"), resolve(output, "tesseract.min.js.LICENSE.txt")),
  copyFile(resolve(dist, "worker.min.js.LICENSE.txt"), resolve(output, "worker.min.js.LICENSE.txt")),
  ...(await readdir(coreDir))
    .filter((file) => !keepCore.has(file))
    .map((file) => rm(resolve(coreDir, file), { force: true })),
  ...coreFiles.map((file) => installScript(resolve(core, file), resolve(coreDir, file))),
  ...Object.entries(hashes).map(installLanguage),
]);
