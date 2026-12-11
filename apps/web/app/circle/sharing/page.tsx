import type { Metadata } from "next";
import { NudgeSettings } from "@/components/circle/NudgeSettings";
import { SharingHeader, WhatFamilySees } from "@/components/circle/WhatFamilySees";
import { SignedInRoute } from "@/components/account/SignedInGate";
import styles from "@/components/circle/Circle.module.css";
import { Onboarding } from "@/components/Onboarding";

export const metadata: Metadata = { title: "What your family sees · Sva" };

export default function SharingPage() {
  return (
    <>
      <SharingHeader />
      <Onboarding>
        <SignedInRoute>
        <div className={styles.stack}>
          <WhatFamilySees />
          <NudgeSettings />
        </div>
        </SignedInRoute>
      </Onboarding>
    </>
  );
}
