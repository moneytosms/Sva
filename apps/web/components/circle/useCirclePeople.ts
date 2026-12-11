"use client";

import type { CirclePerson } from "@sva/contracts";
import { useEffect, useState } from "react";
import type { z } from "zod";
import { fetchCircle } from "@/lib/account/circleView";

const POLL_MS = 60 * 1000;

type Person = z.infer<typeof CirclePerson>;
type Loaded = { people: Person[]; now: Date };

// Signed-in only (the widget mounts it then). Nothing is cached: state lives in the component and
// is dropped on unmount, so signing out clears it. A failed refresh keeps the last good list.
export function useCirclePeople(): { loaded: Loaded | null; refreshFailed: boolean } {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);

  useEffect(() => {
    let controller: AbortController | null = null;

    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      controller?.abort();
      const current = new AbortController();
      controller = current;
      void fetchCircle(current.signal).then((result) => {
        if (current.signal.aborted) return;
        if (result.ok) {
          setLoaded({ people: result.data.people, now: new Date() });
          setRefreshFailed(false);
        } else {
          setRefreshFailed(true);
        }
      });
    };

    refresh();
    const timer = setInterval(refresh, POLL_MS);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      controller?.abort();
    };
  }, []);

  return { loaded, refreshFailed };
}
