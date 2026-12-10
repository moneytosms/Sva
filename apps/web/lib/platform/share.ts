// wa.me links the user sends themselves. Sva sends nothing and calls no WhatsApp API (ADR 0010).
// Native share (M5-07) will swap the internals; keep these signatures small and stable.

export const WA_MAX_CODE_POINTS = 1500;
const DOTS = "...";

function clip(text: string): string {
  const cps = [...text];
  if (cps.length <= WA_MAX_CODE_POINTS) return text;
  let cut = cps.slice(0, WA_MAX_CODE_POINTS - DOTS.length).join("");
  const nl = cut.lastIndexOf("\n");
  if (nl > 0) cut = cut.slice(0, nl);
  return cut.trimEnd() + DOTS;
}

// Digits only, no leading zeros, 10 to 15 digits; anything else means "no phone".
function digits(phone: string | undefined): string {
  const d = (phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  return d.length >= 10 && d.length <= 15 ? d : "";
}

export function waLink(text: string, phone?: string): string {
  return `https://wa.me/${digits(phone)}?text=${encodeURIComponent(clip(text))}`;
}

// Call from a click handler only, never after an await (popup blockers). Prefer a real
// link (WhatsAppShareButton) wherever possible.
export function openWhatsApp(text: string, phone?: string): void {
  window.open(waLink(text, phone), "_blank", "noopener");
}
