import { expect, test, type Locator, type Page } from "@playwright/test";
import { MESSAGES } from "../lib/i18n/all";
import { createT } from "../lib/i18n/t";
import type { LocaleCode } from "../lib/i18n/types";
import { collectErrors } from "./helpers/errors";

// The judge demo, in the order docs/demo-script.md gives it, on a fresh install with the default
// settings. Every step is typed: no microphone, no model, and no mock of Ayu's model route, so the
// path only uses what works when voice or the outside AI service is down. If this spec fails, the
// live demo is broken; change the script and this spec together.

const SAMPLE_PROFILE = "Meera";

const scenarios = [
  {
    locale: "en-IN",
    language: "English",
    // The doctor line of fixtures/m6/visits/en-visit-05m.json, as docs/demo-script.md pastes it.
    visit: "Continue Metformin 500 mg, one tablet after breakfast every day.",
    today: "What medicines do I take today?",
    places: "Find a hospital in Kottayam.",
    urgent: "I have chest pain.",
  },
  {
    locale: "ml-IN",
    language: "മലയാളം",
    visit: "Metformin 500 mg, ഒരു tablet ദിവസവും രാവിലെ ഭക്ഷണത്തിന് ശേഷം തുടരുക.",
    today: "ഞാൻ ഇന്ന് മരുന്ന് കഴിച്ചോ?",
    places: "കോട്ടയത്തെ ആശുപത്രി കാണിക്കൂ",
    urgent: "എനിക്ക് നെഞ്ചുവേദനയുണ്ട്, ശ്വാസം കിട്ടുന്നില്ല.",
  },
] as const;

for (const scenario of scenarios) {
  test(`judge demo path in ${scenario.locale}: onboarding, Ayu, dose, typed visit, places, 112, Nearby care`, async ({ page }) => {
    test.setTimeout(120_000);
    const t = createT(scenario.locale as LocaleCode, MESSAGES);
    const medicine = "Metformin";
    const errors = collectErrors(page);
    // Speech output is optional in the demo; without it Ayu still shows every answer as text.
    await page.route("**/api/speak", (route) => route.abort());
    const errorsBesidesSpeech = () => errors.filter((e) => !e.includes("net::ERR_FAILED"));

    // 1. Onboarding: pick the language, Start, sample data, skip the microphone.
    await page.goto("/");
    // A fresh browser opens the guide in English; picking a language renames it at once.
    const en = createT("en-IN", MESSAGES);
    const guideNames = new Set([en("onboarding.layer"), t("onboarding.layer")]);
    const guide = page.getByRole("dialog", { name: new RegExp(`^(${[...guideNames].map(escapeRegExp).join("|")})$`) });
    await expect(guide).toBeVisible();
    await page.getByRole("radio", { name: scenario.language }).check();
    await guide.getByRole("button", { name: t("onboarding.start"), exact: true }).click();
    await guide.getByRole("button", { name: t("onboarding.start.demo"), exact: true }).click();
    await guide.getByRole("button", { name: t("onboarding.mic.skip"), exact: true }).click();
    await expect(guide).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);

    // 2. Today is filled from the sample profile.
    await expect(page.getByText("Amlodipine").first()).toBeVisible();

    // 3. Ask Ayu about today. Rules on the phone answer this one, with no outside AI service.
    const voice = await openAyu(page, t);
    await ask(voice, t, scenario.today);
    await expect(voice.locator('[data-kind="today"]')).toBeVisible();
    await expect(voice.locator('[data-kind="today"]')).toContainText("Amlodipine");
    await voice.getByRole("button", { name: t("voiceMode.exit") }).click();
    await expect(voice).toBeHidden();

    // 4. Report a dose on Today.
    const reportPrefix = t("today.dose.reportAria", { name: "\u0000", when: "" }).split("\u0000")[0];
    await page.getByRole("button", { name: reportPrefix }).first().click();
    await page.getByRole("radio", { name: t("today.dose.took") }).click();
    await page.getByRole("button", { name: t("today.dose.next"), exact: true }).click();
    await page.getByRole("button", { name: t("today.dose.saveReport"), exact: true }).click();
    await expect(page.getByText(t("today.dose.saved", { status: t("today.dose.statusTaken") }))).toBeVisible();

    // 5. A typed doctor visit: mark the line as the doctor's, then verify the medicine field by field.
    await page.goto("/consultation/");
    await page.getByRole("button", { name: t("consultation.enter.toggle") }).click();
    await page.getByRole("textbox", { name: t("consultation.form.transcript") })
      .fill(scenario.visit);
    await page.getByRole("button", { name: t("consultation.form.submit") }).click();
    await page.getByRole("button", { name: t("receipt.common.openTranscript") }).first().click();
    await page.getByRole("button", { name: t("consultation.edit.start") }).click();
    await page.getByLabel(t("consultation.edit.speaker", { n: 1 })).selectOption("doctor");
    await page.getByRole("button", { name: t("consultation.edit.save", { n: 2 }) }).click();
    const doctor = t("consultation.speaker.labeled", { who: t("consultation.speaker.doctor") });
    await expect(page.getByText(doctor).first()).toBeVisible();

    const review = page.getByRole("dialog", { name: t("receipt.visitReview.title") });
    await page.getByRole("button", { name: t("receipt.visitReview.title") }).first().click();
    await review.getByRole("button", { name: t("receipt.visitReview.start"), exact: true }).click();
    await expect(review.getByRole("textbox", { name: t("receipt.med.nameLabel") })).toHaveValue(/^metformin$/i);
    const next = review.getByRole("button", { name: t("ux.step.next"), exact: true });
    await next.click();
    // Nothing is added until every field and the way it was checked are confirmed.
    await expect(next).toBeDisabled();
    for (const box of await review.getByRole("checkbox").all()) await box.check();
    await review.getByRole("radio", { name: t("receipt.method.prescriptionShort") }).click();
    await next.click();
    await review.getByRole("button", { name: t("receipt.med.addToPlan", { name: SAMPLE_PROFILE }) }).click();
    await expect(review.getByText(t("receipt.visitReview.end", { done: 1, deferred: 0, rejected: 0 }))).toBeVisible();
    await review.getByRole("button", { name: t("receipt.visitReview.finish"), exact: true }).click();
    await expect(review).toBeHidden();

    await page.goto("/medicines/");
    await expect(page.getByText(medicine).first()).toBeVisible();

    // 6. Ask Ayu for a hospital, then say an urgent phrase: the fixed 112 message comes before anything else.
    await page.goto("/");
    const ayu = await openAyu(page, t);
    await ask(ayu, t, scenario.places);
    await expect(ayu.locator('[data-kind="places"]')).toBeVisible();
    await expect(ayu.locator('[data-kind="places"] li').first()).toBeVisible();
    await ask(ayu, t, scenario.urgent);
    const alert = ayu.getByRole("alert").first();
    await expect(alert).toContainText(t("today.urgent.message"));
    await expect(alert.getByRole("link", { name: t("today.urgent.call112") })).toHaveAttribute("href", "tel:112");
    // The 112 screen replaces Ayu's controls until the person taps Back.
    await ayu.getByRole("button", { name: t("today.urgent.back"), exact: true }).click();
    await ayu.getByRole("button", { name: t("voiceMode.exit") }).click();
    await expect(ayu).toBeHidden();

    // 7. Nearby care from Today.
    await page.getByRole("link", { name: t("civic.hub.placesTitle") }).first().click();
    await expect(page).toHaveURL(/\/help\/places\/$/);
    await expect(page.getByRole("heading", { name: t("places.title") }).first()).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errorsBesidesSpeech()).toEqual([]);
  });
}

type T = ReturnType<typeof createT>;

async function openAyu(page: Page, t: T): Promise<Locator> {
  await page.getByRole("button", { name: t("shell.ayu.talk"), exact: true }).first().click();
  const voice = page.getByRole("dialog", { name: t("voiceMode.title") });
  await expect(voice).toBeVisible();
  return voice;
}

// On the Sva server the screen listens hands-free and the text box sits behind "Type instead";
// on device only the box shows at once. The demo types either way.
async function ask(voice: Locator, t: T, words: string) {
  const box = voice.getByRole("textbox", { name: t("voiceMode.type") });
  const keyboard = voice.getByRole("button", { name: t("voiceMode.keyboard") });
  await expect(box.or(keyboard).first()).toBeVisible();
  if (!(await box.isVisible())) await keyboard.click();
  await box.fill(words);
  await voice.getByRole("button", { name: t("voiceMode.send") }).click();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
