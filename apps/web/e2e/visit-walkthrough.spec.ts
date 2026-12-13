import { expect, test, type Page } from "@playwright/test";
import { enableConnected } from "./helpers/processing";
import { MESSAGES } from "../lib/i18n/all";
import { createT } from "../lib/i18n/t";
import type { LocaleCode } from "../lib/i18n/types";

const FIRST = "10000000-0000-4000-8000-000000000001";
const SECOND = "10000000-0000-4000-8000-000000000002";
const CONSULTATION = "10000000-0000-4000-8000-000000000003";
const SEGMENT = "10000000-0000-4000-8000-000000000004";
const AT = "2026-12-11T12:00:00.000Z";
const BLOOD = "Get a blood test before your next visit.";
const SCAN = "Arrange an ultrasound";

async function seed(page: Page, locale: LocaleCode) {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableConnected(page);
  // Only test setup writes directly. Every interaction being verified below
  // uses the browser's production controls and repositories.
  await page.evaluate(async ({ locale, FIRST, SECOND, CONSULTATION, SEGMENT, AT, BLOOD, SCAN }) => {
    const open = indexedDB.open("sva");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["profiles", "consultations", "transcriptRevisions"], "readwrite");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
      const profiles = tx.objectStore("profiles");
      const sample = profiles.get("5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c01");
      sample.onsuccess = () => {
        const id = sample.result.id;
        profiles.put({ ...sample.result, locale, visitTasks: [
          { id: FIRST, text: BLOOD, dueDate: "2026-12-22", completed: false,
            source: { consultationId: CONSULTATION, revision: 1, segmentId: SEGMENT } },
          { id: SECOND, text: SCAN, dueDate: null, completed: false },
        ] });
        tx.objectStore("consultations").put({ id: CONSULTATION, profileId: id, source: "manual",
          fixtureId: null, locale: "en-IN", retained: true, consentId: null, status: "draft",
          createdAt: AT, updatedAt: AT, latestRevision: 1 });
        tx.objectStore("transcriptRevisions").put({ profileId: id, consultationId: CONSULTATION, source: "manual",
          locale: "en-IN", savedAt: AT, revision: 1, segments: [{
            id: SEGMENT, text: BLOOD, speaker: "doctor", attributionSource: "user_labeled", startMs: null, endMs: null,
          }] });
      };
    });
  }, { locale, FIRST, SECOND, CONSULTATION, SEGMENT, AT, BLOOD, SCAN });
  await page.goto("/appointments");
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
}

const scenarios = [
  { locale: "en-IN", launch: "Review visit tasks with Ayu", next: "Next task", previous: "Previous task", find: "Mark blood work done", confirm: "Confirm" },
  { locale: "ml-IN", launch: "സന്ദർശന ചുമതലകൾ Ayu-വിനൊപ്പം പരിശോധിക്കുക", next: "അടുത്ത കാര്യം", previous: "മുമ്പത്തെ കാര്യം", find: "രക്തപരിശോധന പൂർത്തിയായി അടയാളപ്പെടുത്തുക", confirm: "സ്ഥിരീകരിക്കുക" },
  { locale: "hi-IN", launch: "मुलाकात के काम Ayu के साथ देखें", next: "अगला काम", previous: "पिछला काम", find: "खून की जाँच को पूरा करें", confirm: "पुष्टि करें" },
] as const;

for (const { locale, launch, next, previous, find, confirm } of scenarios) {
  test(`walkthrough speaks through accessible controls and confirms safely in ${locale}`, async ({ page }) => {
    test.setTimeout(90_000);
    const t = createT(locale, MESSAGES);
    let rankings = 0;
    await page.route("**/api/question-matches", async (route) => {
      expect(route.request().postDataJSON()).toEqual({
        passages: [BLOOD, SCAN],
        questions: [{ text: expect.stringMatching(/^Find the visit task about .+/), candidates: [0, 1] }],
      });
      rankings++;
      await route.fulfill({ json: { matches: [0] } });
    });
    await seed(page, locale);
    expect(t("walkthrough.open")).toBe(launch);
    const launcher = page.getByRole("button", { name: launch, exact: true });
    await launcher.press("Enter");
    const dialog = page.getByRole("dialog", { name: t("walkthrough.title") });
    const task = dialog.getByRole("heading", { name: BLOOD });
    await expect(task).toBeFocused();
    const tree = await dialog.ariaSnapshot();
    expect(tree).toContain(t("walkthrough.source"));
    expect(tree).toContain(t("walkthrough.mark"));
    await expect(dialog.getByRole("checkbox", { name: t("walkthrough.voiceOptIn") })).not.toBeChecked();

    const command = dialog.getByRole("textbox", { name: t("walkthrough.typed") });
    async function say(text: string) {
      await command.fill(text);
      await command.press("Enter");
    }
    await say(next);
    await expect(dialog.getByRole("heading", { name: SCAN })).toBeVisible();
    await say(previous);
    await expect(task).toBeVisible();
    await dialog.getByRole("button", { name: t("walkthrough.source") }).press("Enter");
    await expect(dialog.getByRole("heading", { name: t("walkthrough.sourceHeading") })).toBeFocused();
    await expect(dialog.locator("blockquote")).toHaveText(BLOOD);
    await expect(dialog.locator("blockquote")).toHaveAttribute("lang", "en-IN");
    await expect(dialog.getByText(t("walkthrough.doctor"))).toBeVisible();

    await say(find);
    await expect(dialog.getByText(t("walkthrough.permission"))).toBeVisible();
    expect(rankings).toBe(0);
    await dialog.getByRole("checkbox", { name: t("walkthrough.searchConsent") }).check();
    await say(find);
    const confirmTitle = dialog.getByRole("heading", { name: t("walkthrough.confirmTitle") });
    await expect(confirmTitle).toBeFocused();
    await expect(confirmTitle).toHaveAccessibleDescription(t("walkthrough.confirmPrompt", { task: BLOOD }));
    expect(rankings).toBe(1);
    await dialog.getByRole("button", { name: t("walkthrough.cancel"), exact: true }).press("Enter");
    await expect(dialog.getByRole("button", { name: t("walkthrough.mark") })).toBeFocused();
    expect(await page.getByRole("checkbox", { name: BLOOD, includeHidden: true }).isChecked()).toBe(false);

    await dialog.getByRole("button", { name: t("walkthrough.mark") }).press("Enter");
    await expect(confirmTitle).toBeFocused();
    await say(confirm);
    await expect(dialog.getByText(t("walkthrough.saved", { task: BLOOD }))).toBeVisible();
    await expect(dialog.getByRole("heading", { name: SCAN })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(launcher).toBeFocused();
    await page.reload();
    await expect(page.getByRole("checkbox", { name: BLOOD })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: SCAN })).not.toBeChecked();
  });
}
