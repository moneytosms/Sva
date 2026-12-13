import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers/errors";
import { enableConnected } from "./helpers/processing";

const seg1 = "Take Metformin 500 mg 1 tablet daily after breakfast for 5 days.";
const seg2 = "Come back after 10 days at 10 am at City Clinic.";
const seg3 = "Drink plenty of water and walk for 20 minutes.";
const seg4 = "Should I take this before or after tea?";

test("autofill review: automatic extraction, inline edit, one-tap confirm, advice, questions, and reload persistence", async ({ page }, info) => {
  const errors = collectErrors(page);

  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
  await page.route("**/api/health", (route) =>
    route.fulfill({ json: { status: "ok", extraction: true, stt: false, tts: false } }),
  );
  await page.route("**/api/capabilities", (route) =>
    route.fulfill({ json: { extraction: true, stt: false, tts: false, externalProvidersAllowed: false, ttsLocales: [] } }),
  );
  await page.route("**/api/question-matches", (route) =>
    route.fulfill({ json: { matches: [] } }),
  );
  await page.route("**/api/auth/**", (route) => route.fulfill({ json: null }));
  await page.route("**/api/v1/**", (route) => route.fulfill({ json: {} }));

  await page.route("**/api/extract", async (route) => {
    const body = route.request().postDataJSON() as {
      revision?: number;
      segments?: { id: string; text: string }[];
    } | null;
    const rev = body?.revision ?? 1;
    const segs = body?.segments ?? [];
    const s1 = segs[0]?.id ?? "10000000-0000-4000-8000-000000000001";
    const s2 = segs[1]?.id ?? "10000000-0000-4000-8000-000000000002";
    const s3 = segs[2]?.id ?? "10000000-0000-4000-8000-000000000003";
    const s4 = segs[3]?.id ?? "10000000-0000-4000-8000-000000000004";

    const ev = (segmentId: string, text: string, quote: string) => {
      const startChar = text.indexOf(quote);
      return { segmentId, revision: rev, startChar, endChar: startChar + quote.length, quote };
    };
    const missing = { status: "missing", origin: "extraction", evidence: null, value: null };
    const present = (segmentId: string, text: string, quote: string, value: unknown) => ({
      status: "present",
      origin: "extraction",
      evidence: ev(segmentId, text, quote),
      value,
    });

    await route.fulfill({
      json: {
        schemaVersion: "1.0",
        requestId: "10000000-0000-4000-8000-000000000012",
        revision: rev,
        mode: "llm",
        candidates: [
          {
            id: "10000000-0000-4000-8000-000000000021",
            uncertainty: [],
            kind: "medication",
            name: present(s1, seg1, "Metformin", "Metformin"),
            strength: present(s1, seg1, "500 mg", { value: 500, unit: "mg", raw: "500 mg" }),
            dose: present(s1, seg1, "1 tablet", { value: 1, unit: "tablet", raw: "1 tablet" }),
            frequency: present(s1, seg1, "daily", "daily"),
            weekday: missing,
            mealTiming: present(s1, seg1, "after breakfast", { relation: "after", meal: "breakfast" }),
            explicitTimes: missing,
            startDate: missing,
          },
          {
            id: "10000000-0000-4000-8000-000000000022",
            uncertainty: [],
            kind: "follow_up",
            date: present(s2, seg2, "after 10 days", "2026-12-23"),
            time: present(s2, seg2, "10 am", "10:00"),
            facility: present(s2, seg2, "City Clinic", "City Clinic"),
          },
        ],
        warnings: [],
        advice: [{ text: "Walk daily", segmentId: s3, quote: "walk for 20 minutes" }],
        questions: [{ text: seg4, segmentId: s4 }],
        offTopicSegmentIds: [],
      },
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableConnected(page);

  await page.goto("/consultation");
  await page.getByRole("button", { name: "Type or use a demo" }).click();
  await page.getByRole("textbox", { name: "Transcript" }).fill([seg1, seg2, seg3, seg4].join("\n\n"));
  await page.getByText("Keep on this device", { exact: true }).click();
  await page.getByRole("button", { name: "Add the transcript" }).click();

  // Label speaker as Doctor so items can be verified.
  await page.getByRole("button", { name: "Open transcript" }).first().click();
  await page.getByRole("button", { name: "Edit transcript" }).click();
  for (let i = 1; i <= 4; i++) {
    await page.getByLabel(`Paragraph ${i} speaker`).selectOption({ label: "Doctor" });
  }
  await page.getByRole("button", { name: /Save as revision/ }).click();
  await expect(page.getByText("Doctor (labeled by you)").first()).toBeVisible();

  // Autofill review opens already filled with no manual extract step.
  const reviewRegion = page.getByRole("region", { name: "Review what was found" });
  await expect(reviewRegion.getByText("0 of 2 checked")).toBeVisible();

  const medCard = reviewRegion.getByRole("article", { name: "Metformin" });
  await expect(medCard).toBeVisible();
  await expect(medCard.getByText(/for 5 days/)).toBeVisible();

  // Tap to see quote.
  await medCard.getByRole("button", { name: "See quote for Medicine name" }).click();
  await expect(medCard.locator("q", { hasText: "Metformin" })).toBeVisible();

  // Inline edit dose and confirm all fields with one tap.
  await medCard.getByRole("button", { name: "Edit Dose" }).click();
  await medCard.getByLabel("Dose amount").fill("2");
  await medCard.getByRole("button", { name: "Done", exact: true }).click();

  const snap = async (name: string) => {
    const path = info.outputPath(name + ".png");
    await page.screenshot({ path, animations: "disabled", fullPage: true });
    await info.attach(name, { path, contentType: "image/png" });
  };
  await snap("autofill-review-filled");

  for (const box of await medCard.getByRole("checkbox").all()) {
    await box.click();
  }
  await medCard.getByRole("radio", { name: "Checked against the written prescription" }).click();
  await medCard.getByRole("button", { name: /Add to .* care plan/ }).click();
  await expect(reviewRegion.getByText("1 of 2 checked")).toBeVisible();

  // Verify follow-up card.
  const fuCard = reviewRegion.getByRole("article", { name: /Follow-up/ });
  for (const box of await fuCard.getByRole("checkbox").all()) {
    await box.click();
  }
  await fuCard.getByRole("radio", { name: "Checked against the written prescription" }).click();
  await fuCard.getByRole("button", { name: "Add follow-up reminder" }).click();
  await expect(reviewRegion.getByText("All 2 checked")).toBeVisible();

  // Advice and questions for next time.
  await expect(reviewRegion.getByText("walk for 20 minutes")).toBeVisible();
  await reviewRegion.getByRole("button", { name: "Add to questions" }).click();
  await expect(reviewRegion.getByText("Added", { exact: true })).toBeVisible();
  await snap("autofill-review-verified");

  // Persistence across reload.
  await page.reload();
  await expect(page.getByRole("region", { name: "Review what was found" }).getByText("All 2 checked")).toBeVisible();
  await expect(page.getByRole("region", { name: "Review what was found" }).getByText("Added", { exact: true })).toBeVisible();

  expect(errors).toEqual([]);
});
