import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers/errors";

test("a sample consultation reaches proposals and survives back and reload", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await page.goto("/consultation/");
  await page.getByRole("button", { name: "Use a sample consultation" }).click();
  await expect(page.getByText(/Sample consultation/).first()).toBeAttached();
  await expect(page.getByRole("button", { name: /Review medicine/ })).toBeVisible();
  const transcript = page.getByText(/metformin 500 milligram/i).first();
  await expect(transcript).toBeAttached();

  await page.getByRole("button", { name: "Back to transcripts" }).click();
  await page.reload();
  const resume = page.getByRole("region", { name: "You have a visit to review" });
  await expect(resume).toContainText("Sample consultation");
  await resume.getByRole("button", { name: "Review visit" }).click();
  await expect(transcript).toBeAttached();
  await expect(page.getByRole("button", { name: /Review medicine/ })).toBeVisible();
  expect(errors).toEqual([]);
});
