import { MAX_FILE_BYTES } from "@/lib/db/documents";

export const MAX_EDGE = 2000;
export const JPEG_QUALITY = 0.8;

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

export class FileRejected extends Error {
  constructor(readonly reason: "too_large" | "unsupported") {
    super(reason);
    this.name = "FileRejected";
  }
}

export type Prepared = { blob: Blob; mime: "image/jpeg" | "application/pdf"; width: number | null; height: number | null };

// Scale down so the long edge is at most `max`; never scale up.
export function fitSize(w: number, h: number, max: number = MAX_EDGE): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

const toJpeg = (c: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new FileRejected("unsupported"))), "image/jpeg", JPEG_QUALITY));

// Decodes with EXIF rotation applied, so the stored pixels are upright and OCR boxes
// (fractions of the stored image) match what the user sees. A format the browser cannot
// decode (often HEIC) is refused, never stored as is.
export async function prepareImage(file: File): Promise<{ blob: Blob; mime: "image/jpeg"; width: number; height: number }> {
  if (file.size > MAX_FILE_BYTES) throw new FileRejected("too_large");
  if (file.type !== "" && !IMAGE_TYPES.has(file.type)) throw new FileRejected("unsupported");
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new FileRejected("unsupported");
  }
  try {
    const { width, height } = fitSize(bmp.width, bmp.height);
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    if (!ctx) throw new FileRejected("unsupported");
    ctx.drawImage(bmp, 0, 0, width, height);
    return { blob: await toJpeg(c), mime: "image/jpeg", width, height };
  } finally {
    bmp.close();
  }
}

// PDFs (10 MB at most) are stored unchanged with no dimensions; everything else must be an image.
export async function prepareFile(file: File): Promise<Prepared> {
  if (file.size > MAX_FILE_BYTES) throw new FileRejected("too_large");
  if (file.type === "application/pdf") return { blob: file, mime: "application/pdf", width: null, height: null };
  return prepareImage(file);
}
