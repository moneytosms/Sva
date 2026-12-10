"use client";

import { MessageCircle } from "lucide-react";
import { useT } from "@/lib/i18n/context";
import { waLink } from "@/lib/platform/share";

const PREVIEW = 60;

// First line, trimmed, so the accessible name says what is being shared without reading it all out.
function preview(text: string): string {
  const first = (text.split("\n").find((l) => l.trim()) ?? "").trim();
  const cps = [...first];
  return cps.length > PREVIEW ? `${cps.slice(0, PREVIEW).join("")}...` : first;
}

// A real link: the user's own click opens WhatsApp with the text ready, and they press send
// there. Nothing is sent by Sva, and nothing opens by itself.
export function WhatsAppShareButton({ text, phone, label }: { text: string; phone?: string; label?: string }) {
  const t = useT();
  if (!text.trim()) return null;
  const shown = label ?? t("shell.share.whatsapp");
  return (
    <div className="share-whatsapp">
      <a
        className="button"
        href={waLink(text, phone)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("shell.share.whatsappAria", { label: shown, what: preview(text) })}
      >
        <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
        {shown}
      </a>
      <p className="hint">{t("shell.share.selfSend")}</p>
    </div>
  );
}
