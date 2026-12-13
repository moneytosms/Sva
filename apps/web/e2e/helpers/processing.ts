import { expect, type Page } from "@playwright/test";

const SERVER = "Use the Sva server for speech and suggestions";
const DEVICE = "On this device only";

// A new install starts on the Sva server. These pick a mode whatever the current one is.
async function choose(page: Page, name: string) {
  await page.goto("/settings/processing/");
  const wanted = page.getByRole("radio", { name });
  // The stored mode is read after load; nothing is checked until then.
  await expect.poll(async () =>
    (await page.getByRole("radio", { name: SERVER }).isChecked()) || (await page.getByRole("radio", { name: DEVICE }).isChecked()),
  ).toBe(true);
  if (!(await wanted.isChecked())) {
    await wanted.click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  }
  await expect(wanted).toBeChecked();
}

export const enableConnected = (page: Page) => choose(page, SERVER);
export const enableDeviceOnly = (page: Page) => choose(page, DEVICE);
