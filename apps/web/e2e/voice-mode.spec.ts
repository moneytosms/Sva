import { expect, test } from "@playwright/test";
import { enableDeviceOnly } from "./helpers/processing";

const SHOTS = process.env.VOICE_SHOTS;

test("voice mode: enter, ask, reload, leave", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();

  // Device only shows the text box at once and keeps these turns on the phone.
  await enableDeviceOnly(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  const voice = page.getByRole("dialog", { name: "Talk to Ayu" });
  await expect(voice).toBeVisible();

  await voice.getByRole("textbox", { name: "Or type your question" }).fill("what are my medicines");
  await voice.getByRole("button", { name: "Send" }).click();
  await expect(voice.locator('[data-kind="medicines"]')).toBeVisible();
  await expect(voice.locator('[data-kind="medicines"]')).toContainText("Amlodipine");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/voice-medicines.png` });

  // Urgent words show the 112 message and nothing else.
  await voice.getByRole("textbox", { name: "Or type your question" }).fill("I have chest pain");
  await voice.getByRole("button", { name: "Send" }).click();
  await expect(voice.getByRole("link", { name: /112/ })).toBeVisible();
  await expect(voice.locator('[data-kind="medicines"]')).toBeHidden();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/voice-urgent.png` });

  await page.reload();
  await expect(voice).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/voice-ready.png` });

  await page.goBack();
  await expect(voice).toBeHidden();
  await expect(page.getByRole("button", { name: "Talk to Ayu", exact: true }).first()).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/app-header.png` });

  await page.goto("/?voice=1");
  await expect(voice).toBeVisible();
  await voice.getByRole("button", { name: "Switch to app" }).click();
  await expect(voice).toBeHidden();
  await page.reload();
  await expect(voice).toBeHidden();
});

test("voice mode: opens another screen only after the reply has been shown", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  // Device only shows the text box at once and keeps these turns on the phone.
  await enableDeviceOnly(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  const voice = page.getByRole("dialog", { name: "Talk to Ayu" });
  await voice.getByRole("textbox", { name: "Or type your question" }).fill("open my medicines");
  await voice.getByRole("button", { name: "Send" }).click();
  // No speech server here, so the caption holds the screen before it moves on.
  await expect(voice.getByText("Opening it.")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(voice).toBeVisible();
  await expect(voice).toBeHidden({ timeout: 8000 });
  await expect(page).toHaveURL(/\/medicines\/$/);
});

test("voice mode: a visit that cannot be recorded offers the labelled sample", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableDeviceOnly(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  const voice = page.getByRole("dialog", { name: "Talk to Ayu" });
  // Device only, so recording cannot be transcribed.
  await voice.getByRole("textbox", { name: "Or type your question" }).fill("start listening");
  await voice.getByRole("button", { name: "Send" }).click();
  await voice.getByRole("button", { name: "Use a sample consultation" }).click();
  await expect(voice.getByText("Sample consultation", { exact: true }).first()).toBeVisible();
  await expect(voice.locator('[data-kind="transcript"]')).toContainText("metformin");
});

test("voice mode on a device-only install: no consent sheet, offers the processing setting", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableDeviceOnly(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  const voice = page.getByRole("dialog", { name: "Talk to Ayu" });
  await voice.getByRole("textbox", { name: "Or type your question" }).fill("tell me something about my day");
  await voice.getByRole("button", { name: "Send" }).click();
  await expect(voice.getByText("Ayu needs the Sva server to answer this.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow" })).toBeHidden();
  await voice.getByRole("button", { name: "Use the Sva server" }).click();
  await expect(voice).toBeHidden();
  await expect(page).toHaveURL(/\/settings\/processing\/$/);
  await expect(page.getByRole("heading", { name: "Where processing happens" }).first()).toBeVisible();
});
