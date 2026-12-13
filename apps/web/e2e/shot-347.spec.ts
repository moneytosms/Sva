import { expect, test } from "@playwright/test";
import { enableConnected } from "./helpers/processing";

// Throwaway capture for issue #347; never merged. The keyless CI stack reports
// no cloud provider, so the capabilities reply is changed to name Sarvam.
test("captures the per-feature consent settings at 360 px", async ({ page }) => {
  test.setTimeout(120_000);
  const body = {"schemaVersion":"1.0","stt":{"status":{"provider":"faster-whisper","mode":"local","state":"ready"},"locales":["en-IN","ml-IN","hi-IN"]},"tts":{"status":{"provider":"piper","mode":"local","state":"ready"},"locales":["en-IN","ml-IN","hi-IN"]},"extraction":{"provider":"rules","mode":"local","state":"ready"},"fixturesAvailable":false,"externalProvidersAllowed":true,"cloud":{"provider":"sarvam","userKeysAllowed":false},"limits":{"maxUploadBytes":20971520,"maxConsultationSeconds":120,"maxCommandSeconds":30,"maxSpeakChars":500}};
  await page.route("**/api/capabilities**", (route) => route.fulfill({ json: body }));
  page.on("request", (r) => { if (r.url().includes("/api/")) console.log("REQ", r.url()); });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva", exact: true })).toBeHidden();
  await expect(page.getByRole("button", { name: "Talk to Ayu", exact: true }).first()).toBeEnabled();
  await enableConnected(page);
  await page.goto("/settings/voice/");
  const sw = page.getByRole("switch", { name: /Short recordings/ });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: "shots/347-debug.png", fullPage: true });
  await expect(page.getByRole("heading", { name: "External processing" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("heading", { name: "External processing" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "shots/347-section-360.png" });
  await page.screenshot({ path: "shots/347-voice-settings-360.png", fullPage: true });
  await sw.scrollIntoViewIfNeeded();
  await sw.click();
  await expect(page.getByRole("button", { name: "Not now" })).toBeVisible();
  await page.screenshot({ path: "shots/347-preview-360.png" });
});
