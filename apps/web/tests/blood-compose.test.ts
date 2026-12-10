import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Composer } from "@/components/blood/Composer";
import { type ComposeInput, composeBloodRequest, shareLinks } from "@/lib/blood/compose";
import { BLOOD_HUB_ITEMS } from "@/lib/blood/hub";
import { LocaleProvider } from "@/lib/i18n/context";
import { MESSAGES } from "@/lib/i18n/all";
import { createT } from "@/lib/i18n/t";

const base: ComposeInput = {
  group: "O+",
  component: "whole_blood",
  units: 2,
  hospital: "Medical College",
  district: "thrissur",
  neededByDate: "2026-12-14",
  neededByTime: null,
  contactName: "Asha",
  contactPhone: "9876500000",
};
const LOCALES = ["en", "ml", "hi"] as const;
const compose = (i: ComposeInput, l: (typeof LOCALES)[number]) => composeBloodRequest(i, l, MESSAGES).text;

afterEach(() => vi.restoreAllMocks());

describe("composeBloodRequest snapshots", () => {
  it("O+ whole blood with a contact, en", () => {
    expect(compose(base, "en")).toMatchInlineSnapshot(`
      "Blood needed: O+ whole blood, 2 unit(s).
      Hospital: Medical College, Thrissur.
      Needed by: 14 December 2026.
      Contact: Asha, 9876500000
      Never pay anyone for blood.
      The blood centre decides if you can donate.
      Official help: Pol-Blood (keralapolice.gov.in/pol-blood) and eRaktKosh (eraktkosh.mohfw.gov.in)."
    `);
  });
  it("O+ whole blood with a contact, ml", () => {
    expect(compose(base, "ml")).toMatchInlineSnapshot(`
      "രക്തം ആവശ്യമുണ്ട്: O+ പൂർണ രക്തം, 2 യൂണിറ്റ്.
      ആശുപത്രി: Medical College, തൃശ്ശൂർ.
      ആവശ്യമുള്ള സമയം: 2026 ഡിസംബർ 14.
      ബന്ധപ്പെടാൻ: Asha, 9876500000
      രക്തത്തിനായി ആർക്കും പണം നൽകരുത്.
      രക്തം നൽകാമോ എന്ന് ബ്ലഡ് സെന്റർ തീരുമാനിക്കും.
      ഔദ്യോഗിക സഹായം: Pol-Blood (keralapolice.gov.in/pol-blood), eRaktKosh (eraktkosh.mohfw.gov.in)."
    `);
  });
  it("O+ whole blood with a contact, hi", () => {
    expect(compose(base, "hi")).toMatchInlineSnapshot(`
      "रक्त चाहिए: O+ संपूर्ण रक्त, 2 यूनिट।
      अस्पताल: Medical College, त्रिशूर।
      कब तक चाहिए: 14 दिसंबर 2026।
      संपर्क: Asha, 9876500000
      रक्त के लिए किसी को पैसे न दें।
      रक्त दे सकते हैं या नहीं, यह ब्लड सेंटर तय करता है।
      आधिकारिक मदद: Pol-Blood (keralapolice.gov.in/pol-blood) और eRaktKosh (eraktkosh.mohfw.gov.in)।"
    `);
  });
  it("AB- platelets without a contact, en", () => {
    expect(compose({ ...base, group: "AB-", component: "platelets", units: 1, contactName: null, contactPhone: null }, "en")).toMatchInlineSnapshot(`
      "Blood needed: AB- platelets, 1 unit(s).
      Hospital: Medical College, Thrissur.
      Needed by: 14 December 2026.
      Reply to the person who shared this message.
      Never pay anyone for blood.
      The blood centre decides if you can donate.
      Official help: Pol-Blood (keralapolice.gov.in/pol-blood) and eRaktKosh (eraktkosh.mohfw.gov.in)."
    `);
  });
  it("Malayalam hospital name with an ampersand is kept as typed", () => {
    expect(compose({ ...base, hospital: "ആസ്റ്റർ & കോ ആശുപത്രി" }, "hi")).toMatchInlineSnapshot(`
      "रक्त चाहिए: O+ संपूर्ण रक्त, 2 यूनिट।
      अस्पताल: ആസ്റ്റർ & കോ ആശുപത്രി, त्रिशूर।
      कब तक चाहिए: 14 दिसंबर 2026।
      संपर्क: Asha, 9876500000
      रक्त के लिए किसी को पैसे न दें।
      रक्त दे सकते हैं या नहीं, यह ब्लड सेंटर तय करता है।
      आधिकारिक मदद: Pol-Blood (keralapolice.gov.in/pol-blood) और eRaktKosh (eraktkosh.mohfw.gov.in)।"
    `);
  });
  it("with a time, en", () => {
    expect(compose({ ...base, neededByTime: "18:30" }, "en")).toMatchInlineSnapshot(`
      "Blood needed: O+ whole blood, 2 unit(s).
      Hospital: Medical College, Thrissur.
      Needed by: 14 December 2026 at 6:30 pm.
      Contact: Asha, 9876500000
      Never pay anyone for blood.
      The blood centre decides if you can donate.
      Official help: Pol-Blood (keralapolice.gov.in/pol-blood) and eRaktKosh (eraktkosh.mohfw.gov.in)."
    `);
  });
});

describe("composeBloodRequest rules", () => {
  const cases: ComposeInput[] = [base, { ...base, contactName: null, contactPhone: null }, { ...base, neededByTime: "06:05", hospital: "ആസ്റ്റർ & കോ" }];
  for (const l of LOCALES) {
    const t = createT(l, MESSAGES);
    it(`${l}: never-pay, centre-decides, short, \\n only`, () => {
      for (const c of cases) {
        const text = compose(c, l);
        expect(text).toContain(t("bloodCompose.msg.neverPay"));
        expect(text).toContain(t("bloodCompose.msg.centreDecides"));
        expect(text).toContain(c.group);
        expect(text).toContain(c.hospital);
        expect(text.length).toBeLessThan(600);
        expect(text).not.toContain("\r");
      }
    });
    it(`${l}: contact line only when a contact is given`, () => {
      expect(compose(base, l)).toContain("9876500000");
      const none = compose({ ...base, contactName: null, contactPhone: null }, l);
      expect(none).toContain(t("bloodCompose.msg.noContact"));
      expect(none).not.toContain(t("bloodCompose.msg.contact", { contact: "" }).trim());
    });
  }
  it("en: noContact says to reply to the person who shared", () => {
    expect(compose({ ...base, contactName: null, contactPhone: null }, "en")).toContain("Reply to the person who shared this message");
  });
  it("no money, reward or incentive words in any language template", () => {
    for (const l of LOCALES) {
      const text = compose({ ...base, contactName: null, contactPhone: null }, l);
      expect(text).not.toMatch(/\b(offer|reward|incentive|money|price)\b/i);
    }
  });
});

describe("shareLinks", () => {
  const text = "ആസ്റ്റർ & കോ\nहिन्दी #1 100%\nline";
  const l = shareLinks(text);
  it("round-trips Malayalam, Hindi, & # and newlines", () => {
    expect(decodeURIComponent(l.whatsapp.split("?text=")[1])).toBe(text);
    expect(decodeURIComponent(l.sms.split("?body=")[1])).toBe(text);
    const tg = new URL(l.telegram);
    expect(tg.origin + tg.pathname).toBe("https://t.me/share/url");
    expect(tg.searchParams.get("text")).toBe(text);
    expect(tg.searchParams.get("url")).toBe("https://keralapolice.gov.in/pol-blood");
  });
  it("uses the documented prefixes", () => {
    expect(l.whatsapp.startsWith("https://wa.me/?text=")).toBe(true);
    expect(l.sms.startsWith("sms:?body=")).toBe(true);
  });
});

describe("Composer", () => {
  const render = () =>
    // eslint-disable-next-line react/no-children-prop -- createElement typing for LocaleProvider requires children in props
    renderToStaticMarkup(createElement(LocaleProvider, { value: { locale: "en-IN", t: createT("en", MESSAGES), setOverrideLocale: () => undefined }, children: createElement(Composer) }));

  it("has exactly the listed fields and no free-text note, price or reward", () => {
    const html = render();
    expect(html.match(/<select/g)).toHaveLength(5); // language, group, component, units, district
    expect(html.match(/<input/g)).toHaveLength(5); // hospital, date, time, contact name, contact phone
    expect(html).not.toContain("<textarea");
    expect(html).not.toMatch(/type="(number|checkbox)"/);
    expect(html).toContain("This phone number will be visible to everyone you send this message to.");
  });
  it("preselects nothing and shows no share links before the form is complete", () => {
    const html = render();
    expect(html).not.toContain("wa.me");
    expect(html).not.toContain("t.me");
    expect(html).toContain("Never pay for blood");
  });
  it("composing makes no request and writes nothing", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const set = vi.spyOn(Storage.prototype, "setItem");
    const open = vi.fn();
    vi.stubGlobal("indexedDB", { open });
    render();
    compose(base, "ml");
    shareLinks("x");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("hub", () => {
  it("lists the composer without an account", () => {
    expect(BLOOD_HUB_ITEMS.find((i) => i.href === "/blood/ask")?.needsAccount).toBe(false);
  });
});
