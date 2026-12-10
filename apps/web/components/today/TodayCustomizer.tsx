"use client";

import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { useT } from "@/lib/i18n/context";
import type { TodayLayoutState } from "@/lib/today/layout";
import styles from "./TodayCustomizer.module.css";

export function TodayCustomizer({ layout }: { layout: TodayLayoutState }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { items } = layout;
  return (
    <>
      <button type="button" className={`button button-glass button-small ${styles.trigger}`} onClick={() => setOpen(true)}>
        <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
        {t("today.customize.button")}
      </button>
      {open && (
        <Sheet title={t("today.customize.title")} icon={<SlidersHorizontal size={18} aria-hidden="true" />} onClose={() => setOpen(false)}>
          <ul className={styles.list}>
            {items.map((item, i) => {
              const widget = t(`today.customize.widget.${item.id}`);
              return (
                <li key={item.id} className={styles.item}>
                  <label className="switch-row">
                    <span>{widget}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      className="switch"
                      aria-label={t("today.customize.toggleAria", { widget })}
                      checked={item.visible}
                      onChange={() => layout.toggle(item.id)}
                    />
                  </label>
                  <div className={styles.controls}>
                    <button type="button" className="icon-button" aria-label={t("today.customize.moveUpAria", { widget })} disabled={i === 0} onClick={() => layout.move(item.id, "up")}>
                      <ArrowUp size={18} aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-button" aria-label={t("today.customize.moveDownAria", { widget })} disabled={i === items.length - 1} onClick={() => layout.move(item.id, "down")}>
                      <ArrowDown size={18} aria-hidden="true" />
                    </button>
                    <span className={styles.column} role="group" aria-label={t("today.customize.columnAria", { widget })}>
                      {(["left", "right"] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`button button-glass button-small ${item.column === c ? styles.columnOn : ""}`}
                          aria-pressed={item.column === c}
                          onClick={() => layout.setColumn(item.id, c)}
                        >
                          {t(c === "left" ? "today.customize.moveLeft" : "today.customize.moveRight")}
                        </button>
                      ))}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          <button type="button" className={`button button-glass ${styles.reset}`} onClick={layout.reset}>
            {t("today.customize.reset")}
          </button>
        </Sheet>
      )}
    </>
  );
}
