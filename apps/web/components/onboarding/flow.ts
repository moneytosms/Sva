export const STEPS = ["welcome", "language", "who", "mic", "try"] as const;
export type StepId = (typeof STEPS)[number];

// Stored on the profile as plain English words, like the sample profiles ("Self", "Mother").
export const RELATIONS = { self: "Self", parent: "Parent", other: "Other" } as const;
export type Who = keyof typeof RELATIONS;

export type Draft = { step: number; who: Who | ""; name: string; createdId: string | null };
export type Action =
  | { type: "next" }
  | { type: "back" }
  | { type: "who"; who: Who }
  | { type: "name"; name: string }
  | { type: "created"; id: string };

export const initialDraft: Draft = { step: 0, who: "", name: "", createdId: null };

// Step and answers are separate fields, so going back never clears what was typed or chosen.
export function reduce(d: Draft, a: Action): Draft {
  switch (a.type) {
    case "next":
      return { ...d, step: Math.min(d.step + 1, STEPS.length - 1) };
    case "back":
      return { ...d, step: Math.max(d.step - 1, 0) };
    case "who":
      return { ...d, who: a.who };
    case "name":
      return { ...d, name: a.name };
    case "created":
      return { ...d, createdId: a.id };
  }
}

export function validateWho(d: Pick<Draft, "who" | "name">): { ok: true; relation: string; displayName: string } | { ok: false } {
  const displayName = d.name.trim();
  if (!d.who || displayName.length < 1 || displayName.length > 60) return { ok: false };
  return { ok: true, relation: RELATIONS[d.who], displayName };
}

// Asks for the microphone only when called, and gives it straight back: this step only checks permission.
export async function probeMicrophone(media: Pick<MediaDevices, "getUserMedia"> | undefined): Promise<boolean> {
  if (!media) return false;
  try {
    const stream = await media.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}
