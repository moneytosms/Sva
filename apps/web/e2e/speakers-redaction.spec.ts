import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers/errors";

test("the sample consultation goes through who was speaking and hiding private details", async ({ page }) => {
  const errors = collectErrors(page);
  // Without the sample recording the app opens its two-line sample script, on any server.
  await page.route("**/samples/sample-consultation.ogg", (route) => route.fulfill({ status: 404 }));
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await page.goto("/consultation/");
  await page.getByRole("button", { name: "Use a sample consultation" }).click();
  await page.getByRole("button", { name: "Check who spoke and hide private details" }).click();
  await expect(page.getByRole("heading", { name: "Who was speaking?" })).toBeVisible();

  const first = page.getByRole("group", { name: "Line 1" });
  await first.getByRole("radio", { name: "Doctor" }).check();
  await page.getByRole("group", { name: "Line 2" }).getByRole("radio", { name: "Me", exact: true }).check();

  // One word, then a whole line by press and hold, then undo it and use the button.
  const lines = page.locator("[data-line]");
  await lines.nth(0).getByRole("button", { name: "fictional", exact: true }).click();
  await lines.nth(1).locator("p").first().click({ delay: 800, position: { x: 2, y: 2 } });
  await expect(lines.nth(1).getByText("[hidden]")).toBeVisible();
  await page.getByRole("button", { name: "Undo line 2" }).click();
  await page.getByRole("button", { name: "Black out line 2" }).click();
  await page.screenshot({ path: "test-results/speakers-360.png", fullPage: true });
  await page.getByRole("button", { name: "These are right, continue" }).click();

  await expect(page.getByRole("heading", { name: "Who was speaking?" })).toBeHidden();
  await page.getByRole("button", { name: "Open transcript" }).first().click().catch(() => {});
  const source = page.locator(".visit-source");
  await expect(source.getByText("Doctor (labeled by you)")).toBeVisible();
  await expect(source.getByText(/For this \[hidden\] patient/)).toBeVisible();
  await expect(source.getByText(/sometimes forget/)).toBeHidden();

  // The wording that was blacked out is not kept in any saved revision.
  const stored = await page.evaluate(() => new Promise<string>((resolve, reject) => {
    const open = indexedDB.open("sva");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const all = open.result.transaction("transcriptRevisions").objectStore("transcriptRevisions").getAll();
      all.onsuccess = () => resolve(JSON.stringify(all.result));
    };
  }));
  expect(stored).toContain("[hidden]");
  expect(stored).not.toContain("fictional patient");
  expect(stored).not.toContain("sometimes forget");
  // A static-only server answers /api with 404; nothing else may log an error.
  expect(errors.filter((e) => !e.includes("status of 404"))).toEqual([]);
});
