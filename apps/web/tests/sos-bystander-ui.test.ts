import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { sos } from "@/lib/i18n/messages/sos";
import { buildBystanderScript } from "@/lib/sos/bystanderScript";
import { HOLD_MS, WINDOW_MS, sosReducer } from "@/lib/sos/machine";
import { eligible } from "@/components/sos/eligible";

const read = (file: string) => readFileSync(new URL("../components/sos/" + file, import.meta.url), "utf8");

it("shows only explicitly checked facts and never adds the saved card to bystander speech", () => {
  const fields = ["relation", "age", "place", "happened"] as const;
  for (let mask = 0; mask < 16; mask++) {
    const confirmed = fields.filter((_, i) => mask & (1 << i));
    expect(buildBystanderScript("en-IN", { relation:"A", age:"B", place:"C", happened:"D", confirmed }).lines.map(l => l.key)).toEqual(confirmed);
  }
  const screen = read("SosScreen.tsx");
  expect(screen).toContain("if (bystander) return script.text");
  expect(screen).toContain('type="checkbox" checked={confirmed.includes(field)}');
  expect(read("LocationChoice.tsx")).toContain("onClick={requestLocation}");
});

it("previews before hold and confirmation, never including revoked, other-profile or unscoped links", () => {
  const src = read("Sos.tsx");
  expect(src).toMatch(/<RecipientPreview[^>]*\/>\s*<SosButton/);
  expect(src).toMatch(/<RecipientPreview[^>]*\/>[\s\S]*type: "confirm"/);
  const link = { status:"active", subjectId:"a", scopes:["receive_sos"], revokedAt:null } as const;
  expect(eligible(link, "a")).toBe(true);
  expect(eligible(link, "b")).toBe(false);
  expect(eligible({...link,status:"revoked"}, "a")).toBe(false);
  expect(eligible({...link,scopes:[]}, "a")).toBe(false);
});

it("does not promise dispatch or receipt", () => {
  for (const catalog of Object.values(sos)) expect(JSON.stringify(catalog)).not.toMatch(/help is coming|on the way|dispatched|delivered/i);
  expect(sos.en["sos.status.queued"]).toContain("15 minutes");
  expect(JSON.stringify(sos.en["sos.status.sent"])).toContain("does not mean anyone has seen it");
});

it("duplicate holds yield one clientEventId and one send", () => {
  let n = 0;
  const id = () => String(++n);
  const start = sosReducer({phase:"idle"}, {type:"holdStart"}, 0, id);
  const held = sosReducer(start.state, {type:"holdEnd"}, HOLD_MS, id);
  const again = sosReducer(held.state, {type:"holdStart"}, HOLD_MS, id);
  const end = sosReducer(again.state, {type:"holdEnd"}, HOLD_MS * 2, id);
  const sent = sosReducer(end.state, {type:"tick"}, HOLD_MS + WINDOW_MS, id);
  expect(sent.effects).toMatchObject([{ type:"callSend", clientEventId:"1" }]);
  expect(sosReducer(sent.state, {type:"tick"}, HOLD_MS + WINDOW_MS + 1, id).effects).toEqual([]);
  expect(n).toBe(1);
});
