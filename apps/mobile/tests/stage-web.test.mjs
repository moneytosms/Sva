import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stage } from "../scripts/stage-web.mjs";

const ORIGIN = "https://sva.example.test";
const page = "<!DOCTYPE html><html><head><title>x</title></head><body></body></html>";

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "stage-"));
  const webOut = join(dir, "out");
  mkdirSync(join(webOut, "medicines"), { recursive: true });
  writeFileSync(join(webOut, "index.html"), page);
  writeFileSync(join(webOut, "medicines", "index.html"), page);
  writeFileSync(join(webOut, "sw.js"), "//sw");
  return { webOut, www: join(dir, "www") };
}

test("stages html with CSP meta first in head and drops sw.js", () => {
  const f = fixture();
  stage({ ...f, origin: ORIGIN });
  for (const p of ["index.html", "medicines/index.html"]) {
    const html = readFileSync(join(f.www, p), "utf8");
    assert.match(html, /<head><meta http-equiv="Content-Security-Policy"/);
    assert.ok(html.includes(`connect-src 'self' ${ORIGIN};`));
  }
  assert.equal(existsSync(join(f.www, "sw.js")), false);
});

test("restaging replaces www", () => {
  const f = fixture();
  stage({ ...f, origin: ORIGIN });
  stage({ ...f, origin: ORIGIN });
  const html = readFileSync(join(f.www, "index.html"), "utf8");
  assert.equal(html.split("Content-Security-Policy").length - 1, 1);
});

test("rejects http and missing origin", () => {
  const f = fixture();
  assert.throws(() => stage({ ...f, origin: "http://sva.example.test" }), /https/);
  assert.throws(() => stage({ ...f, origin: undefined }), /https/);
});

test("rejects missing out/", () => {
  const f = fixture();
  assert.throws(() => stage({ webOut: join(f.webOut, "nope"), www: f.www, origin: ORIGIN }), /build apps\/web first/);
});
