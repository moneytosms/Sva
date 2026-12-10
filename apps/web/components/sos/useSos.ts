"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { sosReducer, type SosEffect, type SosEvent, type SosState } from "@/lib/sos/machine";
import { dropQueued, sendSos } from "@/lib/sos/send";

export type LocationStatus = "idle" | "getting" | "included" | "unavailable";

export type SosController = {
  state: SosState;
  // Wall clock of the last event or tick; the countdown is derived from it, never counted.
  now: number;
  dispatch: (event: SosEvent) => void;
  location: LocationStatus;
  requestLocation: () => void;
};

const IDLE: SosState = { phase: "idle" };
const clockRuns = (s: SosState) => s.phase === "holding" || (s.phase === "active" && (s.alert.kind === "window" || s.alert.kind === "queued"));

// Owns one SOS flow: the machine state plus the effects it asks for. Lives in the SOS component tree, not in the
// Ayu panel, so a closed panel does not drop it; a profile switch or unmount does.
export function useSos(): SosController {
  const { active, session: manager } = useProfiles();
  const session = useSession();
  const [state, setState] = useState<SosState>(IDLE);
  const [now, setNow] = useState(0);
  const [location, setLocation] = useState<LocationStatus>("idle");
  const ref = useRef<SosState>(IDLE);
  const sendCtl = useRef<AbortController | null>(null);
  const live = useRef({
    session,
    subjectId: active?.id ?? null,
    locale: active?.locale ?? "en-IN",
  });
  const locationAsked = useRef(false);

  useEffect(() => {
    live.current = {
      session,
      subjectId: active?.id ?? null,
      locale: active?.locale ?? "en-IN",
    };
  });

  const dispatchRef = useRef<(event: SosEvent) => void>(() => {});

  const run = useCallback(
    (effect: SosEffect) => {
      if (effect.type === "dropQueued") return dropQueued(effect.clientEventId);
      if (effect.type === "startScript") return; // the card and script panel show as soon as the state is active
      const { session: s, subjectId, locale } = live.current;
      const eventId = effect.clientEventId;
      if (!subjectId) return dispatchRef.current({ type: "sendResult", eventId, result: { status: "not_signed_in" } });
      const mine = new AbortController();
      sendCtl.current = mine;
      const signal = AbortSignal.any([s.signal, mine.signal]);
      const req = {
        clientEventId: eventId,
        subjectId,
        triggeredAt: new Date(effect.triggeredAt).toISOString(),
        location: effect.location,
        locale,
      };
      void sendSos(req, signal).then((result) => {
        if (signal.aborted || !manager.isCurrent(s)) return;
        dispatchRef.current({ type: "sendResult", eventId, result });
      });
    },
    [manager],
  );

  const dispatch = useCallback(
    (event: SosEvent) => {
      const t = Date.now();
      const step = sosReducer(ref.current, event, t);
      if (event.type === "close") sendCtl.current?.abort();
      if (step.state.phase === "active" && ref.current.phase !== "active") {
        locationAsked.current = false;
        setLocation("idle");
      }
      ref.current = step.state;
      setState(step.state);
      setNow(t);
      for (const effect of step.effects) run(effect);
    },
    [run],
  );

  useEffect(() => {
    dispatchRef.current = dispatch;
  }, [dispatch]);

  // Only while something is timed. Remaining time comes from timestamps, so a throttled background tab catches up.
  const ticking = clockRuns(state);
  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => dispatch({ type: "tick" }), 100);
    return () => window.clearInterval(id);
  }, [ticking, dispatch]);

  useEffect(() => {
    const onOnline = () => dispatch({ type: "online" });
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [dispatch]);

  // A profile switch or clear aborts the session: close the flow so no stale result or alert is applied.
  useEffect(() => {
    const onAbort = () => dispatch({ type: "close" });
    session.signal.addEventListener("abort", onAbort);
    return () => session.signal.removeEventListener("abort", onAbort);
  }, [session, dispatch]);

  useEffect(
    () => () => {
      sendCtl.current?.abort();
      const s = ref.current;
      if (s.phase === "active") dropQueued(s.eventId);
    },
    [],
  );

  // The only place that asks for the position, and only after the user pressed "Include my approximate location".
  const requestLocation = useCallback(() => {
    const start = ref.current;
    if (locationAsked.current || start.phase !== "active" || start.alert.kind !== "window") return;
    locationAsked.current = true;
    const { session: s } = live.current;
    const fail = () => setLocation("unavailable");
    if (typeof navigator === "undefined" || !navigator.geolocation) return fail();
    setLocation("getting");
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const cur = ref.current;
          // Late fixes (after the window, a close or a profile switch) are dropped, and the UI never claims them.
          if (!manager.isCurrent(s) || cur.phase !== "active" || cur.eventId !== start.eventId || cur.alert.kind !== "window") return fail();
          dispatch({ type: "includeLocation", location: { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: Math.round(pos.coords.accuracy) } });
          setLocation("included");
        },
        fail,
        { timeout: 5000, maximumAge: 0, enableHighAccuracy: false },
      );
    } catch {
      fail();
    }
  }, [dispatch, manager]);

  return { state, now, dispatch, location, requestLocation };
}
