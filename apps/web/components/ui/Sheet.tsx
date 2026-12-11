"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { useT } from "@/lib/i18n/context";

type Props = {
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
};

// Bottom sheet on phones, centered dialog on wider screens. React Aria portals the overlay to <body>
// (a `.glass` ancestor's backdrop-filter would otherwise contain it) and supplies the focus trap,
// Escape, scrim dismiss and scroll lock. Callers mount it only while open, so it is always open here.
export function Sheet({ title, icon, onClose, children }: Props) {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  // Declared before the focus effect so it records the opening control first; restores it on close.
  useReturnFocus(true);
  // Runs once on open: focus the first control instead of the dialog container.
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("input, textarea, select, .sheet-body button")?.focus();
  }, []);
  return (
    <ModalOverlay
      className="sheet-backdrop"
      isOpen
      isDismissable
      onOpenChange={(open) => !open && onClose()}
    >
      <Modal className="sheet-modal">
        <Dialog ref={ref} className="sheet glass-strong" role="dialog" aria-label={title}>
          <span className="sheet-grabber" aria-hidden="true" />
          <button
            type="button"
            className="icon-button sheet-close"
            aria-label={t("today.sheet.close")}
            onClick={onClose}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <h3 className="sheet-heading sheet-title">
            {icon && (
              <span className="sheet-icon" aria-hidden="true">
                {icon}
              </span>
            )}
            {title}
          </h3>
          <div className="sheet-body">{children}</div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

export { Steps } from "./Steps";

export function IconInput({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="input-wrap">
      <span className="input-icon" aria-hidden="true">
        {icon}
      </span>
      {children}
    </span>
  );
}
