import { expect, type Page } from "@playwright/test";

// A new install starts device-only. Exercise the real opt-in before testing
// features that need Sva's server, including those with mocked responses.
export async function enableConnected(page: Page) {
  await page.goto("/settings/processing/");
  await expect(page.getByRole("radio", { name: "On this device only" })).toBeChecked();
  const server = page.getByRole("radio", { name: "Use the Sva server for speech and suggestions" });
  await server.click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await expect(server).toBeChecked();
}
