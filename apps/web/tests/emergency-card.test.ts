import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import type { MedicationPlan } from "../lib/db/plans";
import { cardRowForSpeech, cardRows, cardText, EMERGENCY_FIELDS, qrCardText, type CardRowsInput } from "../lib/emergency/card";
import { fitQrText } from "../lib/emergency/qr";
import { qrMatrix } from "../lib/circle/qr";
import { createT } from "../lib/i18n/t";
import { buildScript } from "../lib/sos/script";
import { EMPTY_EMERGENCY_CARD, EmergencyCardDetails, EmergencyCardRecord, type CardShow, type EmergencyCardDetails as Card } from "../lib/plan/visitPreparation";

const NOW = new Date("2026-12-10T04:00:00Z");
const PROFILE: CardRowsInput["profile"] = { id: "7c9e6679-7425-40de-944b-e07fc1f90ae7", displayName: "Meera", timezone: "Asia/Kolkata" };
const MEDICINE = {
  id: "med-1", profileId: PROFILE.id, nameRaw: "Paracetamol", strength: { value: 500, unit: "mg" },
} as MedicationPlan;
const FULL: Card = {
  showName: true, bloodGroup: "B+", allergies: "Penicillin", conditions: "Asthma", birthYear: 1980,
  contacts: [{ name: "Arjun", phone: "+91 90000 00000", relation: "son" }], preferredHospital: "District Hospital",
  notes: "Uses inhaler", cardLocale: "en-IN", medicationIds: [MEDICINE.id],
};
const VALUES: Record<(typeof EMERGENCY_FIELDS)[number], string> = {
  name: "Meera", age: "about 46 years", bloodGroup: "B+", allergies: "Penicillin", conditions: "Asthma",
  contacts: "Arjun, son, +91 90000 00000", preferredHospital: "District Hospital", notes: "Uses inhaler", medicines: "Paracetamol 500 mg",
};
const rowsFor = (card: Card, locale: "en-IN" | "ml-IN" | "hi-IN" = "en-IN") =>
  cardRows(card, { profile: PROFILE, medicines: [MEDICINE], now: NOW, t: createT(locale) });

describe("emergency card rows", () => {
  it("shows exactly the fields whose switch is on and never a hidden value", () => {
    const keys = EMERGENCY_FIELDS;
    for (let mask = 0; mask < 1 << keys.length; mask++) {
      const show: CardShow = {};
      keys.forEach((key, index) => { if (key !== "name") show[key] = Boolean(mask & (1 << index)); });
      const card: Card = { ...FULL, showName: Boolean(mask & 1), show };
      const rows = rowsFor(card);
      const visible = keys.filter((key, index) => Boolean(mask & (1 << index)));
      expect([...new Set(rows.map((row) => row.field))]).toEqual(visible);
      const text = cardText(rows);
      for (const key of keys) {
        if (!visible.includes(key)) expect(text).not.toContain(VALUES[key]);
      }
    }
  });

  it("keeps the value as typed and never translates medicine names", () => {
    const rows = rowsFor({ ...FULL, show: {} }, "ml-IN");
    expect(rows.find((row) => row.field === "medicines")?.value).toBe("Paracetamol 500 mg");
    expect(rows.find((row) => row.field === "allergies")?.value).toBe("Penicillin");
  });

  it("renders no age row without a birth year", () => {
    expect(rowsFor({ ...FULL, birthYear: undefined }).some((row) => row.field === "age")).toBe(false);
  });

  it("loads a v1 record as contact 1 and writes the new shape on save", () => {
    const v1 = {
      showName: true, bloodGroup: "O+", allergies: "", conditions: "", contactName: "Arjun", contactPhone: "+91 90000 00000",
      medicationIds: [], reviewedAt: "2026-12-09T04:00:00.000Z",
    };
    const parsed = EmergencyCardRecord.parse(v1);
    expect(parsed.contacts).toEqual([{ name: "Arjun", phone: "+91 90000 00000", relation: "" }]);
    expect(parsed).not.toHaveProperty("contactName");
    expect(parsed.preferredHospital).toBe("");
    const details = { ...parsed };
    delete (details as Partial<typeof parsed>).reviewedAt;
    const saved = EmergencyCardDetails.parse(details);
    expect(saved).toEqual({ ...details, contacts: [{ name: "Arjun", phone: "+91 90000 00000", relation: "" }] });
    expect(saved).not.toHaveProperty("contactName");
  });

  it("parses the empty card", () => {
    expect(EmergencyCardDetails.parse(EMPTY_EMERGENCY_CARD)).toEqual(EMPTY_EMERGENCY_CARD);
  });
});

describe("emergency card text", () => {
  const ALL = { ...FULL, show: {} };
  it("renders the English card text", () => {
    expect(cardText(rowsFor(ALL))).toBe([
      "Name: Meera",
      "Age: about 46 years",
      "Blood group: B+",
      "Allergies: Penicillin",
      "Conditions: Asthma",
      "Emergency contact: Arjun, son, +91 90000 00000",
      "Preferred hospital: District Hospital",
      "Notes: Uses inhaler",
      "Verified medicine: Paracetamol 500 mg",
    ].join("\n"));
  });

  it("renders stable Malayalam and Hindi card text", () => {
    for (const locale of ["ml-IN", "hi-IN"] as const) {
      const text = cardText(rowsFor(ALL, locale));
      expect(text.split("\n")).toHaveLength(9);
      expect(text).toBe(cardText(rowsFor(ALL, locale)));
      expect(text).toContain("Paracetamol 500 mg");
    }
  });
});

describe("QR text fitting", () => {
  const utf8 = (text: string) => new TextEncoder().encode(text).length;

  it("keeps short text whole", () => {
    expect(fitQrText("Name: Meera")).toEqual({ text: "Name: Meera", shown: 1, total: 1 });
  });

  it("drops whole trailing lines until the text is at most 900 UTF-8 bytes", () => {
    const lines = Array.from({ length: 40 }, (_, index) => `Line ${index} ${"x".repeat(30)}`);
    const fit = fitQrText(lines.join("\n"));
    expect(utf8(fit.text)).toBeLessThanOrEqual(900);
    expect(fit.total).toBe(40);
    expect(fit.shown).toBeLessThan(40);
    expect(fit.text.split("\n")).toEqual(lines.slice(0, fit.shown));
    expect(utf8(lines.slice(0, fit.shown + 1).join("\n"))).toBeGreaterThan(900);
  });

  it("pairs every QR line with English for a non-English card", () => {
    const ml = rowsFor(FULL, "ml-IN");
    const en = rowsFor(FULL);
    const lines = qrCardText(ml, en).split("\n");
    expect(lines).toHaveLength(en.length);
    lines.forEach((line, i) => {
      expect(line.startsWith(`${ml[i].label} / ${en[i].label}: `)).toBe(true);
      expect(line).toContain(en[i].value);
    });
    expect(qrCardText(en, null)).toBe(cardText(en));
    expect(fitQrText(qrCardText(ml, en)).shown).toBe(en.length);
  });

  it("counts bytes, not characters", () => {
    expect(fitQrText("ക".repeat(300)).shown).toBe(1);
    expect(fitQrText("ക".repeat(301)).shown).toBe(0);
  });

  it("round-trips through a QR code to exactly the fitted text", () => {
    const fit = fitQrText(cardText(rowsFor(FULL)));
    const matrix = qrMatrix(fit.text);
    const scale = 4;
    const quiet = 4;
    const size = (matrix.length + quiet * 2) * scale;
    const data = new Uint8ClampedArray(size * size * 4).fill(255);
    matrix.forEach((row, r) => row.forEach((dark, c) => {
      if (!dark) return;
      for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
        const offset = ((r + quiet) * scale + y) * size * 4 + ((c + quiet) * scale + x) * 4;
        data[offset] = 0;
        data[offset + 1] = 0;
        data[offset + 2] = 0;
      }
    }));
    expect(jsQR(data, size, size)?.data).toBe(fit.text);
  });
});

describe("emergency blood group speech", () => {
  const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

  it.each([
    ["en-IN","A-positive","A-negative","B positive","B negative","AB positive","AB negative","O positive","O negative"],
    ["ml-IN","ഏ പോസിറ്റീവ്","ഏ നെഗറ്റീവ്","ബി പോസിറ്റീവ്","ബി നെഗറ്റീവ്","ഏ ബി പോസിറ്റീവ്","ഏ ബി നെഗറ്റീവ്","ഓ പോസിറ്റീവ്","ഓ നെഗറ്റീവ്"],
    ["hi-IN","ए पॉज़िटिव","ए नेगेटिव","बी पॉज़िटिव","बी नेगेटिव","ए बी पॉज़िटिव","ए बी नेगेटिव","ओ पॉज़िटिव","ओ नेगेटिव"],
  ] as const)("expands all eight groups for %s and preserves the display and QR", (locale, ...spoken) => {
    for (const [index, group] of groups.entries()) {
      const row = { field: "bloodGroup", label: "Blood group", value: group } as const;
      const speechRow = cardRowForSpeech(row, locale);
      expect(speechRow.value).toBe(spoken[index]);
      expect(cardText([row])).toBe(`Blood group: ${group}`);
      expect(qrCardText([row], null)).toBe(`Blood group: ${group}`);
      expect(buildScript([row], locale, {}).text).toContain(group);
      expect(buildScript([speechRow], locale, {}).text).toContain(spoken[index]);
    }
  });

  it("handles older symbol formatting without guessing an unknown group", () => {
    const row = { field: "bloodGroup", label: "Blood group", value: " ab − " } as const;
    expect(cardRowForSpeech(row, "en-IN").value).toBe("AB negative");
    const unknown = { ...row, value: "O" };
    expect(cardRowForSpeech(unknown, "en-IN")).toBe(unknown);
    const note = { ...row, field: "notes", value: "O+" } as const;
    expect(cardRowForSpeech(note, "en-IN")).toBe(note);
  });
});
