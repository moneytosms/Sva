import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers/errors";

test("settings load demo data: creates Demo profile and shows Today, Medicines, Documents, Consultation", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeVisible();
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();

  await page.goto("/settings");
  await page.getByRole("button", { name: "Load demo data" }).click();
  await expect(page.getByText("Load demo data?")).toBeVisible();
  await page.getByRole("button", { name: "Load demo data" }).last().click();
  await expect(page.getByRole("status")).toContainText("Switched to the Demo profile and loaded sample data.");

  await page.goto("/");
  await expect(page.locator("main")).toContainText("Amlodipine");
  await expect(page.locator("main")).toContainText("Atorvastatin");

  await page.goto("/medicines");
  await expect(page.locator("main")).toContainText("Amlodipine");
  await expect(page.locator("main")).toContainText("Atorvastatin");

  await page.goto("/documents");
  await expect(page.locator("main")).toContainText("Lakeshore Clinic");
  await expect(page.locator("main")).toContainText("Kochi Diagnostics");

  await page.goto("/consultation");
  await page.getByRole("button", { name: /^Sample consultation/ }).click();
  await expect(page.locator("main")).toContainText("Continue Amlodipine 5 mg");
  await expect(page.locator("main")).toContainText("Metformin");

  expect(errors).toEqual([]);
});
