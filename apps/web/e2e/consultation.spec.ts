import { expect, test } from "@playwright/test";
import { enableConnected } from "./helpers/processing";
import { collectErrors } from "./helpers/errors";

test("the Consultation mascot opens Talk to Ayu by click or keyboard", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      document.documentElement.dataset.micRequested = "true";
      throw new DOMException("Unexpected microphone request", "NotAllowedError");
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await page.goto("/consultation/");

  const avatar = page.getByRole("region", { name: "Record consultation", exact: true })
    .getByRole("button", { name: "Talk to Ayu" });
  const ayu = page.getByRole("dialog", { name: "Talk to Ayu" });
  await avatar.click();
  await expect(ayu).toBeFocused();
  await ayu.getByRole("button", { name: "Close", exact: true }).click();
  await expect(avatar).toBeFocused();

  await avatar.press("Enter");
  await expect(ayu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ayu).toBeHidden();
  await expect(avatar).toBeFocused();
  await expect(page.locator("html")).not.toHaveAttribute("data-mic-requested", "true");
});

test("typed prescription stays a proposal until every field is verified", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableConnected(page);

  // A second tab of the same browser context reads the same device storage as the app.
  const plan = await page.context().newPage();
  const listed = async () => {
    await plan.goto("/medicines");
    // Count only once the stored list is on screen.
    await expect(plan.getByText("Amlodipine").first()).toBeVisible();
    return plan.getByText("Metformin").count();
  };

  // Every step keeps its own counter in the DOM; only the open one is visible.
  const step = (text: string) => page.locator(".steps-flow-counter:visible", { hasText: text });
  await page.goto("/consultation");
  await page.getByRole("button", { name: "Type or use a demo" }).click();
  await page.getByRole("textbox", { name: "Transcript" }).fill("Take Metformin 500 mg 1 tablet daily after breakfast");
  await page.getByRole("button", { name: "Add the transcript" }).click();

  // The proposal exists on the consultation screen but is not in the care plan.
  await expect(page.getByText("Needs verification")).toBeVisible();
  expect(await listed()).toBe(0);

  await page.getByRole("button", { name: "Open transcript" }).first().click();
  await page.getByRole("button", { name: "Edit transcript" }).click();
  await page.getByLabel("Paragraph 1 speaker").selectOption({ label: "Doctor" });
  await page.getByRole("button", { name: /Save as revision/ }).click();
  await expect(page.getByText("Doctor (labeled by you)").first()).toBeVisible();

  await page.getByRole("button", { name: /Review medicine/ }).click();
  await expect(step("Step 1 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(step("Step 2 of 3")).toBeVisible();

  // Next stays disabled until every field and a method are confirmed.
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  for (const box of await page.locator("main input[type=checkbox]").all()) await box.check();
  await page.getByRole("radio", { name: "Checked against the written prescription" }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(step("Step 3 of 3")).toBeVisible();
  expect(await listed()).toBe(0);
  await page.getByRole("button", { name: /Add to .* care plan/ }).click();

  await expect.poll(listed, { timeout: 15_000 }).toBeGreaterThan(0);
  await plan.goto("/");
  await expect(plan.getByText("Metformin").first()).toBeVisible();

  expect(errors).toEqual([]);
});
