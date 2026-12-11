import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { optimize } from "svgo";
import { createSvgoConfig } from "./svgo.config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PIPELINE_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(PIPELINE_DIR, "../..");
const MASTER_PATH = path.join(REPO_ROOT, "assets/masters/ayu.svg");
const TOKENS_PATH = path.join(PIPELINE_DIR, "tokens.json");
const MAX_BYTES = 150 * 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function parseArgs(argv) {
  let outDir = path.join(REPO_ROOT, "assets/out/icons");
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--out") {
      const next = argv[i + 1];
      if (!next) throw new Error("--out requires a directory argument");
      outDir = path.resolve(process.cwd(), next);
      i += 1;
    } else if (arg.startsWith("--out=")) {
      outDir = path.resolve(process.cwd(), arg.slice("--out=".length));
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { outDir };
}

function validateMasterSvg(svg) {
  if (!svg.includes("<svg") || !svg.includes('viewBox="0 0 120 120"')) {
    throw new Error("Master ayu.svg must be an <svg> with viewBox=\"0 0 120 120\"");
  }
  const withoutXmlns = svg.replaceAll('xmlns="http://www.w3.org/2000/svg"', "");
  for (const forbidden of ["<script", "<foreignObject", "http://", "https://", "class="]) {
    if (withoutXmlns.includes(forbidden)) {
      throw new Error(`Master ayu.svg contains forbidden token: ${forbidden}`);
    }
  }
}

function stripOuterSvg(svg) {
  return svg.replace(/^<svg[^>]*>/i, "").replace(/<\/svg>\s*$/i, "");
}

function composeTileSvg({ size, innerSvg, scale, background, radius, borderWidth = 0, borderColor = "" }) {
  const scaled = 120 * scale;
  const offsetX = (size - scaled) / 2;
  // Idle ayu.svg keeps headroom at y=0..30 for thinking dots; visual vertical center is y~72.
  const offsetY = offsetX - 12 * scale;
  const inset = borderWidth / 2;
  const rectSize = size - borderWidth;
  const borderAttr =
    borderWidth > 0 ? ` stroke="${borderColor}" stroke-width="${borderWidth}"` : "";
  const rxAttr = radius > 0 ? ` rx="${radius}" ry="${radius}"` : "";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `<rect x="${inset}" y="${inset}" width="${rectSize}" height="${rectSize}"${rxAttr} fill="${background}"${borderAttr}/>`,
    `<g transform="translate(${offsetX.toFixed(2)} ${offsetY.toFixed(2)}) scale(${scale})">`,
    innerSvg,
    `</g>`,
    `</svg>`,
  ].join("");
}

function buildFaviconSvg(tokens) {
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <rect x="1" y="1" width="30" height="30" rx="7" fill="${tokens.tileCanvas}" stroke="${tokens.primary}" stroke-width="2"/>
  <g fill="${tokens.ayuGills}">
    <path d="M7.5 11.2L3.2 8.2" stroke="${tokens.ayuGills}" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M6.6 15.2L2.4 14.5" stroke="${tokens.ayuGills}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M7.3 19.2L3.4 20.8" stroke="${tokens.ayuGills}" stroke-width="2" stroke-linecap="round"/>
    <path d="M24.5 11.2L28.8 8.2" stroke="${tokens.ayuGills}" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M25.4 15.2L29.6 14.5" stroke="${tokens.ayuGills}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M24.7 19.2L28.6 20.8" stroke="${tokens.ayuGills}" stroke-width="2" stroke-linecap="round"/>
  </g>
  <ellipse cx="16" cy="16.4" rx="10.2" ry="7.8" fill="${tokens.ayuShade}"/>
  <ellipse cx="16" cy="15.8" rx="9.7" ry="7.3" fill="${tokens.ayuBody}"/>
  <ellipse cx="10.4" cy="17.6" rx="1.6" ry="1" fill="${tokens.ayuCheek}" opacity="0.7"/>
  <ellipse cx="21.6" cy="17.6" rx="1.6" ry="1" fill="${tokens.ayuCheek}" opacity="0.7"/>
  <circle cx="12.2" cy="15.4" r="1.45" fill="${tokens.ink}"/>
  <circle cx="19.8" cy="15.4" r="1.45" fill="${tokens.ink}"/>
  <path d="M14.3 18.2Q16 19.8 17.7 18.2" fill="none" stroke="${tokens.ink}" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;
  return optimize(raw, createSvgoConfig({ removeDimensions: false })).data;
}

function assertPng(buf, expectedWidth, expectedHeight, name) {
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error(`${name}: invalid PNG magic bytes`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== expectedWidth || height !== expectedHeight) {
    throw new Error(`${name}: expected ${expectedWidth}x${expectedHeight}, got ${width}x${height}`);
  }
  if (buf.length > MAX_BYTES) {
    throw new Error(`${name}: ${buf.length} bytes exceeds ${MAX_BYTES} byte budget`);
  }
  return { width, height, bytes: buf.length };
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function writeAndHash(outDir, name, data) {
  const filePath = path.join(outDir, name);
  writeFileSync(filePath, data);
  const buf = typeof data === "string" ? Buffer.from(data, "utf8") : data;
  if (buf.length > MAX_BYTES) {
    throw new Error(`${name}: ${buf.length} bytes exceeds ${MAX_BYTES} byte budget`);
  }
  return { filePath, bytes: buf.length, sha256: sha256(buf) };
}

function main() {
  const { outDir } = parseArgs(process.argv.slice(2));
  const masterSvg = readFileSync(MASTER_PATH, "utf8");
  validateMasterSvg(masterSvg);
  const tokens = JSON.parse(readFileSync(TOKENS_PATH, "utf8"));

  mkdirSync(outDir, { recursive: true });

  const optimizedMaster = optimize(masterSvg, createSvgoConfig({ removeDimensions: false })).data;
  const faviconSvg = buildFaviconSvg(tokens);
  const innerAyu = stripOuterSvg(optimizedMaster);

  const outputs = {};
  outputs["ayu-mark.svg"] = writeAndHash(outDir, "ayu-mark.svg", `${optimizedMaster}\n`);
  outputs["favicon.svg"] = writeAndHash(outDir, "favicon.svg", `${faviconSvg}\n`);

  const pngSpecs = [
    {
      name: "icon-192.png",
      size: 192,
      scale: (192 * 0.8) / 120,
      radius: 38,
      borderWidth: 6,
      borderColor: tokens.primary,
    },
    {
      name: "icon-512.png",
      size: 512,
      scale: (512 * 0.8) / 120,
      radius: 102,
      borderWidth: 16,
      borderColor: tokens.primary,
    },
    {
      name: "icon-maskable-512.png",
      size: 512,
      // Keep outermost gill tips cleanly inside Android launcher 64% circular safe zone.
      scale: (512 * 0.6) / 120,
      radius: 0,
      borderWidth: 0,
      borderColor: "",
    },
    {
      name: "apple-touch-icon.png",
      size: 180,
      scale: (180 * 0.78) / 120,
      // Apple HIG requires opaque background with zero alpha transparency.
      radius: 0,
      borderWidth: 4,
      borderColor: tokens.primary,
    },
  ];

  for (const spec of pngSpecs) {
    const composed = composeTileSvg({
      size: spec.size,
      innerSvg: innerAyu,
      scale: spec.scale,
      background: tokens.tileCanvas,
      radius: spec.radius,
      borderWidth: spec.borderWidth,
      borderColor: spec.borderColor,
    });
    const pngBuf = Buffer.from(
      new Resvg(composed, { fitTo: { mode: "width", value: spec.size } }).render().asPng(),
    );
    const meta = assertPng(pngBuf, spec.size, spec.size, spec.name);
    const info = writeAndHash(outDir, spec.name, pngBuf);
    outputs[spec.name] = { ...info, width: meta.width, height: meta.height };
  }

  console.log(`Generated ${Object.keys(outputs).length} icon assets in ${outDir}`);
  for (const [name, info] of Object.entries(outputs)) {
    const dims = info.width ? `${info.width}x${info.height} ` : "";
    console.log(`  ${name}: ${dims}${info.bytes} B sha256=${info.sha256}`);
  }
}

main();
