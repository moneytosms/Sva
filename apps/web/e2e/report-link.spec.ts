import { expect, test } from "@playwright/test";
import { enableConnected } from "./helpers/processing";

const TITLE = "Get a blood test before your next visit.";

test("chooses the dated CBC by command, cancels, then attaches the chosen report and marks the task done", async ({ page }) => {
  test.setTimeout(90_000);
  await page.route("**/api/health", (route) => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/speak", (route) => route.fulfill({ status: 503, json: {} }));
  // Observe the file behind the link without making a blob: fetch, which Caddy's connect-src blocks.
  await page.addInitScript(() => {
    const reportBlobs = new Map<string, Blob>();
    Object.assign(window, { reportBlobs });
    const createObjectUrl = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (value) => {
      const url = createObjectUrl(value);
      if (value instanceof Blob && value.type === "application/pdf") reportBlobs.set(url, value);
      return url;
    };
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Skip, try the demo" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Sva" })).toBeHidden();
  await enableConnected(page);
  await page.goto("/");
  await page.evaluate(async (title) => {
    const opening = indexedDB.open("sva");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["profiles", "documents", "documentBlobs"], "readwrite");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
      const profiles = tx.objectStore("profiles");
      const profile = profiles.get("5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c01");
      profile.onsuccess = () => {
        const profileId: string = profile.result.id;
        profiles.put({ ...profile.result, visitTasks: [{ id: crypto.randomUUID(), text: title, dueDate: null, completed: false }] });
        for (const day of [10, 12]) {
          const id = crypto.randomUUID();
          const blob = new Blob([`%PDF-1.4\nSynthetic report for December ${day}`], { type: "application/pdf" });
          const docDate = `2026-12-${day}`;
          tx.objectStore("documents").put({
            id, profileId, type: "lab_report", docDate, facility: null, notes: null,
            mime: blob.type, byteSize: blob.size, width: null, height: null,
            ocr: {
              engine: "tesseract.js", engineVersion: "fixture", processingPlace: "device",
              languages: ["eng"], createdAt: "2026-12-12T10:00:00Z",
              lines: [`CBC. Collected on ${day} December 2026`].map((text) =>
                ({ id: crypto.randomUUID(), text, box: { x: 0, y: 0, w: 0.2, h: 0.1 } })),
            },
          });
          tx.objectStore("documentBlobs").put({ id, profileId, mime: blob.type, byteSize: blob.size, blob });
        }
      };
    });
  }, TITLE);
  await page.reload({ waitUntil: "domcontentloaded" });

  const visit = page.getByRole("dialog", { name: "Link report to a visit task" });
  async function openFlow(phrase = "Attach my CBC report to my blood-test task.") {
    // The older Ayu sheet opens from the consultation mascot; the shell buttons open voice mode.
    await page.goto("/consultation/");
    await page.getByRole("region", { name: "Record consultation", exact: true }).getByRole("button", { name: "Talk to Ayu" }).click();
    const command = page.getByRole("textbox", { name: "Type your question" });
    await command.fill(phrase);
    await command.press("Enter");
    await expect(visit.getByRole("status").filter({ hasText: "Choose a report" })).toContainText("10 Dec");
    await expect(visit.getByRole("status").filter({ hasText: "Choose a report" })).toContainText("12 Dec");
  }
  async function command(text: string) {
    const field = visit.getByRole("textbox", { name: "Type an Ayu command" });
    await field.fill(text);
    await field.press("Enter");
  }

  // The CBC and generic blood-test entry have different named test terms.
  let modelCalls = 0;
  await page.route("**/api/question-matches", async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ passages: ["Blood test"] });
    modelCalls++;
    await route.fulfill({ json: { matches: [0] } });
  });
  await openFlow();
  await command("The one from the 12th");
  await expect(visit.getByRole("status").filter({ hasText: "mark that task done" })).toContainText("12 Dec");
  await command("Cancel");
  await expect(visit).toBeHidden();
  await page.goto("/appointments/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("checkbox", { name: TITLE })).not.toBeChecked();
  expect(modelCalls).toBe(0);

  await openFlow("Attach my CBC report.");
  await command("The one from the 12th");
  await visit.getByRole("button", { name: "Suggest a task with E5" }).click();
  await expect(visit.getByRole("status").filter({ hasText: "mark that task done" })).toContainText("12 Dec");
  expect(modelCalls).toBe(1);
  await command("Confirm");
  await expect(visit.getByRole("status").filter({ hasText: "Report attached" })).toContainText(TITLE);
  await page.goto("/appointments/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("checkbox", { name: TITLE })).toBeChecked();
  const link = page.getByRole("link", { name: "Open report" });
  await expect(link).toHaveAttribute("href", /^blob:/);
  expect(await link.evaluate((element) => {
    const url = element.getAttribute("href");
    const { reportBlobs } = window as Window & { reportBlobs?: Map<string, Blob> };
    return url ? reportBlobs?.get(url)?.text() : undefined;
  })).toContain("Synthetic report for December 12");
});
