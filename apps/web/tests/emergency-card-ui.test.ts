import jsQR from "jsqr";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import manifest from "../app/manifest";
import type { Profile } from "../lib/db/profiles";
import { cardRows, cardText } from "../lib/emergency/card";
import { buildJpegPdf, renderCardImage, renderCardPdf } from "../lib/emergency/image";
import { emergencyQrMatrix, fitQrText } from "../lib/emergency/qr";
import { shareCard } from "../lib/emergency/share";
import { LocaleProvider } from "../lib/i18n/context";
import { createT } from "../lib/i18n/t";
import type { EmergencyCardDetails } from "../lib/plan/visitPreparation";
import { SessionManager } from "../lib/session/session";

const PROFILE: Profile = {
  id: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c01",
  displayName: "Meera",
  relation: "Mother (fictional)",
  locale: "en-IN",
  timezone: "Asia/Kolkata",
  synthetic: true,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-10T00:00:00.000Z",
  deviceId: "device-1",
  schemaVersion: 1,
  emergencyCard: {
    showName: true,
    bloodGroup: "O+",
    allergies: "Penicillin",
    conditions: "Diabetes",
    birthYear: 1968,
    contacts: [
      { name: "Arjun", phone: "+91 90000 00001", relation: "son" },
      { name: "Kavya", phone: "+91 90000 00002", relation: "daughter" },
    ],
    preferredHospital: "City Hospital",
    notes: "Carries glucose tablets",
    cardLocale: "en-IN",
    show: {
      age: true,
      bloodGroup: true,
      allergies: true,
      conditions: true,
      contacts: true,
      preferredHospital: true,
      notes: true,
      medicines: true,
    },
    medicationIds: [],
    reviewedAt: "2026-12-10T04:00:00.000Z",
  },
};

const sessionManager = new SessionManager(PROFILE.id);
const activeSession = sessionManager.current();

vi.mock("@/components/ProfileProvider", () => ({
  useProfiles: () => ({
    status: "ready",
    profiles: [PROFILE],
    active: PROFILE,
    error: null,
    session: sessionManager,
    plans: null,
    saveEmergencyCard: vi.fn(),
  }),
  useSession: () => activeSession,
}));

vi.mock("@/lib/status/useCapability", () => ({
  useCapability: () => ({ stt: false, tts: false, status: "offline" }),
}));

function renderWithLocale(node: React.ReactElement) {
  const props: React.ComponentProps<typeof LocaleProvider> = { overrideLocale: "en-IN", children: node };
  return renderToStaticMarkup(createElement(LocaleProvider, props));
}

function decodeMatrix(matrix: boolean[][]): string | undefined {
  const scale = 4;
  const quiet = 4;
  const size = (matrix.length + quiet * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  matrix.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (!dark) return;
      for (let y = 0; y < scale; y++) {
        for (let x = 0; x < scale; x++) {
          const offset = ((r + quiet) * scale + y) * size * 4 + ((c + quiet) * scale + x) * 4;
          data[offset] = 0;
          data[offset + 1] = 0;
          data[offset + 2] = 0;
        }
      }
    }),
  );
  const decoded = jsQR(data, size, size);
  if (!decoded) return undefined;
  return new TextDecoder().decode(Uint8Array.from(decoded.binaryData));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("emergency QR UTF-8 round-trip", () => {
  it("returns an empty matrix for empty text", () => {
    expect(emergencyQrMatrix("")).toEqual([]);
  });

  it.each([
    ["en-IN", "Penicillin", "District Hospital"],
    ["ml-IN", "പെനിസിലിൻ", "ജില്ലാ ആശുപത്രി"],
    ["hi-IN", "पेनिसिलिन", "ज़िला अस्पताल"],
  ] as const)("round-trips %s card text through UTF-8 QR", (locale, allergies, hospital) => {
    const card: EmergencyCardDetails = {
      ...PROFILE.emergencyCard!,
      allergies,
      preferredHospital: hospital,
      cardLocale: locale,
    };
    const text = cardText(cardRows(card, { profile: PROFILE, medicines: null, now: new Date("2026-12-10T04:00:00Z"), t: createT(locale) }));
    const fit = fitQrText(text);
    const decoded = decodeMatrix(emergencyQrMatrix(fit.text));
    expect(decoded).toBe(fit.text);
  });
});

describe("emergency image and PDF export", () => {
  it("builds a valid one-page A6 PDF around a JPEG stream", () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
    const pdfBytes = buildJpegPdf(fakeJpeg, 840, 1184);
    const pdfText = new TextDecoder("latin1").decode(pdfBytes);

    expect(pdfText.startsWith("%PDF-1.4\n")).toBe(true);
    expect(pdfText).toContain("/MediaBox [0 0 298 420]");
    expect(pdfText).toContain("/Filter /DCTDecode");
    expect(pdfText).toContain(`/Length ${fakeJpeg.length}`);
    expect(pdfText).toContain("\nxref\n0 6\n");
    expect(pdfText).toContain("\ntrailer\n<< /Size 6 /Root 1 0 R >>\n");
    expect(pdfText.trimEnd().endsWith("%%EOF")).toBe(true);
  });

  it("renders PNG image and PDF blobs via canvas with font loading", async () => {
    const loadFont = vi.fn().mockResolvedValue([]);
    const fakeCtx = {
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 0,
      font: "",
      textBaseline: "top",
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      measureText: (txt: string) => ({ width: txt.length * 10 }),
    };
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => fakeCtx,
      toBlob: (cb: (b: Blob | null) => void, type?: string) => {
        if (type === "image/jpeg") {
          cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" }));
        } else {
          cb(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }));
        }
      },
    };
    vi.stubGlobal("document", {
      fonts: { load: loadFont, ready: Promise.resolve() },
      createElement: (tag: string) => (tag === "canvas" ? fakeCanvas : {}),
    });

    const rows = cardRows(PROFILE.emergencyCard!, { profile: PROFILE, medicines: null, now: new Date("2026-12-10T04:00:00Z"), t: createT("ml-IN") });
    const png = await renderCardImage(rows, "ml-IN", "അടിയന്തര കാർഡ്", "Notice");
    expect(png.type).toBe("image/png");
    expect(loadFont).toHaveBeenCalledWith('400 28px "Sva Noto Sans Malayalam"');

    const pdf = await renderCardPdf(rows, "ml-IN", "അടിയന്തര കാർഡ്", "Notice");
    expect(pdf.type).toBe("application/pdf");
    const pdfHeader = new TextDecoder("latin1").decode(new Uint8Array(await pdf.arrayBuffer()));
    expect(pdfHeader.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfHeader).toContain("/DCTDecode");
  });
});

describe("emergency card sharing", () => {
  it("uses navigator.share when files are supported", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { share, canShare });

    const blob = new Blob(["pdf"], { type: "application/pdf" });
    const outcome = await shareCard("pdf", { title: "Emergency card", text: "Name: Meera", blob, filename: "card.pdf" });
    expect(outcome).toBe("shared");
    expect(canShare).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledTimes(1);
  });

  it("handles AbortError cleanly without falling back to download", async () => {
    const abort = new Error("User cancelled");
    abort.name = "AbortError";
    const share = vi.fn().mockRejectedValue(abort);
    const createObjectURL = vi.fn();
    vi.stubGlobal("navigator", { share, canShare: () => true });
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL: vi.fn() });

    const blob = new Blob(["png"], { type: "image/png" });
    const outcome = await shareCard("image", { title: "Emergency card", text: "Name: Meera", blob });
    expect(outcome).toBe("cancelled");
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it("falls back to temporary anchor download and revokes object URL", async () => {
    const click = vi.fn();
    const remove = vi.fn();
    const link = { href: "", download: "", rel: "", click, remove };
    const appendChild = vi.fn();
    const createObjectURL = vi.fn().mockReturnValue("blob:card-url");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("document", {
      createElement: () => link,
      body: { appendChild },
    });
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    const blob = new Blob(["png"], { type: "image/png" });
    const outcome = await shareCard("image", { title: "Emergency card", text: "Name: Meera", blob, filename: "my-card.png" });
    expect(outcome).toBe("downloaded");
    expect(link.download).toBe("my-card.png");
    expect(click).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:card-url");
  });

  it("falls back to clipboard for text share when navigator.share is absent", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });

    const outcome = await shareCard("text", { title: "Emergency card", text: "Name: Meera" });
    expect(outcome).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("Name: Meera");
  });
});

describe("emergency card UI components", () => {
  it("renders CardScreen with 112/108 links, non-monitoring notice, caption, print/share buttons, and QR SVG", async () => {
    const { CardScreen } = await import("../components/emergency/CardScreen");
    const html = renderWithLocale(createElement(CardScreen));

    expect(html).toContain('href="tel:112"');
    expect(html).toContain('href="tel:108"');
    expect(html).toContain("Sva does not call anyone for you.");
    expect(html).not.toContain("help is coming");
    expect(html).toContain("Read card aloud");
    expect(html).toContain("emergency-caption");
    expect(html).toContain("Print A6 card");
    expect(html).toContain("Print wallet card");
    expect(html).toContain("Share image");
    expect(html).toContain("Share PDF");
    expect(html).toContain("Share text");
    expect(html).toContain("<svg");
    expect(html).toContain("<path");
    expect(html).toContain("O+");
    expect(html).toContain("City Hospital");
    expect(html).toContain("Carries glucose tablets");
  });

  it("hides fields toggled off in show and displays QR truncation notice when exceeding 900 bytes", async () => {
    const { CardView } = await import("../components/emergency/CardView");
    const { CardScreen } = await import("../components/emergency/CardScreen");
    const longContacts = Array.from({ length: 4 }, (_, i) => ({
      name: `ContactPerson${i} ` + "A".repeat(40),
      phone: "+91 90000 0000" + i,
      relation: "familymember" + "R".repeat(15),
    }));
    const saved = PROFILE.emergencyCard!;
    PROFILE.emergencyCard = {
      ...saved,
      allergies: "FictionalAllergyMarker_" + "B".repeat(120),
      conditions: "FictionalConditionMarker_" + "C".repeat(120),
      preferredHospital: "FictionalHospitalMarker_" + "H".repeat(50),
      notes: "FictionalNoteMarker_" + "N".repeat(160),
      contacts: longContacts,
      show: { ...saved.show, allergies: false },
    };
    try {
      const html = renderWithLocale(createElement(CardScreen));
      expect(html).not.toContain("FictionalAllergyMarker_");
      expect(html).toContain("QR holds");
      expect(html).toContain("lines.");

      const walletHtml = renderWithLocale(
        createElement(CardView, {
          rows: [{ field: "bloodGroup", label: "Blood group", value: "O+" }],
          cardLocale: "en-IN",
          title: "Emergency card",
          printSize: "wallet",
        }),
      );
      expect(walletHtml).toContain("print-wallet");
    } finally {
      PROFILE.emergencyCard = saved;
    }
  });

  it("renders CardEditor with show-on-card switches, birth year, contacts, hospital, notes, locale, and read-only medicines", async () => {
    const { CardEditor } = await import("../components/emergency/CardEditor");
    const html = renderWithLocale(createElement(CardEditor, { profile: PROFILE, medicines: [], onClose: () => {} }));

    const switchMatches = html.match(/role="switch"/g) ?? [];
    // showName + 8 CardShow toggles = 9 switches.
    expect(switchMatches.length).toBe(9);
    expect(html).toContain('id="emergency-birthYear"');
    expect(html).toContain('id="emergency-preferredHospital"');
    expect(html).toContain('id="emergency-notes"');
    expect(html).toContain('id="emergency-card-locale"');
    expect(html).toContain('id="emergency-contact-0-name"');
    expect(html).toContain('id="emergency-contact-0-relation"');
    expect(html).toContain('id="emergency-contact-0-phone"');
    expect(html).toContain("Add contact");
    expect(html).toContain("No active medicines available to select.");
  });

  it("renders EmergencyCardShortcut and EmergencyCard wrappers", async () => {
    const { EmergencyCard, EmergencyCardShortcut } = await import("../components/EmergencyCard");
    const shortcutHtml = renderWithLocale(createElement(EmergencyCardShortcut));
    expect(shortcutHtml).toContain("Open emergency card");

    const cardHtml = renderWithLocale(createElement(EmergencyCard));
    expect(cardHtml).toContain('id="emergency-card"');
    expect(cardHtml).toContain("Open full emergency card");
  });

  it("keeps the emergency card and exposes four separate web shortcuts", () => {
    const shortcuts = manifest().shortcuts ?? [];
    expect(shortcuts).toHaveLength(4);
    expect(new Set(shortcuts.map((shortcut) => shortcut.url))).toEqual(
      new Set(["/#emergency", "/#talk", "/consultation/", "/#sos"]),
    );
    expect(shortcuts).toContainEqual({
      name: "Emergency card",
      short_name: "Emergency card",
      url: "/#emergency",
    });
  });
});
