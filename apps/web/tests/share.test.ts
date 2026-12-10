import { type ComponentProps, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { WhatsAppShareButton } from "@/components/share/WhatsAppShareButton";
import { LocaleProvider } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";
import { openWhatsApp, waLink } from "@/lib/platform/share";

const fixturePhoneDigits = "91" + "9000000000";

describe("waLink", () => {
  it("builds the documented link", () => {
    expect(waLink("Hello Arjun & Meera", "+91 90000 00000")).toBe(`https://wa.me/${fixturePhoneDigits}?text=Hello%20Arjun%20%26%20Meera`);
    expect(waLink("Hello Arjun & Meera")).toBe("https://wa.me/?text=Hello%20Arjun%20%26%20Meera");
  });

  it("reduces the phone to digits and ignores one outside 10 to 15 digits", () => {
    expect(waLink("x", "(+91) 90000-00000")).toBe(`https://wa.me/${fixturePhoneDigits}?text=x`);
    expect(waLink("x", "0091 90000 00000")).toBe(`https://wa.me/${fixturePhoneDigits}?text=x`);
    expect(waLink("x", "12345")).toBe("https://wa.me/?text=x");
    expect(waLink("x", "1234567890123456")).toBe("https://wa.me/?text=x");
    expect(waLink("x", "call me")).toBe("https://wa.me/?text=x");
  });

  it("encodes newlines and Malayalam so they round trip", () => {
    const text = "മരുന്ന് ഓർമ്മിപ്പിക്കൽ\nസുഹൃത്തേ & നന്ദി";
    const url = waLink(text);
    expect(url).toContain("%0A");
    expect(url).not.toMatch(/[ \n&]\S*$/);
    expect(decodeURIComponent(url.split("?text=")[1] ?? "")).toBe(text);
  });

  it("truncates past 1500 code points at a line boundary with ...", () => {
    const line = "a".repeat(99);
    const text = Array.from({ length: 30 }, () => line).join("\n");
    const url = waLink(text);
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const out = decodeURIComponent(url.split("?text=")[1] ?? "");
    expect([...out].length).toBeLessThanOrEqual(1500);
    expect(out.endsWith(`${line}...`)).toBe(true);
    expect(out.split("\n").every((l) => l === line || l === `${line}...`)).toBe(true);
  });

  it("truncates by code points, not UTF-16 units, when there is no newline", () => {
    const out = decodeURIComponent(waLink("😀".repeat(2000)).split("?text=")[1] ?? "");
    expect([...out]).toHaveLength(1500);
    expect(out.endsWith("...")).toBe(true);
    expect(waLink("😀".repeat(1500))).toBe(`https://wa.me/?text=${encodeURIComponent("😀".repeat(1500))}`);
  });
});

describe("openWhatsApp", () => {
  it("opens the link in a new tab without an opener", () => {
    const open = vi.fn();
    vi.stubGlobal("window", { open });
    try {
      openWhatsApp("hi", "+919000000000");
    } finally {
      vi.unstubAllGlobals();
    }
    expect(open).toHaveBeenCalledWith(`https://wa.me/${fixturePhoneDigits}?text=hi`, "_blank", "noopener");
  });
});

describe("WhatsAppShareButton", () => {
  const html = (props: { text: string; phone?: string; label?: string }) => {
    const lp: ComponentProps<typeof LocaleProvider> = {
      value: { locale: "en-IN", t: createT("en-IN"), setOverrideLocale: () => {} },
      children: createElement(WhatsAppShareButton, props),
    };
    return renderToStaticMarkup(createElement(LocaleProvider, lp));
  };

  it("renders a real link with rel and target, a name that says what is shared, and the self-send note", () => {
    const h = html({ text: "Emergency card for Arjun\nBlood group: not given" });
    expect(h).toContain('<a class="button" href="https://wa.me/?text=Emergency%20card%20for%20Arjun%0ABlood%20group%3A%20not%20given"');
    expect(h).toContain('target="_blank"');
    expect(h).toContain('rel="noopener noreferrer"');
    expect(h).toContain('aria-label="Share on WhatsApp: Emergency card for Arjun"');
    expect(h).toContain("Share on WhatsApp</a>");
    expect(h).toContain("You send this yourself. Sva does not send it.");
  });

  it("uses a custom label and phone", () => {
    const h = html({ text: "Hello", phone: "+91 90000 00000", label: "Send invite" });
    expect(h).toContain(`href="https://wa.me/${fixturePhoneDigits}?text=Hello"`);
    expect(h).toContain('aria-label="Send invite: Hello"');
  });

  it("renders nothing for empty text", () => {
    expect(html({ text: "" })).toBe("");
    expect(html({ text: "  \n " })).toBe("");
  });
});
