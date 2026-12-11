import type { createWorker } from "tesseract.js";

type Runtime = {
  startWorker: (...args: Parameters<typeof createWorker>) => {
    ready: ReturnType<typeof createWorker>;
    terminate: () => void;
  };
  default: Pick<typeof import("tesseract.js"), "OEM" | "PSM">;
};

const runtimePath = "/ocr/tesseract.esm.min.js";

export async function loadTesseract(): Promise<Runtime> {
  // Load the generated same-origin distribution only when a photo is read.
  return import(/* webpackIgnore: true */ runtimePath);
}
