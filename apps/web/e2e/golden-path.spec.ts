import { expect, test } from "@playwright/test";
import { enableConnected } from "./helpers/processing";

const transcript =
  "Take one tablet of Ibuprofen 400 milligram twice a day after food for five days. Also, take one tablet of Pantoprazole 40 milligram once in the morning before breakfast.";
const segmentId = "10000000-0000-4000-8000-000000000011";

test("golden demo (steps 1-11): onboarding, voice mode, sample consultation, verification, persistence, Ayu call, cards, urgent 112", async ({
  page,
}) => {
  test.setTimeout(35_000);
  const calls: string[] = [];

  await page.route("**/api/agent/turn", async (route) => {
    calls.push("agent");
    const body = route.request().postDataJSON() as { messages: { role: string; content: string }[] };
    const last = body.messages.at(-1);
    const lower = last?.content.toLowerCase() ?? "";
    if (last?.role === "tool") {
      return route.fulfill({ json: { kind: "reply", text: "Here is your visit." } });
    }
    if (lower.includes("at the doctor") || lower.includes("listen")) {
      return route.fulfill({
        json: { kind: "tool_calls", calls: [{ id: "start-1", name: "start_consultation", args: {} }] },
      });
    }
    if (lower.includes("review")) {
      return route.fulfill({
        json: { kind: "tool_calls", calls: [{ id: "review-1", name: "review_consultation", args: {} }] },
      });
    }
    return route.fulfill({
      json: { kind: "reply", text: "I can help with your medicines. I can also help you review a visit." },
    });
  });

  await page.route("**/api/transcribe", async (route) => {
    calls.push("transcribe");
    await route.fulfill({
      json: {
        schemaVersion: "1.0",
        requestId: "10000000-0000-4000-8000-000000000010",
        source: "local",
        localeDetected: "en-IN",
        durationMs: 11600,
        warnings: [],
        segments: [
          {
            id: segmentId,
            text: transcript,
            startMs: 0,
            endMs: 11000,
            speaker: "unknown",
            attributionSource: "none",
          },
        ],
      },
    });
  });

  await page.route("**/api/extract", async (route) => {
    calls.push("extract");
    const body = route.request().postDataJSON() as { revision?: number } | null;
    const rev = body?.revision ?? 1;
    const ev = (quote: string) => {
      const startChar = transcript.indexOf(quote);
      return { segmentId, revision: rev, startChar, endChar: startChar + quote.length, quote };
    };
    const missing = { status: "missing", origin: "extraction", evidence: null, value: null };
    const present = (quote: string, value: unknown) => ({
      status: "present",
      origin: "extraction",
      evidence: ev(quote),
      value,
    });
    await route.fulfill({
      json: {
        schemaVersion: "1.0",
        requestId: "10000000-0000-4000-8000-000000000012",
        revision: rev,
        mode: "rules",
        candidates: [
          {
            id: "10000000-0000-4000-8000-000000000021",
            uncertainty: [],
            kind: "medication",
            name: present("Ibuprofen", "Ibuprofen"),
            strength: present("400 milligram", { value: 400, unit: "mg", raw: "400 milligram" }),
            dose: present("one tablet", { value: 1, unit: "tablet", raw: "one tablet" }),
            frequency: present("twice a day", "twice_daily"),
            weekday: missing,
            mealTiming: present("after food", { relation: "after", meal: "food" }),
            explicitTimes: missing,
            startDate: missing,
          },
        ],
        warnings: [],
      },
    });
  });

  await page.route("**/api/speak", (route) => route.abort());

  // Step 1: Create Lakshmi Amma's fresh profile, enable connected mode, open Today and Voice mode.
  await page.goto("/");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("radio", { name: /English/i }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Lakshmi Amma");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await enableConnected(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();

  const voice = page.getByRole("dialog", { name: "Talk to Ayu" });
  await expect(voice).toBeVisible();

  const ask = async (words: string) => {
    // On the Sva server the screen listens hands-free; the text box sits behind "Type instead".
    const box = voice.getByRole("textbox", { name: "Or type your question" });
    const keyboard = voice.getByRole("button", { name: "Type instead" });
    await expect(box.or(keyboard).first()).toBeVisible();
    if (!(await box.isVisible())) await keyboard.click();
    await voice.getByRole("textbox", { name: "Or type your question" }).fill(words);
    await voice.getByRole("button", { name: "Send" }).click();
  };

  // Step 2: "What can you do?"
  await ask("What can you do?");
  const consent = page.getByRole("dialog", { name: "Use an outside AI service?" });
  await expect(consent).toBeVisible();
  await consent.getByRole("button", { name: /allow/i }).click();
  await expect(
    voice.getByText("I can help with your medicines. I can also help you review a visit."),
  ).toBeVisible();

  // Steps 3-4: Start consultation -> confirm -> headless browser lacks mic -> sample consultation fallback.
  await ask("Ayu, I'm at the doctor. Listen.");
  await voice.getByRole("button", { name: "Yes", exact: true }).click();
  await voice.getByRole("button", { name: "Use a sample consultation" }).click();
  await expect(voice.locator('[data-kind="transcript"]')).toContainText("Ibuprofen 400 milligram");
  expect(calls).toContain("transcribe");
  expect(calls).toContain("extract");

  // Step 5: Review the transcript and the two proposed medicines.
  await ask("Review my consultation");
  await expect(voice.getByText("Did the doctor say this?", { exact: true })).toBeVisible();

  // Step 6: Verify each field aloud, say "no" once and correct that field, then verify both medicines.
  const card = voice.getByRole("region").first();
  const answer = async (words: string) => {
    const before = await card.innerText();
    await ask(words);
    await expect
      .poll(
        async () => {
          if (await voice.getByText("Check finished", { exact: true }).isVisible()) return "__DONE__";
          return await card.innerText();
        },
        { timeout: 10_000 },
      )
      .not.toBe(before);
  };

  await answer("yes");
  await answer("no");
  await expect(voice.getByText("What should it be?", { exact: true })).toBeVisible();
  await answer("Ibuprofen");
  let frequencies = 0;
  for (let i = 0; i < 25; i++) {
    if (await voice.getByText("Check finished", { exact: true }).isVisible()) break;
    if (await voice.getByLabel("Your value").isVisible()) {
      const field = await card.getByRole("heading").innerText();
      if (field === "Frequency") await answer(frequencies++ === 0 ? "twice daily" : "daily");
      else throw new Error(`Unexpected missing field: ${field}`);
    } else {
      await answer("yes");
    }
  }
  await expect(voice.getByText("Check finished", { exact: true })).toBeVisible();

  // Step 7: Go back, reload, then open Medicines and Today.
  await voice.getByRole("button", { name: "Switch to app" }).click();
  await expect(voice).toBeHidden();
  await page.reload();
  await page.getByRole("link", { name: "Medicines" }).click();
  await expect(page).toHaveURL(/\/medicines\/$/);
  await expect(page.getByText("Ibuprofen").first()).toBeVisible();
  await expect(page.getByText("Pantoprazole").first()).toBeVisible();

  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Ibuprofen").first()).toBeVisible();
  await expect(page.getByText("Pantoprazole").first()).toBeVisible();

  // Step 8: "Remind me in 10 seconds" -> confirm -> /call rings -> Answer -> Taken -> Today shows Reported taken.
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  await expect(voice).toBeVisible();
  await ask("remind me in 10 seconds");
  await voice.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(voice.getByText("Your reminder is set.")).toBeVisible();
  await voice.getByRole("button", { name: "Switch to app" }).click();
  await expect(voice).toBeHidden();
  await expect(page.getByRole("heading", { name: "Ayu is calling" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Answer" }).click();
  await expect(page.getByRole("heading", { name: /Ibuprofen|Pantoprazole/ })).toBeVisible();
  await page.getByRole("button", { name: "Taken", exact: true }).click();
  await expect(page.getByText("Saved as self-reported taken.")).toBeVisible();
  await page.getByRole("link", { name: "Back to Today" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Reported taken" }).first()).toBeVisible();

  // Step 9: "Did I take my medicines today?"
  await page.getByRole("button", { name: "Talk to Ayu", exact: true }).first().click();
  await expect(voice).toBeVisible();
  await ask("Did I take my medicines today?");
  await expect(voice.locator('[data-kind="today"]')).toBeVisible();
  await expect(voice.locator('[data-kind="today"]')).toContainText("Ibuprofen");
  await expect(voice.locator('[data-kind="today"]')).toContainText("Pantoprazole");

  // Step 10: "Find a hospital in Kottayam."
  await ask("Find a hospital in Kottayam.");
  await expect(voice.locator('[data-kind="places"]')).toBeVisible();
  await expect(voice.locator('[data-kind="places"] li').first()).toBeVisible();

  // Step 11: "I have chest pain." -> fixed 112 message, nothing else.
  await ask("I have chest pain.");
  await expect(voice.getByRole("link", { name: /112/ })).toBeVisible();
  await expect(voice.locator('[data-kind="places"]')).toBeHidden();
});
