import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, it, vi } from "vitest";
import { DocumentRepository, OcrResult } from "../lib/db/documents";
import { openDb, request } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { languagesFor } from "../lib/ocr/languages";
import { linesFromBlocks, OcrLineLimitError, tesseractEngine } from "../lib/ocr/tesseract";
import { SessionManager } from "../lib/session/session";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const { createWorker, recognize, terminate, setParameters } = vi.hoisted(() => ({
  createWorker: vi.fn(),
  recognize: vi.fn(),
  terminate: vi.fn(),
  setParameters: vi.fn(),
}));

vi.mock("../lib/ocr/runtime", () => ({
  loadTesseract: async () => ({
    startWorker: (...args: unknown[]) => ({ ready: createWorker(...args), terminate }),
    default: { OEM: { LSTM_ONLY: 1 }, PSM: { AUTO: "3" } },
  }),
}));

const input = { blob: new Blob(["synthetic"]), width: 200, height: 100, languages: languagesFor("en") };
const worker = { recognize, terminate, setParameters };
const blocks = (texts: string[]) => [{
  paragraphs: [{ lines: texts.map((text) => ({ text, bbox: { x0: -5, y0: 25, x1: 100, y1: 120 } })) }],
}];

beforeEach(() => {
  vi.resetAllMocks();
  createWorker.mockResolvedValue(worker);
  recognize.mockResolvedValue({ data: { blocks: blocks(["Metformin 500 mg"]) } });
});

it("keeps original text with NFC and trim only, clamping boxes to the image", () => {
  const { lines, skippedLines } = linesFromBlocks(
    blocks([" ", "  മലയാളം  ", "हिंदी  ५००", "Metformin 500 mg", "Cafe\u0301", "അ".repeat(1001)]), 200, 100,
  );
  expect(lines.map((line) => line.text)).toEqual(["മലയാളം", "हिंदी  ५००", "Metformin 500 mg", "Café"]);
  expect(lines[0].box).toEqual({ x: 0, y: 0.25, w: 0.5, h: 0.75 });
  expect(new Set(lines.map((line) => line.id)).size).toBe(4);
  expect(skippedLines).toBe(1);
});

it("bounds the line count and loads English alongside either script", () => {
  expect(() => linesFromBlocks(blocks(Array(501).fill("text")), 200, 100)).toThrow(OcrLineLimitError);
  expect(languagesFor("ml")).toEqual(["eng", "mal"]);
  expect(languagesFor("hi")).toEqual(["eng", "hin"]);
});

it("aborts in-flight recognition and terminates the worker", async () => {
  const controller = new AbortController();
  recognize.mockReturnValue(new Promise(() => {}));
  const pending = tesseractEngine.recognize(input, controller.signal);
  await vi.waitFor(() => expect(recognize).toHaveBeenCalled());
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(terminate).toHaveBeenCalledOnce();
});

it("terminates a starting worker immediately after a profile switch", async () => {
  const session = new SessionManager(TWO_PROFILES[0].id);
  let ready = () => {};
  createWorker.mockReturnValue(new Promise((resolve) => {
    ready = () => resolve(worker);
  }));
  const current = session.current();
  const pending = session.guard(current, tesseractEngine.recognize(input, current.signal));
  await vi.waitFor(() => expect(createWorker).toHaveBeenCalled());
  session.switchTo(TWO_PROFILES[1].id);
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(terminate).toHaveBeenCalledOnce();
  ready();
  expect(recognize).not.toHaveBeenCalled();
});

it("reports plain errors and terminates after recognition fails", async () => {
  recognize.mockRejectedValue(new Error("internal worker detail"));
  await expect(tesseractEngine.recognize(input, new AbortController().signal)).rejects.toThrow("Could not read this photo");
  expect(terminate).toHaveBeenCalledOnce();
});

it("only changes the active document row when saving or clearing OCR", async () => {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  const profile = TWO_PROFILES[0].id;
  await profiles.setActive(profile);
  const documents = new DocumentRepository(db);
  const session = new SessionManager(profile);
  const current = session.current();
  const doc = await documents.add(profile, { ...input, type: "prescription", docDate: null, facility: null, notes: null, mime: "image/jpeg" });
  const snapshot = () => Promise.all(Array.from(db.objectStoreNames)
    .filter((name) => name !== "documents")
    .map((name) => request(db.transaction(name).objectStore(name).getAll())));
  const before = await snapshot();
  const { result } = await tesseractEngine.recognize(input, current.signal);
  expect(OcrResult.parse(result)).toMatchObject({ engine: "tesseract.js", processingPlace: "device", languages: ["eng"] });
  expect(terminate).toHaveBeenCalledOnce();
  await session.commit(current, (pid) => documents.attachOcr(pid, doc.id, result));
  expect((await documents.get(profile, doc.id))?.ocr).toEqual(result);
  expect(await snapshot()).toEqual(before);
  await session.commit(current, (pid) => documents.clearOcr(pid, doc.id));
  expect((await documents.get(profile, doc.id))?.ocr).toBeNull();
  expect(await snapshot()).toEqual(before);
  db.close();
});
