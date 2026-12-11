// Fixed SOS text and link builders (#240): no health content, correct sms: syntax per platform.
import { describe, expect, it } from "vitest";
import { createT } from "@/lib/i18n/t";
import { smsHref, sosMessageBody, sosRecipients, whatsAppHref } from "@/lib/emergency/sosMessage";
import { EmergencyCardDetails, EMPTY_EMERGENCY_CARD } from "@/lib/plan/visitPreparation";

const t = createT("en-IN");

describe("sosMessageBody", () => {
  it("is the fixed text without a location", () => {
    expect(sosMessageBody(t, null)).toBe("I need help. This is an SOS from Sva.");
  });
  it("adds a map link only when a location is given", () => {
    expect(sosMessageBody(t, { lat: 12.97161, lng: 77.59461 })).toBe("I need help. This is an SOS from Sva. My location: https://maps.google.com/?q=12.97161,77.59461");
  });
});

describe("hrefs", () => {
  const body = "I need help. This is an SOS from Sva.";
  it("uses ?body= on Android and web, &body= on iOS", () => {
    expect(smsHref("+91 98765 43210", body, false)).toBe(`sms:+919876543210?body=${encodeURIComponent(body)}`);
    expect(smsHref("9876543210", body, true)).toBe(`sms:9876543210&body=${encodeURIComponent(body)}`);
  });
  it("builds wa.me with digits only and adds 91 to a 10-digit number", () => {
    expect(whatsAppHref("98765 43210", body)).toBe(`https://wa.me/919876543210?text=${encodeURIComponent(body)}`);
    expect(whatsAppHref("+91-98765-43210", body)).toContain("wa.me/919876543210?");
    expect(whatsAppHref("098765 43210", body)).toContain("wa.me/919876543210?");
    expect(whatsAppHref("+44 20 7946 0958", body)).toContain("wa.me/442079460958?");
  });
});

describe("sosRecipients", () => {
  const c = (name: string, phone: string, sosMessage?: boolean) => ({ name, phone, relation: "", sosMessage });
  it("keeps only opted-in contacts with a usable number, at most 3", () => {
    const card = { contacts: [c("A", "9876543210", true), c("B", "", true), c("C", "9876543211"), c("D", "9876543212", true), c("E", "9876543213", true), c("F", "9876543214", true)] };
    expect(sosRecipients(card).map((r) => r.name)).toEqual(["A", "D", "E"]);
  });
  it("is empty without a card", () => {
    expect(sosRecipients(undefined)).toEqual([]);
  });
});

describe("card record compatibility", () => {
  it("parses cards saved before the SOS fields", () => {
    const parsed = EmergencyCardDetails.parse({ ...EMPTY_EMERGENCY_CARD, contacts: [{ name: "A", phone: "1", relation: "" }] });
    expect(parsed.sosAutoText).toBeUndefined();
    expect(parsed.contacts[0].sosMessage).toBeUndefined();
  });
  it("keeps the new fields", () => {
    const parsed = EmergencyCardDetails.parse({ ...EMPTY_EMERGENCY_CARD, sosAutoText: true, contacts: [{ name: "A", phone: "1", relation: "", sosMessage: true }] });
    expect(parsed.sosAutoText).toBe(true);
    expect(parsed.contacts[0].sosMessage).toBe(true);
  });
});
