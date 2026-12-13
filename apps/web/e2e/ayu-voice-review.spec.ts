import { expect, test } from "@playwright/test";
import { enableConnected, enableDeviceOnly } from "./helpers/processing";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

test("reviews individual suggestions and opens the saved task from the common Ayu mic panel", async ({ page }) => {
  test.setTimeout(120_000);
  const bloodTest = "Please get a blood test before the next visit.";
  const medicineCourse = "Finish the antibiotic course.";
  const appDialog = (name: string) => page.getByRole("dialog", { name, exact: true });
  const provider = (name: string, state: "ready" | "disabled") => ({ provider: name, mode: "local", state });
  await page.route("**/api/health", (route) => route.fulfill({
    json: {
      schemaVersion: "1.0", status: "unavailable", stt: provider("faster-whisper", "disabled"),
      tts: provider("piper", "disabled"), extraction: provider("rules", "ready"),
    },
  }));
  await page.route("**/api/extract", (route) => route.fulfill({
    json: {
      schemaVersion: "1.0", mode: "rules", revision: 1, requestId: "10000000-0000-4000-8000-000000000012",
      candidates: [], warnings: [],
    },
  }));
  // The visit-task rules still find source-backed tasks when E5 is unavailable.
  for (const endpoint of ["question-matches", "speak"]) {
    await page.route(`**/api/${endpoint}`, (route) => route.fulfill({ status: 503, json: {} }));
  }
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(appDialog("Welcome to Sva")).toBeHidden();
  await enableConnected(page);
  await page.goto("/");

  async function askAyu(phrase: string) {
    // The older Ayu sheet opens from the consultation mascot; the shell buttons open voice mode.
    await page.goto("/consultation/");
    await page.getByRole("region", { name: "Record consultation", exact: true }).getByRole("button", { name: "Talk to Ayu" }).click();
    const question = appDialog("Talk to Ayu").getByRole("textbox", { name: "Type your question" });
    await question.fill(phrase);
    await question.press("Enter");
  }

  await askAyu("Open consultation");
  await expect(page).toHaveURL(/\/consultation\/?$/, { timeout: 30_000 });
  await page.getByRole("button", { name: "Type or use a demo" }).click();
  await page.getByRole("textbox", { name: "Transcript" }).fill(`${bloodTest} ${medicineCourse} Do not get a scan.`);
  await page.getByText("Keep on this device", { exact: true }).click();
  await expect(page.getByRole("switch", { name: /Keep on this device/ })).toBeChecked();
  await page.getByRole("button", { name: "Add the transcript" }).click();
  await page.getByRole("button", { name: "Hear suggested tasks with Ayu" }).click();
  const review = page.getByRole("region", { name: "Review suggested tasks with Ayu" });
  await expect(review.getByRole("heading")).toBeFocused();
  const command = review.getByRole("textbox", { name: "Type an Ayu command" });
  await command.fill("Hear the quote");
  await command.press("Enter");
  await expect(review.getByRole("status").filter({ hasText: "Transcript quote." })).toContainText(bloodTest);
  await command.fill("Add this task");
  await command.press("Enter");
  await expect(review.getByRole("status").filter({ hasText: "Added to your visit tasks." })).toContainText(bloodTest);
  await expect(review.locator("q")).toHaveText(medicineCourse);
  await review.getByRole("button", { name: "Skip this task" }).click();
  await expect(review.getByRole("status").filter({ hasText: "reached the end" })).toBeVisible();
  await review.getByRole("button", { name: "Finish voice review" }).click();

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await askAyu("What should I do before my next visit?");
  const walkthrough = appDialog("Visit tasks with Ayu");
  await expect(walkthrough.getByRole("heading", { name: bloodTest })).toBeFocused();
  await expect(walkthrough.getByRole("heading", { name: medicineCourse })).toHaveCount(0);
  await expect(walkthrough.getByRole("heading", { name: /scan/i })).toHaveCount(0);
  await walkthrough.getByRole("button", { name: "Show transcript quote" }).click();
  await expect(walkthrough.locator("blockquote")).toHaveText(bloodTest);
});

test("uses the browser microphone path before routing a recognized command", async ({ page }) => {
  test.setTimeout(90_000);
  await page.context().grantPermissions(["microphone"]);
  const stt = { provider: "faster-whisper", mode: "local", state: "ready" };
  const tts = { provider: "piper", mode: "local", state: "ready" };
  const extraction = { provider: "rules", mode: "local", state: "ready" };
  await page.route("**/api/health", (route) => route.fulfill({
    json: { schemaVersion: "1.0", status: "ready", stt, tts, extraction },
  }));
  await page.route("**/vad/**", (route) => route.abort());
  await page.route("**/api/transcribe", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataBuffer()?.length).toBeGreaterThan(1000);
    await route.fulfill({
      json: {
        schemaVersion: "1.0", requestId: "10000000-0000-4000-8000-000000000010", source: "local",
        localeDetected: "en-IN", durationMs: 1000, warnings: [], segments: [{
          id: "10000000-0000-4000-8000-000000000011", text: "Open medicines", startMs: 0, endMs: 900,
          speaker: "unknown", attributionSource: "none",
        }],
      },
    });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableConnected(page);
  await page.goto("/");
  // The older Ayu sheet opens from the consultation mascot; the shell buttons open voice mode.
  await page.goto("/consultation/");
  await page.getByRole("region", { name: "Record consultation", exact: true }).getByRole("button", { name: "Talk to Ayu" }).click();
  const dialog = page.getByRole("dialog", { name: "Talk to Ayu", exact: true });
  await dialog.getByRole("button", { name: "Speak", exact: true }).click();
  const stop = dialog.getByRole("button", { name: "Stop", exact: true });
  await expect(stop).toBeVisible({ timeout: 25_000 });
  // MediaRecorder needs a short clip before it can produce a non-empty upload.
  await expect(dialog.getByText(/0:01/).first()).toBeVisible({ timeout: 5000 });
  await stop.click();
  await expect(page).toHaveURL(/\/medicines\/?$/, { timeout: 30_000 });
  await expect(dialog).toBeHidden();
});

test("replaces an unconfirmed symptom draft on the next typed Ayu request", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  // Device only shows the sheet's text box without the "Type instead" step.
  await enableDeviceOnly(page);
  // The older Ayu sheet opens from the consultation mascot; the shell buttons open voice mode.
  await page.goto("/consultation/");
  await page.getByRole("region", { name: "Record consultation", exact: true }).getByRole("button", { name: "Talk to Ayu" }).click();
  const panel = page.getByRole("dialog", { name: "Talk to Ayu", exact: true });
  const question = panel.getByRole("textbox", { name: "Type your question" });
  for (const phrase of ["I have a cough", "I have a fever"]) {
    await question.fill(phrase);
    await question.press("Enter");
    await expect(panel.locator("textarea")).toHaveValue(phrase);
  }
});
