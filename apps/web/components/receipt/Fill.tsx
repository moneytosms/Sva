import type { ReactNode } from "react";

// Translated sentence with one slot for source markup (a quote or emphasis), so the markup never enters the catalog.
export function Fill({ text, token, children }: { text: string; token: string; children: ReactNode }) {
  const i = text.indexOf(token);
  if (i < 0) return <>{text} {children}</>;
  return <>{text.slice(0, i)}{children}{text.slice(i + token.length)}</>;
}
