import { expect, type Locator, test } from "@playwright/test";
import { enableDeviceOnly } from "./helpers/processing";

const SHOTS = process.env.VOICE_SHOTS;

// Typing is collapsed behind the keyboard button.
const type = async (voice: Locator, words: string) => {
  const box = voice.getByRole("textbox", { name: "Or type your question" });
  const keyboard = voice.getByRole("button", { name: "Type instead" });
  await expect(box.or(keyboard).first()).toBeVisible();
  if (!(await box.isVisible())) await keyboard.click();
  await box.fill(words);
};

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

  await type(voice, "what are my medicines");
  await voice.getByRole("button", { name: "Send" }).click();
  await expect(voice.locator('[data-kind="medicines"]')).toBeVisible();
  await expect(voice.locator('[data-kind="medicines"]')).toContainText("Amlodipine");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/voice-medicines.png` });

  // Urgent words show the 112 message and nothing else.
  await type(voice, "I have chest pain");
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
  await type(voice, "open my medicines");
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
  await type(voice, "start listening");
  await voice.getByRole("button", { name: "Send" }).click();
  await voice.getByRole("button", { name: "Use a sample consultation" }).click();
  await expect(voice.getByText("Sample consultation", { exact: true }).first()).toBeVisible();
  await expect(voice.locator('[data-kind="transcript"]')).toContainText("metformin");
});

test("voice mode on a device-only install: no consent sheet, says voice is off", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableDeviceOnly(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  const voice = page.getByRole("dialog", { name: "Talk to Ayu" });
  const off = voice.getByText("Voice is off while processing stays on this device.");
  await expect(off).toBeVisible();
  await expect(voice.getByRole("button", { name: "Use the Sva server" })).toBeHidden();
  // Typed chat keeps working.
  await type(voice, "what are my medicines");
  await voice.getByRole("button", { name: "Send" }).click();
  await expect(voice.locator('[data-kind="medicines"]')).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow" })).toBeHidden();

  // The header switch goes back to the app and returns to voice.
  await voice.getByRole("button", { name: "Switch to app" }).click();
  await expect(voice).toBeHidden();
  await page.getByRole("button", { name: "Voice", exact: true }).click();
  await voice.getByRole("link", { name: "Change in Settings" }).click();
  await expect(voice).toBeHidden();
  await expect(page).toHaveURL(/\/settings\/processing\/$/);
});

test("voice mode: offers Sarvam once, and Not now is remembered until reload", async ({ page }) => {
  const local = { status: { provider: "faster-whisper", mode: "local", state: "ready" }, locales: ["en-IN"] };
  await page.route("**/api/capabilities", (route) =>
    route.fulfill({
      json: {
        schemaVersion: "1.0",
        stt: local,
        tts: { status: { provider: "espeak-ng", mode: "local", state: "ready" }, locales: ["en-IN"] },
        extraction: { provider: "rules", mode: "local", state: "ready" },
        fixturesAvailable: true,
        externalProvidersAllowed: true,
        cloud: { provider: "sarvam", userKeysAllowed: false },
        limits: { maxUploadBytes: 1024, maxConsultationSeconds: 120, maxCommandSeconds: 30, maxSpeakChars: 500 },
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  const voice = page.getByRole("dialog", { name: "Talk to Ayu" });
  const offer = voice.getByRole("heading", { name: "Clearer voice with Sarvam" });
  await expect(offer).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/voice-sarvam.png` });
  await voice.getByRole("button", { name: "Not now" }).click();
  await expect(offer).toBeHidden();

  await voice.getByRole("button", { name: "Switch to app" }).click();
  await expect(voice).toBeHidden();
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  await expect(voice.getByRole("button", { name: "Type instead" })).toBeVisible();
  await expect(offer).toBeHidden();
});
