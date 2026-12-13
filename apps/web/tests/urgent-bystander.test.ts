// Bystander urgent help (#282): the 112 message comes first, calling 112 never waits on the mic, sign-in or
// network, and the active profile's card stays hidden until an explicit press when the statement is not
// clearly about the speaker. Static checks over source and catalogs, plus the pure subject mapping.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isSelf, urgentSubject } from "@/lib/emergency/subject";
import { sos } from "@/lib/i18n/messages/sos";

const WEB = new URL("..", import.meta.url).pathname;
const read = (p: string) => readFileSync(join(WEB, p), "utf-8");
const jsx = (src: string) => src.slice(src.indexOf("return ("));

describe("UrgentHelp", () => {
  const src = read("components/ayu/UrgentHelp.tsx");
  const body = jsx(src);

  it("renders the 112 message before any other element", () => {
    const firstTag = body.match(/<(?!\/)[A-Za-z][^>]*>/g) ?? [];
    // The wrapper is the only element before the message paragraph.
    expect(firstTag[0]).toMatch(/^<div className="urgent" role="alert">$/);
    expect(firstTag[1]).toMatch(/^<p className="urgent-message">$/);
    expect(body.indexOf('t("today.urgent.message")')).toBeLessThan(body.indexOf("tel:112"));
  });

  it("keeps the fixed order: message, call 112, audio, first aid, then SOS", () => {
    const order = ['t("today.urgent.message")', "tel:112", "<UrgentAudio", "<FirstAidAfterCall", "<Sos"].map((s) => body.indexOf(s));
    for (const i of order) expect(i).toBeGreaterThan(-1);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("the call 112 link has no condition on mic, sign-in or network", () => {
    const code = src.replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/signedIn|useAccount|account|navigator\.onLine|online|useCapability|capability|permission|getUserMedia|\bmic\b/i);
    const line = body.split("\n").find((l) => l.includes("tel:112")) ?? "";
    expect(line).not.toMatch(/&&|\?/);
  });

  it("passes bystander to Sos for anything that is not self", () => {
    expect(src).toMatch(/\{isSelf\(subject\) \? <Sos variant="open" \/> : <Sos variant="open" bystander \/>\}/);
  });

  it("shows only the guidance gap without a reviewed sequence", () => {
    const aid = read("components/emergency/FirstAidAfterCall.tsx");
    expect(aid).toContain('const sequence = approvedSequence(FIRST_AID, "fainting", locale);');
    expect(aid).toContain('if (!sequence) return <p>{t("firstAid.gap")}</p>;');
    expect(aid.indexOf("sequence.steps.map")).toBeGreaterThan(aid.indexOf("if (!sequence)"));
  });
});

describe("SosScreen", () => {
  const src = read("components/sos/SosScreen.tsx");

  it("gates CompactCard and the script on !bystander || revealed", () => {
    expect(src).toMatch(/const showCard = !bystander \|\| revealed;/);
    expect(src).toMatch(/const visibleRows = useMemo\(\(\) => \(showCard \? rows : \[\]\)/);
    expect(src).toMatch(/buildScript\(visibleRows,/);
    expect(src).toMatch(/visibleRows\.map\(\(row\) => cardRowForSpeech/);
    expect(src).not.toMatch(/buildScript\(rows,|rows\.map\(\(row\) => cardRowForSpeech/);
    for (const tag of ["<CompactCard", "<CardView"]) {
      const at = src.indexOf(tag);
      expect(at, tag).toBeGreaterThan(-1);
      expect(src.slice(src.lastIndexOf("{", at), at), tag).toMatch(/visibleRows\.length > 0/);
    }
  });

  it("shows no contact names or numbers until the press, but keeps a name-free texts line", () => {
    // ContactTexts lists names, numbers and SMS/WhatsApp links: only once the card is shown.
    const at = src.indexOf("<ContactTexts");
    expect(src.slice(src.lastIndexOf("{", at), at)).toMatch(/^\{showCard && $/);
    expect(src.match(/<ContactTexts/g)).toHaveLength(1);
    const hidden = src.slice(src.indexOf("{!showCard && recipients.length > 0"), src.indexOf("{!showCard && (", src.indexOf("{!showCard && recipients.length > 0")));
    expect(hidden).toMatch(/role="status"/);
    expect(hidden).not.toMatch(/\.name|\.phone|names/);
    for (const k of ["sos.bystander.texts", "sos.bystander.textsSent", "sos.bystander.textsFailed"] as const) {
      expect(hidden).toContain(k);
      for (const l of ["en", "ml", "hi"] as const) expect(JSON.stringify(sos[l][k]), `${l} ${k}`).not.toMatch(/\{name/);
    }
  });

  it("reveals only on an explicit press", () => {
    expect(src.match(/setRevealed\(/g)).toHaveLength(1);
    expect(src).toMatch(/onClick=\{\(\) => setRevealed\(true\)\}/);
    expect(src).toMatch(/useState\(false\)/);
  });

  it("keeps the typed place and what-happened lines and the 112 link unconditional", () => {
    expect(src).toMatch(/sos\.place\.label/);
    expect(src).toMatch(/sos\.happened\.label/);
    const line = src.split("\n").find((l) => l.includes('href="tel:112"')) ?? "";
    expect(line.trim().startsWith("<a ")).toBe(true);
  });

  it("Sos passes bystander through", () => {
    const s = read("components/sos/Sos.tsx");
    expect(s).toMatch(/bystander\?: boolean/);
    expect(s).toMatch(/<SosScreen sos=\{sos\} bystander=\{bystander\} \/>/);
  });
});

describe("AskAyu", () => {
  const src = read("components/ayu/AskAyu.tsx");
  it("stores the subject in the urgent step and passes it to UrgentHelp", () => {
    expect(src).toMatch(/\{ kind: "urgent"; subject: UrgentSubject \}/);
    expect(src).toMatch(/const interrupt = \(question\?: string\) =>/);
    expect(src).toMatch(/subject: question \? urgentSubject\(question\) : "unknown"/);
    expect(src).toMatch(/<UrgentHelp subject=\{step\.subject\}/);
    // Every stop still runs.
    const body = src.slice(src.indexOf("const interrupt"), src.indexOf("const begin"));
    for (const stop of ["barge.current?.disarm()", "rec?.cancel()", "stopSpeech()", "ctl.current?.abort()"]) expect(body).toContain(stop);
  });
  it("passes the question on every urgent path; the bare SOS word stays unknown", () => {
    expect(src.match(/interrupt\(question\)/g)).toHaveLength(2);
    expect(src.match(/interrupt\(\)/g)).toHaveLength(1);
    expect(src).toContain("if (isSosCommand(question)) return interrupt();");
  });
});

describe("subject drives bystander", () => {
  const bystander = (text: string) => !isSelf(urgentSubject(text));
  it("my sister fainted is a bystander", () => {
    expect(urgentSubject("my sister fainted")).toBe("other");
    expect(bystander("my sister fainted")).toBe(true);
  });
  it("I have chest pain shows the card", () => {
    expect(bystander("I have chest pain")).toBe(false);
  });
  it("unknown behaves like bystander", () => {
    expect(urgentSubject("fainted")).toBe("unknown");
    expect(bystander("fainted")).toBe(true);
  });
});

describe("catalog", () => {
  it("has the bystander copy in every locale without promising help", () => {
    expect(sos.en["sos.bystander.note"]).toBe("This is about someone else. Their details are not shown.");
    expect(sos.en["sos.bystander.show"]).toBe("Show {name}'s emergency card");
    const keys = ["sos.bystander.note", "sos.bystander.show", "sos.bystander.texts", "sos.bystander.textsSent", "sos.bystander.textsFailed"] as const;
    for (const l of ["ml", "hi"] as const) {
      for (const k of keys) {
        const v = sos[l][k];
        expect(v && "text" in v ? v.text.trim() : "", `${l} ${k}`).not.toBe("");
      }
      expect(sos[l]["sos.bystander.show"]).toMatchObject({ text: expect.stringContaining("{name}") });
    }
  });
});
