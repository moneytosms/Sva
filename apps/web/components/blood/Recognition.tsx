"use client";

import { Droplet, Download } from "lucide-react";
import { useMemo, useState } from "react";
import type { Donor } from "@/lib/account/donor";
import { badgesFor, certificateModel, certificateSvg, firstNameOf, svgToPng } from "@/lib/blood/recognition";
import { useI18n } from "@/lib/i18n/context";
import { formatDate } from "@/lib/i18n/t";
import styles from "./donor.module.css";

// Thanks only. The card carries a first name, a count and a date, all from what the person told us.
export function Recognition({ donor, name }: { donor: Donor; name: string | null | undefined }) {
  const { t, locale } = useI18n();
  const [failed, setFailed] = useState(false);
  const count = donor.profile.donationCount;
  const badges = badgesFor(count);
  const latest = donor.donations.reduce<string | null>((m, d) => (m === null || d.date > m ? d.date : m), null);

  const text = useMemo(() => {
    const m = certificateModel(firstNameOf(name), count, latest);
    return {
      title: t("donor.card.title"),
      name: m.firstName,
      body: t("donor.card.body", { count: m.count }),
      latest: m.latestDate ? t("donor.card.latest", { date: formatDate(m.latestDate, locale, "UTC") }) : null,
      footer: t("donor.card.footer"),
    };
  }, [t, locale, name, count, latest]);

  if (badges.length === 0) return null;

  const svg = certificateSvg(text);
  const plain = [text.name, text.body, text.latest].filter(Boolean).join(" ");

  async function download() {
    setFailed(false);
    try {
      const png = await svgToPng(svg);
      const url = URL.createObjectURL(png);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sva-thank-you.png";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setFailed(true);
    }
  }

  return (
    <section className="card glass" aria-labelledby="donor-thanks-h">
      <h3 className="section-heading" id="donor-thanks-h">
        {t("donor.thanks.title")}
      </h3>
      <ul className={styles.badges}>
        {badges.map((b) => (
          <li key={b.id}>
            <span className={styles.badgeIcon}>
              <Droplet size={26} strokeWidth={1.75} aria-hidden="true" />
            </span>
            {t(`donor.badge.${b.id}`)}
          </li>
        ))}
      </ul>
      {/* eslint-disable-next-line @next/next/no-img-element -- an inline SVG data URL, nothing is fetched */}
      <img className={styles.card} alt={t("donor.card.alt", { text: plain })} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} />
      <div className="actions">
        <button type="button" className="button button-primary" onClick={() => void download()}>
          <Download size={20} strokeWidth={1.75} aria-hidden="true" />
          {t("donor.card.download")}
        </button>
      </div>
      <p className={failed ? "notice" : undefined} role="status" aria-live="polite">
        {failed ? t("donor.card.failed") : ""}
      </p>
    </section>
  );
}
