import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_FILE_BYTES } from "../lib/db/documents";
import { FileRejected, fitSize, prepareFile, prepareImage } from "../lib/documents/image";
import { hasRoom } from "../lib/documents/storage";
import { pickDocumentFile } from "../lib/platform/camera";

const file = (type: string, size = 10) => new File([new Uint8Array(size)], "x", { type });
const big = (type: string) => {
  const f = file(type, 1);
  Object.defineProperty(f, "size", { value: MAX_FILE_BYTES + 1 });
  return f;
};

function stubCanvas(blob: Blob | null = new Blob([new Uint8Array(3)], { type: "image/jpeg" })) {
  const drawImage = vi.fn();
  const toBlob = vi.fn((cb: BlobCallback) => cb(blob));
  const canvas = { width: 0, height: 0, getContext: () => ({ drawImage }), toBlob };
  vi.stubGlobal("document", { createElement: () => canvas });
  return { canvas, drawImage, toBlob };
}
const stubBitmap = (w: number, h: number) => {
  const close = vi.fn();
  const create = vi.fn(async () => ({ width: w, height: h, close }));
  vi.stubGlobal("createImageBitmap", create);
  return { create, close };
};

afterEach(() => vi.unstubAllGlobals());

describe("fitSize", () => {
  it("caps the long edge at 2000 and keeps the ratio; never scales up", () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 2000, height: 1500 });
    expect(fitSize(3000, 4000)).toEqual({ width: 1500, height: 2000 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitSize(10000, 1)).toEqual({ width: 2000, height: 1 });
  });
});

describe("prepareImage", () => {
  it("decodes with EXIF orientation applied, scales to 2000 px and writes JPEG at 0.8", async () => {
    const { create, close } = stubBitmap(4000, 3000);
    const { canvas, drawImage, toBlob } = stubCanvas();
    const r = await prepareImage(file("image/png"));
    expect(create).toHaveBeenCalledWith(expect.anything(), { imageOrientation: "from-image" });
    expect(r).toMatchObject({ mime: "image/jpeg", width: 2000, height: 1500 });
    expect([canvas.width, canvas.height]).toEqual([2000, 1500]);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 2000, 1500);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", 0.8);
    expect(close).toHaveBeenCalled();
  });

  it("reports the stored width and height of an upright phone photo (orientation baked in by the decoder)", async () => {
    stubBitmap(3000, 4000);
    stubCanvas();
    expect(await prepareImage(file("image/jpeg"))).toMatchObject({ width: 1500, height: 2000 });
  });

  it("refuses a file over 10 MB before decoding", async () => {
    const { create } = stubBitmap(10, 10);
    await expect(prepareImage(big("image/jpeg"))).rejects.toMatchObject({ reason: "too_large" });
    await expect(prepareFile(big("application/pdf"))).rejects.toMatchObject({ reason: "too_large" });
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a format the browser cannot decode, such as HEIC on most desktops", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => Promise.reject(new DOMException("x", "InvalidStateError"))));
    await expect(prepareImage(file("image/heic"))).rejects.toMatchObject({ name: "FileRejected", reason: "unsupported" });
  });

  it("refuses other types without decoding", async () => {
    const { create } = stubBitmap(10, 10);
    await expect(prepareImage(file("text/plain"))).rejects.toBeInstanceOf(FileRejected);
    expect(create).not.toHaveBeenCalled();
  });

  it("accepts HEIC when the browser decodes it", async () => {
    stubBitmap(100, 50);
    stubCanvas();
    expect(await prepareImage(file("image/heic"))).toMatchObject({ mime: "image/jpeg", width: 100, height: 50 });
  });

  it("stores a PDF unchanged with no dimensions and never decodes it", async () => {
    const { create } = stubBitmap(1, 1);
    const pdf = file("application/pdf", 20);
    const r = await prepareFile(pdf);
    expect(r).toEqual({ blob: pdf, mime: "application/pdf", width: null, height: null });
    expect(create).not.toHaveBeenCalled();
  });
});

describe("storage room", () => {
  it("is false only when the reported remaining quota is below the file size", () => {
    expect(hasRoom({ quota: 1000, usage: 900 }, 200)).toBe(false);
    expect(hasRoom({ quota: 1000, usage: 900 }, 100)).toBe(true);
    expect(hasRoom({}, 1e9)).toBe(true);
    expect(hasRoom(undefined, 1e9)).toBe(true);
  });
});

describe("pickDocumentFile", () => {
  function stubInput() {
    const handlers: Record<string, () => void> = {};
    const input = {
      type: "",
      accept: "",
      files: null as File[] | null,
      style: { display: "" },
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        this.attrs[k] = v;
      },
      addEventListener: (e: string, fn: () => void) => (handlers[e] = fn),
      remove: vi.fn(),
      click: vi.fn(),
    };
    vi.stubGlobal("document", { createElement: () => input, body: { appendChild: vi.fn() } });
    return { input, handlers };
  }

  it("camera asks for the rear camera and images only; resolves the chosen file", async () => {
    const { input, handlers } = stubInput();
    const p = pickDocumentFile("camera");
    expect(input.click).toHaveBeenCalled();
    expect(input).toMatchObject({ type: "file", accept: "image/*" });
    expect(input.attrs.capture).toBe("environment");
    const f = file("image/jpeg");
    input.files = [f];
    handlers.change();
    expect(await p).toBe(f);
    expect(input.remove).toHaveBeenCalled();
  });

  it("library has no capture; file also accepts PDF; cancel resolves null", async () => {
    let s = stubInput();
    let p = pickDocumentFile("library");
    expect(s.input.accept).toBe("image/*");
    expect(s.input.attrs.capture).toBeUndefined();
    s.handlers.cancel();
    expect(await p).toBeNull();
    s = stubInput();
    p = pickDocumentFile("file");
    expect(s.input.accept).toBe("image/*,application/pdf");
    s.handlers.cancel();
    expect(await p).toBeNull();
  });
});
