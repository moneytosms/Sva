import { describe, expect, it } from "vitest";
import { createLogger } from "../src/log";
import { loadKek, open, seal } from "../src/providers/secrets";

const KEK_RAW = Buffer.alloc(32, 7).toString("base64");
const KEK = Buffer.alloc(32, 7);
const OTHER_KEK = Buffer.alloc(32, 9);
const PLAIN = "sk-synthetic-test-key-0001";

describe("provider secrets", () => {
  it("round-trips plaintext through seal and open", () => {
    const s = seal(PLAIN, KEK);
    expect(open(s, KEK)).toBe(PLAIN);
    expect(s.keyVersion).toBe(1);
    expect(s.iv.length).toBe(12);
    expect(s.tag.length).toBe(16);
    expect(s.ciphertext.toString("utf8")).not.toContain(PLAIN);
  });

  it("gives different iv and ciphertext for two seals of the same text", () => {
    const a = seal(PLAIN, KEK);
    const b = seal(PLAIN, KEK);
    expect(a.iv.equals(b.iv)).toBe(false);
    expect(a.ciphertext.equals(b.ciphertext)).toBe(false);
  });

  it("stores the key version it was given", () => {
    expect(seal(PLAIN, KEK, 3).keyVersion).toBe(3);
  });

  it("throws secret_unreadable for a tampered tag without echoing the plaintext", () => {
    const s = seal(PLAIN, KEK);
    const tag = Buffer.from(s.tag);
    tag[0] = (tag[0] ?? 0) ^ 0xff;
    let caught: unknown;
    try {
      open({ ...s, tag }, KEK);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe("secret_unreadable");
    expect(String(caught)).not.toContain(PLAIN);
  });

  it("throws secret_unreadable for truncated tags of 4 and 15 bytes", () => {
    const s = seal(PLAIN, KEK);
    expect(() => open({ ...s, tag: s.tag.subarray(0, 4) }, KEK)).toThrow("secret_unreadable");
    expect(() => open({ ...s, tag: s.tag.subarray(0, 15) }, KEK)).toThrow("secret_unreadable");
  });

  it("throws secret_unreadable for a tampered ciphertext", () => {
    const s = seal(PLAIN, KEK);
    const ciphertext = Buffer.from(s.ciphertext);
    ciphertext[0] = (ciphertext[0] ?? 0) ^ 0x01;
    expect(() => open({ ...s, ciphertext }, KEK)).toThrow("secret_unreadable");
  });

  it("throws secret_unreadable under the wrong kek without echoing the plaintext", () => {
    const s = seal(PLAIN, KEK);
    let caught: unknown;
    try {
      open(s, OTHER_KEK);
    } catch (err) {
      caught = err;
    }
    expect((caught as Error).message).toBe("secret_unreadable");
    expect(String(caught)).not.toContain(PLAIN);
  });

  it("throws secret_unreadable when the kek has the wrong length", () => {
    const s = seal(PLAIN, KEK);
    expect(() => open(s, Buffer.alloc(16, 7))).toThrow("secret_unreadable");
  });

  it("loadKek accepts a base64 32-byte key", () => {
    expect(loadKek(KEK_RAW)?.equals(KEK)).toBe(true);
  });

  it("loadKek rejects 31 and 33 byte keys", () => {
    expect(loadKek(Buffer.alloc(31, 7).toString("base64"))).toBeNull();
    expect(loadKek(Buffer.alloc(33, 7).toString("base64"))).toBeNull();
  });

  it("loadKek rejects non-base64 input and missing values", () => {
    expect(loadKek("not base64 !!")).toBeNull();
    expect(loadKek("")).toBeNull();
    expect(loadKek(undefined)).toBeNull();
  });

  it("redacts the kek when it is logged as a field", () => {
    const lines: string[] = [];
    const log = createLogger((l) => lines.push(l));
    log.error("kek failure", { meta: { kek: KEK_RAW, providerKek: KEK_RAW, keyVersion: 1 } });
    expect(lines.join("\n")).not.toContain(KEK_RAW);
    expect(lines[0]).toContain('"keyVersion":1');
  });
});
