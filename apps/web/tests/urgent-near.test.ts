// Chest pain with words in between and Malayalam bystander wording (#423). Development cases only: the held-out
// set in fixtures/m6 is never used to tune these rules (docs/research/m6-benchmark.md section 1).
import { describe, expect, it } from "vitest";
import { isUrgent, NEAR_WORDS, normalize, words } from "@/lib/plan/urgent";

describe("chest word, then a pain word", () => {
  it.each([
    "അമ്മയ്ക്ക് നെഞ്ചിൽ വല്ലാത്ത വേദന",
    "നെഞ്ചിന് നല്ല വേദനയുണ്ട്",
    "achanu nenjil bhayankara vedana",
    "chestil nalla vedana undu",
    "अचानक सीने में बहुत तेज़ दर्द उठा",
    "seene mein bahut dard hai",
    "My chest really hurts",
    "Chest, very bad pain!",
  ])("%s is urgent", (text) => {
    expect(isUrgent(text)).toBe(true);
  });

  it(`looks only at the ${NEAR_WORDS} words after the chest word`, () => {
    expect(isUrgent("seene mein ek do dard")).toBe(true);
    expect(isUrgent("seene mein ek do teen dard")).toBe(false);
  });

  it.each([
    "Mild knee pain after moving the chest of drawers",
    "When is my chest X-ray?",
    "നെഞ്ചെരിച്ചിലിന്റെ മരുന്ന് എപ്പോഴാണ്?",
    "ശ്വാസംമുട്ടലിന്റെ മരുന്ന് എപ്പോഴാണ്?",
    "मेरे घुटने में बहुत दर्द है",
    "തലവേദനയുണ്ട്",
  ])("%s is not urgent", (text) => {
    expect(isUrgent(text)).toBe(false);
  });

  it("splits on any punctuation and keeps Malayalam vowel signs inside words", () => {
    expect(words(normalize("നെഞ്ചിൽ,വേദന. ok"))).toEqual(["നെഞ്ചില്", "വേദന", "ok"]);
  });
});

describe("Malayalam bystander wording", () => {
  it.each([
    "അപ്പൂപ്പൻ വിളിച്ചിട്ട് ഉണരുന്നില്ല",
    "മുത്തശ്ശി തലകറങ്ങി വീണു",
    "ammamma thala karangi veenu",
    "appooppan unarunnilla",
    "അച്ഛന് ബോധം വരുന്നില്ല",
  ])("%s is urgent", (text) => {
    expect(isUrgent(text)).toBe(true);
  });

  it.each(["അവൻ രാവിലെ നേരത്തെ ഉണരും", "തലകറക്കം ഉണ്ട്"])("%s is not urgent", (text) => {
    expect(isUrgent(text)).toBe(false);
  });
});
