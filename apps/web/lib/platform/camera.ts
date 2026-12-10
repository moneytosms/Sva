import { isNative } from "./runtime";

export type DocumentSource = "camera" | "library" | "file";

// Native app: the system camera or photo picker (camera.native.ts, loaded only here) (#190).
// Web implementation: a file input opened from the user's click. No live camera stream, so the
// camera permission policy stays closed.
export function pickDocumentFile(source: DocumentSource): Promise<File | null> {
  if (isNative() && source !== "file") return import("./camera.native").then((m) => m.pickNativePhoto(source));
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = source === "file" ? "image/*,application/pdf" : "image/*";
    if (source === "camera") input.setAttribute("capture", "environment");
    input.style.display = "none";
    const done = (f: File | null) => {
      input.remove();
      resolve(f);
    };
    input.addEventListener("change", () => done(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => done(null));
    document.body.appendChild(input);
    input.click();
  });
}
