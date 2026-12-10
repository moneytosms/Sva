export type DocumentSource = "camera" | "library" | "file";

// Web implementation: a file input opened from the user's click. No live camera stream, so the
// camera permission policy stays closed. The native one is a `.native.ts` sibling (#190).
export function pickDocumentFile(source: DocumentSource): Promise<File | null> {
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
