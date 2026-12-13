import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers/errors";

test("first visit: welcome, sample profiles, Today at 360x800", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");

  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeVisible();
  await page.getByRole("button", { name: "Skip, try the demo" }).click();

  // Today replaces the welcome once the sample profiles exist.
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await expect(page.locator("main")).toBeVisible();
  await expect(page.getByRole("button", { name: "Talk to Ayu", exact: true }).first()).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("main path: Start, sample data, type instead lands on a filled Today at 360x800", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");

  const guide = page.getByRole("dialog", { name: "Welcome to Sva" });
  await guide.getByRole("button", { name: "Start", exact: true }).click();
  await guide.getByRole("button", { name: "Explore with sample data", exact: true }).click();
  await guide.getByRole("button", { name: "I will type instead", exact: true }).click();

  await expect(guide).toBeHidden();
  // The sample profile arrives with its medicines, so a first-time visitor has something to try at once.
  await expect(page.getByText("Amlodipine").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Nearby care" })).toBeVisible();
  expect(errors).toEqual([]);
});
