import { expect, test } from "@playwright/test";
import { enableConnected } from "./helpers/processing";
import { MESSAGES } from "../lib/i18n/all";
import { createT } from "../lib/i18n/t";

const words = "Come back in two weeks.";

test("a saved visit opens ordinary consultation review after explicit server consent", async ({ page }) => {
  await page.goto("/");
  const t = createT("en-IN", MESSAGES);
  await page.getByRole("button", { name: t("onboarding.start"), exact: true }).click();
  await page.getByRole("radio", { name: "English" }).check();
  await page.getByRole("button", { name: t("onboarding.next"), exact: true }).click();
  await page.getByRole("textbox", { name: t("onboarding.who.name"), exact: true }).fill("Demo Patient");
  await page.getByRole("button", { name: t("onboarding.next"), exact: true }).click();
  await page.getByRole("button", { name: t("onboarding.skip"), exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableConnected(page);

  await page.evaluate(async () => {
    const open = indexedDB.open("sva");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const id = crypto.randomUUID();
    const profileId = await new Promise<string>((resolve, reject) => {
      const active = db.transaction("meta").objectStore("meta").get("activeProfileId");
      active.onsuccess = () => {
        if (typeof active.result?.value === "string") resolve(active.result.value);
        else reject(new Error("Demo profile is inactive"));
      };
      active.onerror = () => reject(active.error);
    });
    const now = new Date().toISOString();
    // One second of synthetic WAV. The real browser decodes it before sending it to the stub.
    const data = new ArrayBuffer(44 + 32_000);
    const wav = new DataView(data);
    wav.setUint32(0, 0x52494646);
    wav.setUint32(4, data.byteLength - 8, true);
    wav.setUint32(8, 0x57415645);
    wav.setUint32(12, 0x666d7420);
    wav.setUint32(16, 16, true);
    wav.setUint16(20, 1, true);
    wav.setUint16(22, 1, true);
    wav.setUint32(24, 16_000, true);
    wav.setUint32(28, 32_000, true);
    wav.setUint16(32, 2, true);
    wav.setUint16(34, 16, true);
    wav.setUint32(36, 0x64617461);
    wav.setUint32(40, 32_000, true);
    const blob = new Blob([data], { type: "audio/wav" });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["visitRecordings", "visitAudioChunks"], "readwrite");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
      tx.objectStore("visitRecordings").add({
        id, profileId, locale: "en-IN", state: "stopped", consentAt: now, startedAt: now,
        parts: [{ part: 0, offsetMs: 0, durationMs: 1000, mimeType: blob.type, bytes: blob.size }],
        gaps: [], transcript: null, audioDeleted: false,
      });
      tx.objectStore("visitAudioChunks").add({ id: id + ":0:0", recordingId: id, profileId, part: 0, seq: 0, bytes: blob.size, blob });
    });
  });

  let sent = 0;
  await page.route("**/api/transcribe", async (route) => {
    sent++;
    await route.fulfill({ json: {
      schemaVersion: "1.0", requestId: crypto.randomUUID(), source: "local", localeDetected: "en-IN", durationMs: 1000,
      segments: [{ id: crypto.randomUUID(), text: words, startMs: 0, endMs: 900, speaker: "unknown", attributionSource: "none" }],
      warnings: [],
    } });
  });
  await page.goto("/consultation/");
  const recordings = page.getByRole("region", { name: "Visit recordings" });
  const transcribe = recordings.getByRole("button", { name: "Transcribe this visit" });
  const send = recordings.getByRole("button", { name: "Send to Sva and transcribe" });
  await transcribe.click();
  await expect(send).toBeVisible();
  await recordings.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(send).toBeHidden();
  expect(sent).toBe(0);
  await transcribe.click();
  await send.click();
  await expect(page).toHaveURL(/consultation\/?\?id=/);
  await page.reload();
  const segment = page.locator("[data-segment-id]").filter({ hasText: words });
  const source = page.locator("#visit-source-toggle");
  await expect(source).toBeVisible();
  if (!(await segment.isVisible())) await source.click();
  await expect(segment).toBeVisible();
  expect(sent).toBe(1);
});
