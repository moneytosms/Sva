"use client";

import { SignedInRoute } from "@/components/account/SignedInGate";
import { AdminConsole } from "@/components/admin/AdminConsole";

export default function AdminPage() {
  return (
    <SignedInRoute>
      <AdminConsole />
    </SignedInRoute>
  );
}
