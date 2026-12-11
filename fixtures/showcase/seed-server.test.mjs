import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { rehearsalTarget } from "./seed-server.mjs";

const runner = fileURLToPath(new URL("./seed-server.mjs", import.meta.url));
const CONFIRM = "--confirm-rehearsal";
const env = { NODE_ENV: "test", DATABASE_URL: "postgres://localhost/sva_showcase" };

test("accepts explicit, named local rehearsal databases", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]", "db"]) {
    const database = `postgresql://user:placeholder@${host}:5432/sva_showcase_judges`;
    assert.deepEqual(rehearsalTarget([CONFIRM], { ...env, DATABASE_URL: database }), {
      url: database, check: false,
    });
  }
});

test("rejects production and accidental use", () => {
  for (const mode of ["production", "staging", "", undefined]) {
    assert.equal(rehearsalTarget([CONFIRM], { ...env, NODE_ENV: mode }), null);
  }
  for (const args of [[], ["--check"], [CONFIRM, "--force"], [CONFIRM, CONFIRM]]) {
    assert.equal(rehearsalTarget(args, env), null);
  }
});

test("rejects alternatives that bypass database or host validation", () => {
  for (const url of [
    "",
    "https://localhost/sva_showcase",
    "postgresql://azure.example.test/sva_showcase",
    "postgresql://localhost.example.test/sva_showcase",
    "postgresql://localhost/sva",
    "postgresql://localhost/sva_showcase_prod/unknown",
    "postgresql://localhost/sva_showcase?host=azure.example.test",
    "postgresql://localhost/sva_showcase?dbname=sva",
    "postgresql://localhost/sva_showcase#fragment",
  ]) {
    assert.equal(rehearsalTarget([CONFIRM], { ...env, DATABASE_URL: url }), null, url);
  }
});

test("target-only check runs without installing modules or touching PostgreSQL", () => {
  const result = spawnSync(process.execPath, [runner, CONFIRM, "--check"], { env: { ...process.env, ...env }, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /No database was contacted/);
});

test("the CLI refuses unsafe input without echoing credentials", () => {
  const result = spawnSync(process.execPath, [runner, CONFIRM], {
    env: { ...process.env, ...env, DATABASE_URL: "postgres://name:placeholder@azure.example.test/sva_showcase" },
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Showcase seed refused/);
  assert.doesNotMatch(result.stderr, /placeholder|azure\.example\.test/);
});
