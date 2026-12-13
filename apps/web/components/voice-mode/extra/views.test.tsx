import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AppointmentsView, DocumentView, DocumentsView, RefillsView, VisitView } from "./views";

vi.mock("@/components/ProfileProvider", () => ({ useSession: () => ({ id: "session", profileId: "profile", signal: new AbortController().signal }), useProfiles: () => ({ voiceLocale: "en-IN" }) }));
vi.mock("@/lib/i18n/context", () => ({ useT: () => (key: string) => key }));

describe("extra card views", () => {
  it("shows verbatim document text as escaped text", () => {
    const html = renderToStaticMarkup(<DocumentView card={{ kind: "document", type: "lab_report", date: null, facility: null, notes: null, lines: ["<script>test</script>"] }} />);
    expect(html).toContain("&lt;script&gt;test&lt;/script&gt;");
    expect(html).not.toContain("<script>");
  });
  it("renders document, appointment and refill data", () => {
    expect(renderToStaticMarkup(<DocumentsView card={{ kind: "documents", items: [{ id: "a", type: "prescription", docDate: null, facility: "Clinic" }] }} />)).toContain("Clinic");
    expect(renderToStaticMarkup(<AppointmentsView card={{ kind: "appointments", items: [{ localDate: "2027-01-01", localTime: null, facility: null, status: "reminder" }] }} />)).toContain("2027-01-01");
    expect(renderToStaticMarkup(<RefillsView card={{ kind: "refills", items: [{ name: "Medicine A", known: true, remaining: 3, unit: "tablet" }] }} />)).toContain("Medicine A");
    expect(renderToStaticMarkup(<VisitView card={{ kind: "visit", summary: { rangeLabel: "Last month", sections: [] }, questions: ["What should I bring?"] }} />)).toContain("What should I bring?");
  });
});
