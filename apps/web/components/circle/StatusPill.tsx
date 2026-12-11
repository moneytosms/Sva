import Link from "next/link";
import type { PillChip, PillModel } from "@/lib/circle/pill";
import { initialsOf } from "@/lib/circle/group";

// Shared tile body: initials avatar, name, relationship, one status chip. The chip text carries the
// status; the dot only adds colour to it.
export function TileBody({ name, relation, chip }: { name: string; relation: string | null; chip: PillChip | null }) {
  return (
    <>
      <span className="avatar circle-pill-avatar" aria-hidden="true">
        {initialsOf(name)}
      </span>
      <span className="circle-pill-text">
        <span className="circle-pill-title">{name}</span>
        {relation !== null && <span className="circle-pill-meta">{relation}</span>}
      </span>
      {chip !== null && (
        <span className={`circle-pill-chip circle-pill-chip-${chip.tone}`}>
          {chip.tone !== "muted" && <span aria-hidden="true" className="circle-pill-dot-mark" />}
          {chip.text}
        </span>
      )}
    </>
  );
}

// Props only, so this renders the same in tests and in the browser. The whole tile is one link.
export function StatusPillView({ subjectId, model }: { subjectId: string; model: Pick<PillModel, "title" | "relation" | "chip" | "ariaLabel"> }) {
  return (
    <Link
      href={`/person?id=${encodeURIComponent(subjectId)}`}
      className="card glass circle-pill"
      aria-label={model.ariaLabel}
    >
      <TileBody name={model.title} relation={model.relation} chip={model.chip} />
    </Link>
  );
}
