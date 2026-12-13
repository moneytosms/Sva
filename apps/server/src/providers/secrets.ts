import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Provider keys are write-only: sealed at rest with AES-256-GCM under a key-encryption key
// (KEK) from SVA_PROVIDER_KEK, and only `open` returns plaintext, to the internal catalogue.

export type SealedSecret = { ciphertext: Buffer; iv: Buffer; tag: Buffer; keyVersion: number };

const ALGORITHM = "aes-256-gcm";
const KEK_BYTES = 32;
const IV_BYTES = 12;
// Node accepts GCM tags down to 4 bytes by default; pin the full 16 so a truncated tag cannot pass.
const TAG_BYTES = 16;

// Strict base64 check: Buffer.from silently skips bad characters, so round-trip to catch them.
export function loadKek(raw: string | undefined): Buffer | null {
  if (!raw) return null;
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== KEK_BYTES || buf.toString("base64") !== raw) return null;
  return buf;
}

export function seal(plaintext: string, kek: Buffer, keyVersion = 1): SealedSecret {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, kek, iv, { authTagLength: TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return { ciphertext, iv, tag: cipher.getAuthTag(), keyVersion };
}

// Every failure (wrong key, tampered bytes, bad lengths) collapses to one code so the
// error reveals nothing about the input.
export function open(s: SealedSecret, kek: Buffer): string {
  try {
    const decipher = createDecipheriv(ALGORITHM, kek, s.iv, { authTagLength: TAG_BYTES });
    decipher.setAuthTag(s.tag);
    return Buffer.concat([decipher.update(s.ciphertext), decipher.final()]).toString("utf8");
  } catch {
    throw new Error("secret_unreadable");
  }
}
