export const STEPS = ["welcome", "language", "name", "mic", "try"] as const;
export type StepId = (typeof STEPS)[number];

// The device holds one person (ADR 0016), stored with the plain English relation "Self".
export const SELF_RELATION = "Self";

export type Draft = { step: number; name: string; createdId: string | null };
export type Action = { type: "next" } | { type: "back" } | { type: "name"; name: string } | { type: "created"; id: string };

export const initialDraft: Draft = { step: 0, name: "", createdId: null };

// Step and answers are separate fields, so going back never clears what was typed.
export function reduce(d: Draft, a: Action): Draft {
  switch (a.type) {
    case "next":
      return { ...d, step: Math.min(d.step + 1, STEPS.length - 1) };
    case "back":
      return { ...d, step: Math.max(d.step - 1, 0) };
    case "name":
      return { ...d, name: a.name };
    case "created":
      return { ...d, createdId: a.id };
  }
}

export function validateName(d: Pick<Draft, "name">): { ok: true; displayName: string } | { ok: false } {
  const displayName = d.name.trim();
  if (displayName.length < 1 || displayName.length > 60) return { ok: false };
  return { ok: true, displayName };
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
