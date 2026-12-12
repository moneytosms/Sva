import { IDBFactory } from "fake-indexeddb";
import { expect, it } from "vitest";
import { reportChoice, reportDate, reportLinkRequest, reportMetadata } from "@/lib/ayu/reportLink";
import { DocumentRepository, type OcrResult } from "@/lib/db/documents";
import { openDb } from "@/lib/db/idb";
import { ProfileRepository } from "@/lib/db/profiles";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

it("uses an explicit collection date and asks again when a spoken date is shared", () => {
  expect(reportDate("Collected on 12 December 2026, 11:00")).toBe("2026-12-12");
  expect(reportDate("Report printed 12 December 2026")).toBeNull();
  expect(reportDate("Collected: 03/04/2026")).toBeNull();
  expect(reportDate("Collected: 30 February 2026")).toBeNull();
  expect(reportChoice("The one from the 12th", ["2026-12-10", "2026-12-12"])).toBe(1);
  expect(reportChoice("the 12th", ["2026-11-12", "2026-12-12"])).toBeNull();
  expect(reportChoice("12 December", ["2026-11-12", "2026-12-12"])).toBe(1);
  expect(reportChoice("option two", [null, null])).toBe(1);
  expect(reportChoice("don't choose two", [null, null])).toBeNull();
  expect(reportLinkRequest("Attach my CBC report to my blood-test task.")).toMatchObject({
    report: "CBC (complete blood count)", task: "my blood test task",
  });
});

it("extracts a bounded test name and a date without using other OCR text", () => {
  const ocr: OcrResult = {
    engine: "tesseract.js", engineVersion: "test", processingPlace: "device",
    languages: ["eng"], createdAt: "2026-12-13T08:00:00Z",
    lines: ["Fictional test identity", "Complete Blood Count", "Collection date: 12 Dec 2026"].map((text) =>
      ({ id: crypto.randomUUID(), text, box: { x: 0, y: 0, w: 1, h: 0.1 } })),
  };
  expect(reportMetadata({ ocr, docDate: "2026-12-13" })).toEqual({
    title: "CBC (complete blood count)", collected: "2026-12-12", date: "2026-12-12",
  });
  expect(reportMetadata({ ocr: null, docDate: "2026-12-10" })).toEqual({
    title: null, collected: null, date: "2026-12-10",
  });
});

it("commits the report and completion together for the active profile, even after reload", async () => {
  const factory = new IDBFactory();
  const db = await openDb(factory);
  const clock = () => new Date("2026-12-13T08:00:00Z");
  const profiles = new ProfileRepository(db, clock);
  const documents = new DocumentRepository(db, clock);
  const [meera, arjun] = TWO_PROFILES;
  await seedTwo(profiles);
  const input = {
    type: "lab_report", mime: "application/pdf", docDate: "2026-12-12", notes: null, facility: null,
    width: null, height: null, blob: new Blob(["fictional report"], { type: "application/pdf" }),
  } as const;
  await profiles.setActive(arjun.id);
  const foreign = await documents.add(arjun.id, input);
  await profiles.setActive(meera.id);
  const report = await documents.add(meera.id, input);
  const task = { id: crypto.randomUUID(), text: "Get a blood test", dueDate: null, completed: false };
  await profiles.changeVisitTask(meera.id, { kind: "add", task });
  const attach = { kind: "attachReport", id: task.id, reportId: report.id, expected: task } as const;
  await expect(profiles.changeVisitTask(meera.id, { ...attach, reportId: foreign.id })).rejects.toThrow();
  await expect(profiles.changeVisitTask(meera.id, { ...attach, expected: { ...task, text: "outdated" } })).rejects.toThrow();
  expect((await profiles.getActive())?.visitTasks).toEqual([task]);
  await profiles.setActive(arjun.id);
  await expect(profiles.changeVisitTask(meera.id, attach)).rejects.toThrow();
  await profiles.setActive(meera.id);
  const committed = await profiles.changeVisitTask(meera.id, attach);
  expect(await profiles.changeVisitTask(meera.id, attach)).toEqual(committed);
  db.close();
  const reopened = await openDb(factory);
  expect((await new ProfileRepository(reopened).getActive())?.visitTasks).toEqual([
    { ...task, reportDocumentId: report.id, completed: true },
  ]);
  reopened.close();
});
