import { expect, test, type Page } from "@playwright/test";

const occurrence = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9112:v1:2026-12-13:after-dinner";

async function openCall(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-13T06:30:00Z"));
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await page.goto(`/call?occ=${encodeURIComponent(occurrence)}`);
  await expect(page.getByRole("heading", { name: "Ayu is calling" })).toBeVisible();
}

test("call presents a verified dose and records taken at 360px", async ({ page }) => {
  await openCall(page);
  await page.getByRole("button", { name: "Answer" }).click();
  await expect(page.getByRole("heading", { name: /Atorvastatin/ })).toBeVisible();
  await page.screenshot({ path: "test-results/ayu-call-360.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Taken", exact: true }).click();
  await expect(page.getByText("Saved as self-reported taken.")).toBeVisible();
  await page.getByRole("link", { name: "Back to Today" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Atorvastatin" }).filter({ hasText: "Reported taken" })).toBeVisible();
});

test("snooze works offline with reduced motion", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCall(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Answer" }).click();
  await expect(page.getByRole("heading", { name: /Atorvastatin/ })).toBeVisible();
  await page.getByRole("button", { name: "Remind me in 15 minutes" }).click();
  await expect(page.getByRole("link", { name: "Back to Today" })).toBeVisible();
  const snooze = await page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("sva");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return new Promise<{ minutes: number }>((resolve, reject) => {
      const req = db.transaction("snoozes").objectStore("snoozes").get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }, occurrence);
  expect(snooze.minutes).toBe(15);
});
