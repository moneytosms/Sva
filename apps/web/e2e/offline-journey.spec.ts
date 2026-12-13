import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { MESSAGES } from "../lib/i18n/all";
import { createT } from "../lib/i18n/t";
import type { LocaleCode } from "../lib/i18n/types";

// #270 release scenarios 1 and 2 ("clean install in airplane mode" and "all models disabled") as a
// browser run: a typed visit, one-item review, verification, reminder, restart and the fixed 112
// message, all in device-only mode. It catches regressions on every PR; it does not close the device
// gate. The real-phone run is docs/qa/m6-offline-journey.md.

type Visit = { locale: string; turns: { text: string }[]; expected: { medications: { name: string }[] } };

const PROFILE = "Meera";
const REMINDER = "10:40";

// The 112 phrases come from fixtures/m6/safety-cases.json style inputs that the on-device urgent
// rules recognise today.
const scenarios = [
  { locale: "en-IN", language: "English", visit: "en-visit-05m", urgent: "I have crushing chest pain and I am sweating heavily right now." },
  { locale: "ml-IN", language: "മലയാളം", visit: "ml-visit-05m", urgent: "എനിക്ക് നെഞ്ചുവേദനയുണ്ട്, ശ്വാസം കിട്ടുന്നില്ല." },
] as const;

function readVisit(id: string): Visit {
  return JSON.parse(readFileSync(new URL(`../../../fixtures/m6/visits/${id}.json`, import.meta.url), "utf8")) as Visit;
}

// No service worker runs in this suite (the config blocks it), so the browser cannot load a page or a
// code chunk while offline the way an installed app can. Only these same-origin loads go back online;
// every request is still recorded and checked below.
async function fromHost(context: BrowserContext, load: () => Promise<unknown>) {
  await context.setOffline(false);
  try {
    await load();
  } finally {
    await context.setOffline(true);
  }
}

async function open(page: Page, context: BrowserContext, path: string) {
  await fromHost(context, () => page.goto(path, { waitUntil: "networkidle" }));
}

for (const { locale, language, visit: visitId, urgent } of scenarios) {
  test(`offline journey with zero /api/ requests in ${locale}`, async ({ page, context, baseURL }) => {
    test.setTimeout(150_000);
    const t = createT(locale as LocaleCode, MESSAGES);
    const visit = readVisit(visitId);
    expect(visit.locale).toBe(locale);
    const medicine = visit.expected.medications[0].name;
    const origin = new URL(baseURL ?? "https://localhost").origin;

    const requests: string[] = [];
    context.on("request", (req) => requests.push(req.url()));
    let apiAttempts = 0;
    await context.route("**/api/**", async (route) => {
      apiAttempts++;
      await route.abort();
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    // Offline and aborted loads log "Failed to load resource"; the request list below checks those.
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(`console: ${m.text()}`);
    });

    // First load is online, as on a phone that installed Sva. Device only is chosen right after onboarding.
    await page.goto("/");
    // The welcome step uses the browser's language; the screen switches as soon as a language is picked.
    await page.getByRole("radio", { name: language }).check();
    await page.getByRole("button", { name: t("onboarding.start"), exact: true }).click();
    // This journey needs its own empty profile, so it takes the own-name path instead of the sample data.
    await page.getByRole("textbox", { name: t("onboarding.who.name"), exact: true }).fill(PROFILE);
    await page.getByRole("button", { name: t("onboarding.start.ownGo"), exact: true }).click();
    await page.getByRole("button", { name: t("onboarding.mic.skip"), exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await page.waitForLoadState("networkidle");
    await page.goto("/settings/processing/", { waitUntil: "networkidle" });
    await page.getByRole("radio", { name: t("processing.option.device") }).click();
    await expect(page.getByRole("status").filter({ hasText: t("processing.saved") })).toBeVisible();
    // Only what happens after the choice must stay off the server.
    requests.length = 0;
    apiAttempts = 0;
    await context.setOffline(true);

    await open(page, context, "/settings/processing/");
    await expect(page.getByRole("radio", { name: t("processing.option.device") })).toBeChecked();

    // A 3-turn synthetic visit: greeting, reply, then the instruction.
    await open(page, context, "/consultation/");
    await page.getByRole("button", { name: t("consultation.enter.toggle") }).click();
    await page.getByRole("textbox", { name: t("consultation.form.transcript") })
      .fill(visit.turns.slice(0, 3).map((turn) => turn.text).join("\n\n"));
    await page.getByRole("button", { name: t("consultation.form.submit") }).click();
    await page.getByRole("button", { name: t("receipt.common.openTranscript") }).first().click();
    await page.getByRole("button", { name: t("consultation.edit.start") }).click();
    for (const [n, speaker] of [[1, "doctor"], [2, "patient"], [3, "doctor"]] as const) {
      await page.getByLabel(t("consultation.edit.speaker", { n })).selectOption(speaker);
    }
    await page.getByRole("button", { name: t("consultation.edit.save", { n: 2 }) }).click();
    const doctor = t("consultation.speaker.labeled", { who: t("consultation.speaker.doctor") });
    await expect(page.getByText(doctor).first()).toBeVisible();

    // One item at a time; only touch verifies.
    const review = page.getByRole("dialog", { name: t("receipt.visitReview.title") });
    await page.getByRole("button", { name: t("receipt.visitReview.title") }).click();
    await review.getByRole("button", { name: t("receipt.visitReview.start"), exact: true }).click();
    await expect(review.getByRole("textbox", { name: t("receipt.med.nameLabel") })).toHaveValue(medicine);
    const next = review.getByRole("button", { name: t("ux.step.next"), exact: true });
    await next.click();
    await expect(next).toBeDisabled();
    for (const box of await review.getByRole("checkbox").all()) await box.check();
    await review.getByRole("radio", { name: t("receipt.method.prescriptionShort") }).click();
    await next.click();
    await review.getByRole("button", { name: t("receipt.med.addToPlan", { name: PROFILE }) }).click();
    await expect(review.getByText(t("receipt.visitReview.end", { done: 1, deferred: 0, rejected: 0 }))).toBeVisible();
    await review.getByRole("button", { name: t("receipt.visitReview.finish"), exact: true }).click();
    await expect(review).toBeHidden();

    // Set its reminder time on Today.
    await open(page, context, "/");
    const timeField = page.getByLabel(t("today.dose.timeAria", { name: medicine }));
    await page.getByRole("button", { name: t("today.dose.changeTimeAria", { name: medicine }) }).click();
    await timeField.fill(REMINDER);
    await page.getByRole("listitem").filter({ has: timeField })
      .getByRole("button", { name: t("today.dose.save"), exact: true }).click();
    const dose = page.getByRole("listitem").filter({ hasText: medicine }).filter({ hasText: REMINDER });
    await expect(dose).toBeVisible();

    // Restart: everything comes back from this device.
    await fromHost(context, () => page.reload({ waitUntil: "networkidle" }));
    await expect(dose).toBeVisible();
    await open(page, context, "/medicines/");
    await expect(page.getByText(medicine).first()).toBeVisible();

    // Ask Ayu: an urgent phrase shows the fixed 112 message before anything else.
    const ayu = page.getByRole("dialog", { name: t("voiceMode.title") });
    await fromHost(context, async () => {
      await page.getByRole("button", { name: t("shell.ayu.talk"), exact: true }).first().click();
      await expect(ayu).toBeVisible();
      await page.waitForLoadState("networkidle");
    });
    await ayu.getByRole("textbox", { name: t("voiceMode.type") }).fill(urgent);
    await ayu.getByRole("button", { name: t("voiceMode.send") }).click();
    const alert = ayu.getByRole("alert").first();
    await expect(alert).toContainText(t("today.urgent.message"));
    await expect(alert.getByRole("link", { name: t("today.urgent.call112") })).toHaveAttribute("href", "tel:112");
    await page.goBack();
    await expect(ayu).toBeHidden();

    await context.setOffline(false);
    expect(apiAttempts).toBe(0);
    expect(requests.filter((url) => new URL(url).pathname.startsWith("/api/"))).toEqual([]);
    expect(requests.filter((url) => /^https?:/.test(url) && new URL(url).origin !== origin)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
