"use client";

import { Switch as AriaSwitch } from "react-aria-components";
import styles from "./Switch.module.css";

type Props = {
  isSelected: boolean;
  onChange: (selected: boolean) => void;
  children?: React.ReactNode;
  isDisabled?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
};

// iOS-style switch on React Aria: native input[role=switch] underneath, label wraps the whole row.
export function Switch({ children, className, ...rest }: Props) {
  return (
    <AriaSwitch {...rest} className={className ? `${styles.root} ${className}` : styles.root}>
      {children}
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
    </AriaSwitch>
  );
}
