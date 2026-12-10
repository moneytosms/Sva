import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { parseTag } from "../scripts/version.mjs";

test("v1.2.3 maps to 1.2.3 / 10203", () => {
  assert.deepEqual(parseTag("v1.2.3"), { versionName: "1.2.3", versionCode: 10203 });
});

test("versionCode is monotonic across tags", () => {
  assert.ok(parseTag("v1.2.10").versionCode > parseTag("v1.2.9").versionCode);
  assert.ok(parseTag("v1.10.0").versionCode > parseTag("v1.9.99").versionCode);
  assert.ok(parseTag("v2.0.0").versionCode > parseTag("v1.99.99").versionCode);
});

test("CLI prints both lines", () => {
  const r = spawnSync("node", ["scripts/version.mjs", "v1.2.3"], { encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "versionName=1.2.3\nversionCode=10203\n");
});

for (const bad of ["v1.2", "1.2.3", "v1.2.3-rc1", "v100.0.0", "v1.2.3.4", "", "v01.2.3", "v0.0.0"]) {
  test(`rejects "${bad}" with exit 1`, () => {
    assert.throws(() => parseTag(bad));
    const r = spawnSync("node", ["scripts/version.mjs", bad], { encoding: "utf8" });
    assert.equal(r.status, 1);
  });
}
