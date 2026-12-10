import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ native: false }));
vi.mock("@/lib/platform/runtime", () => ({
  isNative: () => env.native,
  platformName: () => (env.native ? "android" : "web"),
}));

const cap = vi.hoisted(() => ({
  camera: { getPhoto: vi.fn() },
  share: { share: vi.fn() },
  fs: { writeFile: vi.fn(), deleteFile: vi.fn() },
}));
vi.mock("@capacitor/camera", () => ({
  Camera: cap.camera,
  CameraSource: { Prompt: "PROMPT", Camera: "CAMERA", Photos: "PHOTOS" },
  CameraResultType: { Uri: "uri", Base64: "base64", DataUrl: "dataUrl" },
}));
vi.mock("@capacitor/share", () => ({ Share: cap.share }));
vi.mock("@capacitor/filesystem", () => ({
  Filesystem: cap.fs,
  Directory: { Cache: "CACHE" },
}));

import { pickDocumentFile } from "@/lib/platform/camera";
import { nativePushSupport } from "@/lib/platform/notify.native";
import { shareCard } from "@/lib/emergency/share";

type FakeEl = {
  tagName: string;
  type?: string;
  accept?: string;
  style: Record<string, string>;
  attrs: Record<string, string>;
  listeners: Record<string, Array<() => void>>;
  setAttribute: (k: string, v: string) => void;
  addEventListener: (t: string, f: () => void) => void;
  click: () => void;
  remove: () => void;
};

// The node test environment has no DOM. The input "opens" and the user cancels at once.
const created: FakeEl[] = [];
function stubDocument() {
  vi.stubGlobal("document", {
    body: { appendChild: vi.fn() },
    createElement: (tag: string) => {
      const el: FakeEl = {
        tagName: tag,
        style: {},
        attrs: {},
        listeners: {},
        setAttribute(k, v) {
          this.attrs[k] = v;
        },
        addEventListener(t, f) {
          (this.listeners[t] ??= []).push(f);
        },
        click() {
          if (tag === "input") for (const f of this.listeners.cancel ?? []) f();
        },
        remove: vi.fn(),
      };
      created.push(el);
      return el;
    },
  });
}

const png = (bytes: number[]) => new Blob([new Uint8Array(bytes)], { type: "image/png" });

beforeEach(() => {
  env.native = false;
  created.length = 0;
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("web (not native)", () => {
  it("picks through a file input and never touches the Capacitor plugins", async () => {
    stubDocument();
    await expect(pickDocumentFile("camera")).resolves.toBeNull();
    expect(created[0]?.tagName).toBe("input");
    expect(created[0]?.type).toBe("file");
    expect(created[0]?.accept).toBe("image/*");
    expect(created[0]?.attrs.capture).toBe("environment");
    expect(cap.camera.getPhoto).not.toHaveBeenCalled();
  });

  it("shares a card by download, never through Share.share", async () => {
    stubDocument();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:card");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const result = await shareCard("image", {
      title: "Card",
      text: "",
      blob: png([1, 2, 3]),
    });
    expect(result).toBe("downloaded");
    expect(cap.share.share).not.toHaveBeenCalled();
    expect(cap.fs.writeFile).not.toHaveBeenCalled();
  });
});

describe("native camera", () => {
  beforeEach(() => {
    env.native = true;
  });

  it("takes a photo from the camera and returns a jpeg File", async () => {
    cap.camera.getPhoto.mockResolvedValueOnce({
      dataUrl: "data:image/jpeg;base64,AQID",
      format: "jpeg",
    });
    const f = await pickDocumentFile("camera");
    expect(cap.camera.getPhoto).toHaveBeenCalledWith(expect.objectContaining({ source: "CAMERA", resultType: "dataUrl" }));
    expect(f).toBeInstanceOf(File);
    expect(f?.name).toBe("photo.jpg");
    expect(f?.type).toBe("image/jpeg");
    expect(f?.size).toBe(3);
  });

  it("chooses from the library with the Photos source", async () => {
    cap.camera.getPhoto.mockResolvedValueOnce({
      dataUrl: "data:image/jpeg;base64,AQID",
      format: "jpeg",
    });
    await pickDocumentFile("library");
    expect(cap.camera.getPhoto).toHaveBeenCalledWith(expect.objectContaining({ source: "PHOTOS" }));
  });

  it("returns null calmly when the user cancels", async () => {
    cap.camera.getPhoto.mockRejectedValueOnce(new Error("User cancelled photos app"));
    await expect(pickDocumentFile("library")).resolves.toBeNull();
  });

  it("keeps the file picker for document files", async () => {
    stubDocument();
    await expect(pickDocumentFile("file")).resolves.toBeNull();
    expect(created[0]?.accept).toBe("image/*,application/pdf");
    expect(cap.camera.getPhoto).not.toHaveBeenCalled();
  });
});

describe("native share", () => {
  beforeEach(() => {
    env.native = true;
    cap.fs.writeFile.mockImplementation(async ({ path }: { path: string }) => ({
      uri: `file:///cache/${path}`,
    }));
    cap.fs.deleteFile.mockResolvedValue(undefined);
    cap.share.share.mockResolvedValue({});
  });

  it("writes sva-card.png to the cache, shares it and deletes it", async () => {
    const result = await shareCard("image", {
      title: "Card",
      text: "",
      blob: png([1, 2, 3]),
    });
    expect(result).toBe("shared");
    expect(cap.fs.writeFile).toHaveBeenCalledWith({
      path: "sva-card.png",
      data: "AQID",
      directory: "CACHE",
    });
    expect(cap.share.share).toHaveBeenCalledWith({
      title: "Card",
      files: ["file:///cache/sva-card.png"],
    });
    expect(cap.fs.deleteFile).toHaveBeenCalledWith({
      path: "sva-card.png",
      directory: "CACHE",
    });
  });

  it("uses sva-card.pdf for a pdf", async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], {
      type: "application/pdf",
    });
    await shareCard("pdf", { title: "Card", text: "", blob });
    expect(cap.fs.writeFile).toHaveBeenCalledWith(expect.objectContaining({ path: "sva-card.pdf" }));
    expect(cap.fs.deleteFile).toHaveBeenCalledWith({
      path: "sva-card.pdf",
      directory: "CACHE",
    });
  });

  it("maps a cancel to cancelled and still deletes the temp file", async () => {
    cap.share.share.mockRejectedValueOnce(new Error("Share canceled"));
    const result = await shareCard("image", {
      title: "Card",
      text: "",
      blob: png([1]),
    });
    expect(result).toBe("cancelled");
    expect(cap.fs.deleteFile).toHaveBeenCalledTimes(1);
  });

  it("deletes the temp file when sharing fails with another error", async () => {
    cap.share.share.mockRejectedValueOnce(new Error("boom"));
    await expect(shareCard("image", { title: "Card", text: "", blob: png([1]) })).rejects.toThrow("boom");
    expect(cap.fs.deleteFile).toHaveBeenCalledTimes(1);
  });

  it("converts a 3 MB card to base64 without a RangeError", async () => {
    const big = new Blob([new Uint8Array(3 * 1024 * 1024).fill(7)], {
      type: "image/png",
    });
    await expect(shareCard("image", { title: "Card", text: "", blob: big })).resolves.toBe("shared");
    const data = cap.fs.writeFile.mock.calls[0]?.[0]?.data as string;
    expect(data.length).toBe((4 * (3 * 1024 * 1024)) / 3);
  });
});

describe("native notify", () => {
  it("is local only and never touches the service worker", () => {
    const access = vi.fn();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      get() {
        access();
        throw new Error("serviceWorker must not be used in the APK");
      },
    });
    try {
      expect(nativePushSupport()).toBe("local_only");
      expect(access).not.toHaveBeenCalled();
    } finally {
      delete (navigator as unknown as Record<string, unknown>).serviceWorker;
    }
  });
});
