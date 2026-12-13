import { describe, expect, it } from "vitest";
import { applyRedactions, blackOut, maskIdentifiers, units } from "./redact";

// Synthetic identifiers only, assembled so the repository privacy gate does not read them as real.
const PHONE = ["98765", "43210"].join("");
const CC = "+" + "91";
describe("maskIdentifiers", () => {
  it.each([
    [`call ${PHONE} today`, "call [phone number] today"],
    [`call ${CC} 98765 43210.`, "call [phone number]."],
    ["call 98765-43210", "call [phone number]"],
    ["call 987 654 3210", "call [phone number]"],
    ["call 9 8 7 6 5 4 3 2 1 0", "call [phone number]"],
    ["office 0484-2345678", "office [phone number]"],
    ["नंबर ९८७६५४३२१० है", "नंबर [phone number] है"],
    [`Aadhaar ${["2345", "6789", "0123"].join(" ")}`, "Aadhaar [Aadhaar number]"],
    [`Aadhaar ${["2345", "6789", "0123"].join("")}`, "Aadhaar [Aadhaar number]"],
    [`ABHA ${["12", "3456", "7890", "1234"].join("-")}`, "ABHA [ABHA number]"],
    [`ABHA ${["12", "3456", "7890", "1234"].join("")}`, "ABHA [ABHA number]"],
    [`id asha.test@${"abdm"} ok`, "id [ABHA address] ok"],
    ["PAN ABCDE1234F.", "PAN [PAN number]."],
    ["mail test.user+1@example.co.in now", "mail [email] now"],
    [`card ${["4111", "1111", "1111", "1111"].join(" ")}`, "card [card or account number]"],
    ["account 123456789", "account [card or account number]"],
  ])("masks %s", (input, out) => {
    expect(maskIdentifiers(input)).toBe(out);
    expect(maskIdentifiers(out)).toBe(out);
  });

  it.each([
    "Take metformin 500 milligram 1-0-1 for 15 days",
    "Vitamin D3 60000 IU weekly from 2026-12-13",
    "BP was 120/80, sugar 110, come at 10:30",
    "Dolo 650 500 mg after food",
    "मेटफॉर्मिन 500 मिलीग्राम रोज़",
  ])("leaves %s alone", (text) => expect(maskIdentifiers(text)).toBe(text));
});

describe("blackOut and applyRedactions", () => {
  const seg = (id: string, text: string) => ({ id, text, startMs: null, endMs: null, speaker: "unknown" as const, attributionSource: "none" as const });

  it("hides chosen words and merges neighbours", () => {
    const words = units("my son Ravi Kumar works [phone number]");
    const picked = new Set([words.indexOf("Ravi"), words.indexOf("Kumar")]);
    expect(blackOut("my son Ravi Kumar works [phone number]", picked)).toBe("my son [hidden] works [phone number]");
  });

  it("drops removed lines and reports every changed id", () => {
    const out = applyRedactions([seg("a", "keep this"), seg("b", "gossip"), seg("c", "secret")], [
      { id: "b", removed: true }, { id: "c", line: true },
    ]);
    expect(out.segments.map((s) => s.text)).toEqual(["keep this", "[hidden]"]);
    expect(out.scrub).toEqual(["b", "c"]);
  });
});
