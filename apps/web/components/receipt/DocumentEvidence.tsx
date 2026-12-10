import type { Evidence } from "@sva/contracts";
import type { OcrLine } from "@/lib/db/documents";

export function DocumentEvidence({ evidence, box, imageUrl, locale }: {
  evidence: Evidence;
  box?: OcrLine["box"];
  imageUrl: string | null;
  locale: string;
}) {
  const lang = /\p{Script=Malayalam}/u.test(evidence.quote) ? "ml"
    : /\p{Script=Devanagari}/u.test(evidence.quote) ? "hi" : locale;
  return (
    <div style={{ minWidth: 0 }}>
      {box && imageUrl && (
        <div style={{ position: "relative", width: "fit-content", maxWidth: "100%" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" style={{ display: "block", maxWidth: "100%", height: "auto" }} />
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              pointerEvents: "none",
              left: `${box.x * 100}%`,
              top: `${box.y * 100}%`,
              width: `${box.w * 100}%`,
              height: `${box.h * 100}%`,
              border: "2px solid #ffdb70",
              boxShadow: "0 0 0 1px #241900",
            }}
          />
        </div>
      )}
      <q lang={lang} style={{ overflowWrap: "anywhere" }}>{evidence.quote}</q>
    </div>
  );
}
