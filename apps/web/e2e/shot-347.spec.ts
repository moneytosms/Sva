import { expect, test } from "@playwright/test";
import { enableConnected } from "./helpers/processing";

// Throwaway capture for issue #347; never merged. The keyless CI stack reports
// no cloud provider, so the capabilities reply is changed to name Sarvam.
test("captures the per-feature consent settings at 360 px", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("**/api/capabilities", async (route) => {
    const real = await route.fetch();
    const body = await real.json();
    body.externalProvidersAllowed = true;
    body.cloud = { ...body.cloud, provider: "sarvam" };
    await route.fulfill({ response: real, json: body });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await enableConnected(page);
  await page.goto("/settings/voice/");
  const sw = page.getByRole("switch").filter({ hasText: /Sarvam|audio|speech/i }).first();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: "shots/347-debug.png", fullPage: true });
  await expect(page.getByText("Sarvam AI").first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: "shots/347-voice-settings-360.png", fullPage: true });
  await sw.scrollIntoViewIfNeeded();
  await sw.click();
  await expect(page.getByRole("button", { name: "Not now" })).toBeVisible();
  await page.screenshot({ path: "shots/347-preview-360.png" });
});
