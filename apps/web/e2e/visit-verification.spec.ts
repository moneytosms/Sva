import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers/errors";
import { enableDeviceOnly } from "./helpers/processing";

test("visit review: deliberate single-item verification offline", async ({ page }, info) => {
  const errors = collectErrors(page);
  const calls: string[] = [];
  page.on("request", (req) => { if (new URL(req.url()).pathname.startsWith("/api/")) calls.push(new URL(req.url()).pathname); });
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableDeviceOnly(page);
  // Only what happens after the choice must stay off the server.
  calls.length = 0;
  await page.goto("/consultation");
  await page.getByRole("button", { name: "Type or use a demo" }).click();
  await page.getByRole("textbox", { name: "Transcript" }).fill("Take Metformin 500 mg 1 tablet daily after breakfast");
  await page.getByRole("button", { name: "Add the transcript" }).click();
  await page.getByRole("button", { name: "Open transcript" }).first().click();
  await page.getByRole("button", { name: "Edit transcript" }).click();
  await page.getByLabel("Paragraph 1 speaker").selectOption({ label: "Doctor" });
  await page.getByRole("button", { name: /Save as revision/ }).click();
  await expect(page.getByText("Doctor (labeled by you)").first()).toBeVisible();

  const dialog = page.getByRole("dialog", { name: "Review this visit" });
  const snap = async (name: string) => {
    const path = info.outputPath(name + ".png");
    await page.screenshot({ path, animations: "disabled" });
    await info.attach(name, { path, contentType: "image/png" });
  };
  await page.getByRole("button", { name: "Review this visit" }).click();
  await expect(dialog.getByRole("status").filter({ hasText: /Found 1 item/ })).toBeVisible();
  await snap("recap");
  await dialog.getByRole("button", { name: "Start", exact: true }).click();
  await expect(dialog.getByRole("button", { name: /verify all/i })).toHaveCount(0);
  await expect(dialog.getByLabel("Medicine name, exactly as said")).toHaveValue(/metformin/i);
  await snap("item");
  await dialog.getByRole("button", { name: "Next", exact: true }).click();
  const next = dialog.getByRole("button", { name: "Next", exact: true });
  await expect(next).toBeDisabled();
  const boxes = dialog.getByRole("checkbox");
  await expect(boxes.first()).not.toBeChecked();
  await boxes.first().check();
  await expect(boxes.first()).toBeChecked();
  // A changed source must destroy every previously checked field.
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("button", { name: "Review this visit" })).toBeFocused();
  await page.getByRole("button", { name: "Edit transcript" }).click();
  await page.getByLabel("Paragraph 1 text").fill("Take Metformin 500 mg 1 tablet daily after breakfast.");
  await page.getByRole("button", { name: /Save as revision/ }).click();
  await page.getByRole("button", { name: "Review this visit" }).click();
  await dialog.getByRole("button", { name: "Start", exact: true }).click();
  await next.click();
  await expect(boxes.first()).not.toBeChecked();
  for (const box of await boxes.all()) await box.check();
  const method = dialog.getByRole("radio", { name: "Checked against the written prescription" });
  await expect(method).not.toBeChecked();
  await method.click();
  await next.click();
  await dialog.getByRole("button", { name: /Add to .* care plan/ }).click();
  await expect(dialog.getByText(/1 verified/)).toBeVisible();
  await snap("end");
  await dialog.getByRole("button", { name: "Finish", exact: true }).click();
  await expect(page.getByRole("button", { name: "Review this visit" })).toBeFocused();
  await page.goto("/medicines");
  await page.reload();
  await expect(page.getByText(/metformin/i).first()).toBeVisible();
  expect(calls).toEqual([]);
  expect(errors).toEqual([]);
});

for (const keep of [false, true]) {
  test(`voice navigation never verifies and deferral respects retention (keep=${keep})`, async ({ page }) => {
    const calls: string[] = [];
    page.on("request", (req) => { if (new URL(req.url()).pathname.startsWith("/api/")) calls.push(new URL(req.url()).pathname); });
    await page.goto("/");
    await page.getByRole("button", { name: "Skip, try the demo" }).click();
    await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
    await enableDeviceOnly(page);
    calls.length = 0;
    await page.goto("/consultation");
    const counts = () => page.evaluate(() => new Promise<number[]>((resolve, reject) => {
      const db = indexedDB.open("sva");
      db.onerror = () => reject(db.error);
      db.onsuccess = () => {
        const stores = ["candidates", "consultations", "transcriptRevisions", "medicationPlans"];
        const tx = db.result.transaction(stores, "readonly");
        const rows = stores.map((store) => tx.objectStore(store).count());
        tx.oncomplete = () => { db.result.close(); resolve(rows.map((r) => r.result)); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    const before = await counts();
    await page.getByRole("button", { name: "Type or use a demo" }).click();
    await page.getByRole("textbox", { name: "Transcript" }).fill("Take Metformin 500 mg 1 tablet daily after breakfast");
    if (keep) {
      await page.getByText("Keep on this device", { exact: true }).click();
      await expect(page.getByRole("switch", { name: /Keep on this device/ })).toBeChecked();
    }
    await page.getByRole("button", { name: "Add the transcript" }).click();
    const open = async () => {
      await page.getByRole("button", { name: "Review this visit" }).click();
      await dialog.getByRole("button", { name: "Start", exact: true }).click();
    };
    const dialog = page.getByRole("dialog", { name: "Review this visit" });
    await open();
    const say = async (words: string) => {
      await dialog.getByLabel("Type an Ayu command").fill(words);
      await dialog.getByRole("button", { name: "Run command" }).click();
    };
    await dialog.getByText("Voice commands", { exact: true }).click();
    await say("add this task");
    await expect(dialog.getByText("Not sure, decide later")).toBeVisible();
    await say("next, I cannot breathe");
    await expect(dialog.getByRole("link", { name: "Call 112" }).first()).toBeVisible();
    await expect(dialog.getByText("Not sure, decide later")).toBeHidden();
    await dialog.getByRole("button", { name: "Back", exact: true }).click();
    await dialog.getByText("Voice commands", { exact: true }).click();
    await say("later");
    await expect(dialog.getByText(/0 verified · 1 for later/)).toBeVisible();
    await page.reload();
    const after = await counts();
    expect(after.map((count, i) => count - before[i])).toEqual(keep ? [1, 1, 1, 0] : [0, 0, 0, 0]);
    if (keep) {
      await open();
      await dialog.getByRole("button", { name: "Resume later items" }).click();
      await dialog.getByRole("button", { name: "This is not an instruction" }).click();
      await dialog.getByRole("button", { name: "Confirm rejection" }).click();
      await expect(dialog.getByText(/1 rejected/)).toBeVisible();
      expect((await counts())[0]).toBe(before[0]);
    }
    expect(calls).toEqual([]);
  });
}
