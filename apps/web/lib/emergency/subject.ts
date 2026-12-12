import { normalize } from "@/lib/plan/urgent";

// Whose card and script may be shown for an urgent statement. This never decides whether a statement is
// urgent (that stays isUrgent) and never delays the 112 message. Anything not clearly about the speaker is
// not-self, so the active profile's card stays hidden until the person confirms.
export type UrgentSubject = "self" | "other" | "unknown";

// Malayalam, Hindi and romanised terms are pending native review (docs/urgent-phrases-review.md,
// "Pending: bystander subject terms"). Listed here so the classifier works before the review lands.
const OTHER_EN = [
  "my sister",
  "my brother",
  "my mother",
  "my mom",
  "my father",
  "my dad",
  "my husband",
  "my wife",
  "my son",
  "my daughter",
  "my friend",
  "my grandmother",
  "my grandfather",
  "my child",
  "my baby",
  "mom",
  "mum",
  "mother",
  "dad",
  "father",
  "uncle",
  "aunt",
  "aunty",
  "grandma",
  "grandpa",
  "neighbour",
  "neighbor",
  "colleague",
  "boy",
  "girl",
  "guy",
  "patient",
  "someone",
  "somebody",
  "a man",
  "a woman",
  "a person",
  "he",
  "she",
  "they",
  "him",
  "her",
  "them",
];
const OTHER_PENDING_REVIEW = [
  "papa",
  "mummy",
  "maa",
  "bhai",
  "behen",
  "dadi",
  "dada",
  "amma",
  "achan",
  "appa",
  "पापा",
  "मम्मी",
  "माँ",
  "भाई",
  "बहन",
  "दादी",
  "दादा",
  "അപ്പ",
  "meri behen",
  "mera bhai",
  "meri maa",
  "mere papa",
  "ente amma",
  "ente achan",
  "ente chechi",
  "ente chettan",
  "मेरी बहन",
  "मेरा भाई",
  "मेरी मां",
  "मेरी माँ",
  "मेरे पिता",
  "मेरे पति",
  "मेरी पत्नी",
  "वह",
  "कोई",
  "അമ്മ",
  "അച്ഛൻ",
  "ചേച്ചി",
  "ചേട്ടൻ",
  "അനിയത്തി",
  "അനിയൻ",
  "ഭർത്താവ്",
  "ഭാര്യ",
  "അവൾ",
  "അവൻ",
  "ആരോ",
];
const SELF_EN = ["i", "i'm", "me", "myself", "my chest"];
const SELF_PENDING_REVIEW = ["मुझे", "मेरा सीना", "mujhe", "എനിക്ക്", "enikku"];

// Whole words only: the term must not touch a letter, mark or digit on either side, so "he" does not match "the hen".
const WORD_CHAR = String.raw`[\p{L}\p{M}\p{N}]`;
const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wholeWords = (terms: readonly string[]): RegExp =>
  new RegExp(
    `(?<!${WORD_CHAR})(?:${terms.map((t) => escapeRegExp(normalize(t))).join("|")})(?!${WORD_CHAR})`,
    "u",
  );

const OTHER = wholeWords([...OTHER_EN, ...OTHER_PENDING_REVIEW]);
const SELF = wholeWords([...SELF_EN, ...SELF_PENDING_REVIEW]);

// OTHER wins over SELF: "I think my sister fainted" is about the sister.
export function urgentSubject(text: string): UrgentSubject {
  const t = normalize(text);
  if (OTHER.test(t)) return "other";
  if (SELF.test(t)) return "self";
  return "unknown";
}

export const isSelf = (s: UrgentSubject): boolean => s === "self";
