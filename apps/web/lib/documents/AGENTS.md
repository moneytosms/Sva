# apps/web/lib/documents/AGENTS.md

Document wallet helpers (`image.ts`, `storage.ts`, plus `lib/db/documents.ts` and `lib/platform/camera.ts`).

- Records and file blobs stay on this device only (`documents` and `documentBlobs` IndexedDB stores). Nothing in this folder or `components/documents/` calls `fetch()` or uploads files.
- `prepareImage` decodes photos with `createImageBitmap(file, { imageOrientation: "from-image" })` so EXIF orientation is baked in, scales the long edge to at most 2000 px, and re-encodes as `image/jpeg` (quality 0.8). PDFs up to 10 MB are stored unchanged with `width: null` and `height: null`.
- `OcrResult` / `OcrLine` (`lib/db/documents.ts`) is the shared OCR contract: bounding boxes (`x`, `y`, `w`, `h`) are fractions `0..1` of the stored image (top-left origin), and `OcrLine.id` is a v4 UUID (`crypto.randomUUID()`).
- Exports (`EXPORT_STORES`) include document metadata and OCR text and count `documentBlobs` (`countOnly: true`), never serializing file bytes.
