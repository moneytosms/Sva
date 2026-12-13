import { expect, test, type Page } from "@playwright/test";
import { enableConnected } from "./helpers/processing";
import { collectErrors } from "./helpers/errors";

async function selectTranscriptQuote(page: Page, quote: string) {
  const seg = page.locator("[data-segment-id]").first();
  if (!(await seg.isVisible())) {
    await page.locator("#visit-source-toggle").click();
  }
  await expect(seg).toBeVisible();
  const ok = await seg.evaluate((el, q) => {
    const node = el.firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent) return false;
    const start = node.textContent.indexOf(q);
    if (start < 0) return false;
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, start + q.length);
    const sel = window.getSelection();
    if (!sel) return false;
    sel.removeAllRanges();
    sel.addRange(range);
    return true;
  }, quote);
  expect(ok).toBe(true);
}

test("device-only: typed consultation to verified plan after reload with zero /api/ requests", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableConnected(page);

  // Switch back explicitly and verify the persisted choice across cold loads.
  await page.getByRole("radio", { name: "On this device only" }).click();
  await expect(page.getByRole("radio", { name: "On this device only" })).toBeChecked();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  const requests: string[] = [];
  page.on("request", (req) => requests.push(req.url()));

  const step = (text: string) => page.locator(".steps-flow-counter:visible", { hasText: text });
  await page.goto("/consultation");
  await page.getByRole("button", { name: "Type or use a demo" }).click();
  await page.getByRole("textbox", { name: "Transcript" }).fill("Take Metformin 500 mg 1 tablet daily after breakfast");
  await page.getByRole("button", { name: "Add the transcript" }).click();

  await page.getByRole("button", { name: "Open transcript" }).first().click();
  await page.getByRole("button", { name: "Edit transcript" }).click();
  await page.getByLabel("Paragraph 1 speaker").selectOption({ label: "Doctor" });
  await page.getByRole("button", { name: /Save as revision/ }).click();
  await expect(page.getByText("Doctor (labeled by you)").first()).toBeVisible();

  await page.getByRole("button", { name: /Review medicine/ }).click();
  await expect(step("Step 1 of 3")).toBeVisible();

  await page.getByLabel("Medicine name, exactly as said").fill("Metformin");
  await page.getByLabel("Strength amount").fill("500");
  await page.getByLabel("Strength unit").fill("mg");
  await page.getByLabel("Dose amount").fill("1");
  await page.getByLabel("Dose unit").fill("tablet");
  await page.getByRole("radiogroup", { name: "How often" }).getByRole("radio", { name: "Daily", exact: true }).click();
  await page.getByRole("radiogroup", { name: "Before, after or with" }).getByRole("radio", { name: "After", exact: true }).click();
  await page.getByRole("radiogroup", { name: "Meal" }).getByRole("radio", { name: "Breakfast" }).click();

  for (const [quote, field] of [
    ["Metformin", "Medicine name"],
    ["500 mg", "Strength"],
    ["1 tablet", "Dose"],
    ["daily", "Frequency"],
    ["after breakfast", "Timing with meals"],
  ] as const) {
    await selectTranscriptQuote(page, quote);
    await page.getByRole("button", { name: `Use selected words for ${field}` }).click();
  }

  await page.getByRole("button", { name: "Next" }).click();
  await expect(step("Step 2 of 3")).toBeVisible();

  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
  for (const box of await page.locator("main input[type=checkbox]").all()) await box.check();
  await page.getByRole("radio", { name: "Checked against the written prescription" }).click();
  await page.getByRole("button", { name: "Next" }).click();

  await expect(step("Step 3 of 3")).toBeVisible();
  await page.getByRole("button", { name: /Add to .* care plan/ }).click();
  await expect(page.getByText("It now appears on Today and in Medicines.")).toBeVisible();

  await page.goto("/medicines");
  await page.reload();
  await expect(page.getByText("Metformin").first()).toBeVisible();

  const apiRequests = requests.filter((url) => new URL(url).pathname.startsWith("/api/"));
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
});
