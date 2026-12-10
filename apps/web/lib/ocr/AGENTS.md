# On-device OCR

Run `npm run ocr:assets` from `apps/web`. The first run downloads SHA-256 checked `tessdata_fast` from revision `87416418657359cb625c412a48b6e1d6d41c29bd` (Apache-2.0). Builds need access to GitHub raw on the first run. The script also copies Tesseract.js 7.0.0 and its pinned 7.0.0 core into the static export. The runtime, worker and models load from `/ocr/` on the Sva origin. The asset script replaces upstream CDN defaults and exposes the worker handle during startup so Cancel can terminate it before the models finish loading. The engine uses page segmentation mode 3 and English with the requested script, per the OCR bake-off.

`OcrEngine` reads a photo blob with its stored dimensions and an abort signal. Tesseract loads only model assets over the network. It reads the blob locally. Results use `OcrResult` from `lib/db/documents.ts` and are a proposal source only. Use `session.commit` to write them to the active document. Never apply any OCR text to a plan, proposal or bill from this module.

Run `npm test -- tests/ocr.test.ts` and `OCR_INTEGRATION=1 npm test -- tests/ocr.integration.test.ts` after generating the assets. Tesseract keeps its language cache in a separate IndexedDB database containing only model data.

In the Chromium production-build check, going offline after a successful read produced a retry message and preserved the saved text. The existing service worker does not cache OCR assets.
