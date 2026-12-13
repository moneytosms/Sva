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
