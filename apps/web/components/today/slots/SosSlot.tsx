"use client";

import { Sos } from "@/components/sos/Sos";

// SOS on Today (#158). Hash entry points `#sos` and `#emergency` are handled here, so app/page.tsx stays untouched.
export function SosSlot() {
  return <Sos hash />;
}
