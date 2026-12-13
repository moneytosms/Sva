import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";

const account = vi.hoisted(() => ({ status: "signed_out" as "signed_out" | "signed_in" | "loading" }));
vi.mock("@/lib/account/useAccount", () => ({ useAccount: () => ({ status: account.status, user: null }) }));
vi.mock("@/components/shell/AppShell", () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

import BloodPage from "@/app/blood/page";

function render(locale: "en-IN" | "ml-IN" | "hi-IN" = "en-IN") {
  return renderToStaticMarkup(
    <LocaleProvider value={{ locale, t: createT(locale), setOverrideLocale: () => undefined }}>
      <BloodPage />
    </LocaleProvider>,
  );
}

describe("/blood sign-in hint (#445)", () => {
  beforeEach(() => {
    account.status = "signed_out";
  });

  it("signed out: shows one hint whose button opens the ask page, and no account tiles", () => {
    const html = render();
    expect(html).toContain("Sign in to ask for blood or to join the donor circle.");
    expect(html).toContain('class="button button-primary" href="/blood/ask">Sign in to ask for blood<');
    expect(html).not.toContain('href="/blood/donor"');
    expect(html).not.toContain('href="/blood/respond"');
  });

  it("signed in or still loading: no hint", () => {
    for (const status of ["signed_in", "loading"] as const) {
      account.status = status;
      expect(render()).not.toContain("Sign in to ask for blood");
    }
  });

  it("Malayalam and Hindi render their own text", () => {
    expect(render("ml-IN")).toContain("രക്തം ആവശ്യപ്പെടാൻ സൈൻ ഇൻ ചെയ്യുക");
    expect(render("hi-IN")).toContain("रक्त मांगने के लिए साइन इन करें");
  });
});
