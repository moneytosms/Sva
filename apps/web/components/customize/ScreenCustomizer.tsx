"use client";

import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { useT } from "@/lib/i18n/context";
import { SCREEN_SECTIONS, type ScreenId, type ScreenLayoutState } from "@/lib/layout/screenLayout";
import styles from "./ScreenCustomizer.module.css";

export function ScreenCustomizer({ screen, layout }: { screen: ScreenId; layout: ScreenLayoutState }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { items } = layout;
  const onlyVisible = items.filter((i) => i.visible).length === 1;
  return (
    <>
      <button type="button" className="icon-button" aria-label={t("customize.button")} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <SlidersHorizontal size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <Sheet title={t("customize.title")} icon={<SlidersHorizontal size={18} aria-hidden="true" />} onClose={() => setOpen(false)}>
          <ul className={styles.list}>
            {items.map((item, i) => {
              const def = SCREEN_SECTIONS[screen].find((s) => s.id === item.id);
              if (!def) return null;
              const section = t(def.label);
              return (
                <li key={item.id} className={styles.item}>
                  <label className="switch-row">
                    <span>{section}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      className="switch"
                      aria-label={t("customize.toggleAria", { section })}
                      checked={item.visible}
                      disabled={item.visible && onlyVisible}
                      onChange={() => layout.toggle(item.id)}
                    />
                  </label>
                  <div className={styles.controls}>
                    <button type="button" className="icon-button" aria-label={t("customize.moveUpAria", { section })} disabled={i === 0} onClick={() => layout.move(item.id, "up")}>
                      <ArrowUp size={18} aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-button" aria-label={t("customize.moveDownAria", { section })} disabled={i === items.length - 1} onClick={() => layout.move(item.id, "down")}>
                      <ArrowDown size={18} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <button type="button" className={`button button-glass ${styles.reset}`} onClick={layout.reset}>
            {t("customize.reset")}
          </button>
        </Sheet>
      )}
    </>
  );
}
