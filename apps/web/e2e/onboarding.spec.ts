import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers/errors";

test("first visit: welcome, sample profiles, Today at 360x800", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Your health, in your words." })).toBeVisible();
  await page.getByRole("button", { name: /Meet the sample profiles/ }).click();

  // Today replaces the welcome once the sample profiles exist.
  await expect(page.getByRole("heading", { name: "Your health, in your words." })).toBeHidden();
  await expect(page.locator("main")).toBeVisible();
  await expect(page.getByRole("link", { name: /Consultation/i }).first()).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
