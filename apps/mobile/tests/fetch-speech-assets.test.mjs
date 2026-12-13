import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fetchAll, plan, verify } from "../scripts/fetch-speech-assets.mjs";

const body = Buffer.from("synthetic model");
const asset = {
  name: "model.onnx",
  url: "https://assets.example.test/model.onnx",
  bytes: body.length,
  sha256: createHash("sha256").update(body).digest("hex"),
};
const pin = { locale: "ml-IN", kind: "stt", files: [asset] };
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "sva-speech-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, dest: join(root, "ml-IN", "stt", "model.onnx") };
}
const missing = (path) => assert.rejects(access(path), { code: "ENOENT" });

test("plan preserves file order and installs both files under locale and kind", () => {
  const files = [asset, { ...asset, name: "tokens.txt", url: "https://assets.example.test/tokens.txt" }];
  assert.deepEqual(plan([{ ...pin, files }], "speech"), files.map(({ name, ...metadata }) => ({
    ...metadata, dest: join("speech", "ml-IN", "stt", name),
  })));
});

test("verify checks existence, length and SHA-256", async (t) => {
  const { root } = await fixture(t);
  const path = join(root, "model");
  assert.equal(await verify(path, body.length, asset.sha256), false);
  await writeFile(path, body);
  assert.equal(await verify(path, body.length + 1, asset.sha256), false);
  assert.equal(await verify(path, body.length, "0".repeat(64)), false);
  assert.equal(await verify(path, body.length, asset.sha256), true);
});

test("install a streamed file atomically and skip it on the next run", async (t) => {
  const { root, dest } = await fixture(t);
  const fetchImpl = async (url, options) => {
    assert.equal(url, asset.url);
    assert.equal(options.redirect, "error");
    await missing(dest);
    await access(dest + ".part");
    return new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(body.subarray(0, 3));
        controller.enqueue(body.subarray(3));
        controller.close();
      },
    }));
  };
  await fetchAll([pin], root, { fetchImpl });
  assert.deepEqual(await readFile(dest), body);
  await missing(dest + ".part");
  await fetchAll([pin], root, { fetchImpl: () => assert.fail("unexpected fetch") });
});

for (const [label, response, message] of [
  ["wrong hash", () => new Response(Buffer.alloc(body.length)), /SHA-256 mismatch/],
  ["too short", () => new Response(body.subarray(1)), /size mismatch/],
  ["too large", () => new Response(Buffer.concat([body, body])), /size mismatch/],
  ["HTTP error", () => new Response(null, { status: 503 }), /503/],
  ["connection failure", () => { throw new Error("offline"); }, /offline/],
]) {
  test(label + " leaves neither a model nor a partial download", async (t) => {
    const { root, dest } = await fixture(t);
    await assert.rejects(fetchAll([pin], root, { fetchImpl: response }), message);
    await missing(dest);
    await missing(dest + ".part");
  });
}

test("reject unsafe pins before fetching even the first valid file", async (t) => {
  const { root } = await fixture(t);
  for (const patch of [
    { url: "http://example.test/x" }, { url: "https://user@example.test/x" },
    { name: "../outside" }, { name: "..\\outside" }, { name: "model.part" },
    { bytes: -1 }, { sha256: "123" }, { name: "MODEL.ONNX" },
  ]) {
    const files = [asset, { ...asset, name: "other", ...patch }];
    await assert.rejects(fetchAll([{ ...pin, files }], root, {
      fetchImpl: () => assert.fail("unsafe manifest fetched"),
    }), /HTTPS|Invalid|Duplicate/);
  }
  assert.throws(() => plan([{ ...pin, locale: ".." }], root), /Invalid/);
  assert.throws(() => plan([{ ...pin, kind: "../stt" }], root), /Invalid/);
});

test("refuse a symlink that redirects a locale outside the asset root", async (t) => {
  const { root } = await fixture(t);
  const assets = join(root, "assets");
  await mkdir(assets);
  await symlink(root, join(assets, pin.locale), "junction");
  await assert.rejects(fetchAll([pin], assets, {
    fetchImpl: () => assert.fail("unexpected fetch"),
  }), /Unsafe/);
  await missing(join(root, "stt"));
});

test("empty ADR pins do not fetch, install, or advertise a usable pack", async (t) => {
  const { root } = await fixture(t);
  const pins = join(root, "pins.json");
  const dest = join(root, "speech");
  await writeFile(pins, "[]");
  const script = join(import.meta.dirname, "../scripts/fetch-speech-assets.mjs");
  const output = execFileSync(process.execPath, [script, "--pins", pins, "--dest", dest], { encoding: "utf8" });
  assert.match(output, /offline speech remains unavailable/);
  await missing(dest);
});
