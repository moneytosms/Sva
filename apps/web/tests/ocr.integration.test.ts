import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createWorker, OEM, PSM } from "tesseract.js";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { linesFromBlocks } from "../lib/ocr/tesseract";

const Manifest = z.object({
  documents: z.array(z.object({ id: z.string(), file: z.string(), keyTokens: z.array(z.string()) })),
});

describe.skipIf(!process.env.OCR_INTEGRATION)("self-hosted OCR models", () => {
  it("reads at least 90% of the bake-off tokens on the clean English prescription", async () => {
    const manifestFile = new URL("../../../fixtures/documents/manifest.json", import.meta.url);
    const manifest = Manifest.parse(JSON.parse(await readFile(manifestFile, "utf8")));
    const fixture = manifest.documents.find((document) => document.id === "en-prescription-clean");
    if (!fixture) throw new Error("Missing clean English prescription fixture");
    const langPath = fileURLToPath(new URL("../public/ocr/lang", import.meta.url));
    const image = fileURLToPath(new URL(`../../../fixtures/documents/${fixture.file}`, import.meta.url));
    const worker = await createWorker("eng", OEM.LSTM_ONLY, { langPath, gzip: true, cacheMethod: "none" });
    try {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
      const { data } = await worker.recognize(image, {}, { blocks: true });
      const { lines } = linesFromBlocks(data.blocks ?? [], 2000, 2000);
      const text = lines.map((line) => line.text).join(" ").replace(/\s+/g, " ");
      const recall = fixture.keyTokens.filter((token) => text.includes(token)).length / fixture.keyTokens.length;
      expect(recall).toBeGreaterThanOrEqual(0.9);
    } finally {
      await worker.terminate();
    }
  }, 30000);
});
