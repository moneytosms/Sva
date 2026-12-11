"use client";

import Link from "next/link";
import { useProfiles } from "@/components/ProfileProvider";
import { StatusPillView, TileBody } from "@/components/circle/StatusPill";
import { useCirclePeople } from "@/components/circle/useCirclePeople";
import { useAccount } from "@/lib/account/useAccount";
import { buildGroup } from "@/lib/circle/group";
import { useLocale, useT } from "@/lib/i18n/context";

// Signed-in only: signed out the widget is hidden, not teased (ADR 0016). Also nothing while the
// account status settles.
export function CircleWidget() {
  const { status } = useAccount();
  return status === "signed_in" ? <CircleGroup /> : null;
}

function CircleGroup() {
  const t = useT();
  const locale = useLocale();
  const { owner, visible, active, switchProfile } = useProfiles();
  const { loaded, refreshFailed } = useCirclePeople();

  const members = buildGroup({
    owner,
    dependants: visible.filter((p) => p.id !== owner?.id),
    people: loaded?.people ?? [],
    now: loaded?.now ?? new Date(0),
    locale,
    youLabel: t("circle.group.you"),
    youAre: (relation) => t("circle.group.youAre", { relation }),
  });
  const alone = loaded !== null && members.length <= 1;

  return (
    <section className="card glass" aria-label={t("circle.title")}>
      <h3 className="section-heading">{t("circle.title")}</h3>
      <ul className="circle-group">
        {members.map((m) => (
          <li key={m.key}>
            {m.kind === "person" && m.subjectId !== null ? (
              <StatusPillView subjectId={m.subjectId} model={{ title: m.name, relation: m.relation, chip: m.chip ?? { text: "", tone: "muted" }, ariaLabel: m.ariaLabel }} />
            ) : (
              <button
                type="button"
                className="card glass circle-pill"
                aria-label={m.ariaLabel}
                aria-current={m.profileId === active?.id ? "true" : undefined}
                onClick={() => m.profileId !== null && void switchProfile(m.profileId)}
              >
                <TileBody kind={m.kind} name={m.name} relation={m.relation} chip={m.chip} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {alone && <p className="hint">{t("circle.group.empty")}</p>}
      {refreshFailed && <p className="hint">{t("circleView.refreshFailed")}</p>}
      <div className="circle-group-action">
        <Link href="/circle" className={`button button-small ${alone ? "button-primary" : "button-glass"}`}>
          {alone ? t("circle.group.invite") : t("today.circle.open")}
        </Link>
      </div>
    </section>
  );
}
