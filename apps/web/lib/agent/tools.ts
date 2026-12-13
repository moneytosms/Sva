// The core tools (#453). Everything here reads local data; the one write, log_dose,
// is confirmed by the person and goes through ctx.commit.
import { z } from "zod";
import { placesHref } from "@/lib/ayu/placeIntent";
import { moduleFor } from "@/lib/civic/categories/registry";
import { placesGrant, roundNear, searchLive } from "@/lib/civic/live";
import { searchUrl } from "@/lib/civic/maps";
import { District, PlaceCategory } from "@/lib/civic/placeSchema";
import { type Coordinates, filterPlaces, haversineKm } from "@/lib/civic/places";
import { currentMode } from "@/lib/processing/mode";
import type { MedicationPlan } from "@/lib/db/plans";
import type { MessageKey } from "@/lib/i18n/messages";
import { createT, type TFunction } from "@/lib/i18n/t";
import { fmtMeal, fmtQty } from "@/lib/plan/format";
import { type DoseState, slotsFor, todaysOccurrences } from "@/lib/plan/occurrences";
import { buildSummary, defaultRange, summaryRows } from "@/lib/plan/summary";
import { nextDose } from "@/lib/plan/today";
import { AGENT_DESTINATIONS } from "./contract";
import type { DoseLoggedCard, MedicinesCard, NavigateCard, PlacesCard, SummaryCard, TodayCard } from "./cards";
import { registerTool, type ToolContext } from "./registry";

const MAX_PLACES = 5;

const STATE: Record<DoseState, MessageKey> = {
  upcoming: "today.dose.stateUpcoming",
  due: "today.dose.stateDue",
  snoozed: "today.dose.stateSnoozed",
  not_reported: "today.dose.stateNotReported",
  taken: "today.dose.stateTaken",
  skipped: "today.dose.stateSkipped",
};

const tr = (ctx: ToolContext): TFunction => createT(ctx.locale);

function need<T>(v: T | null): T {
  if (v === null) throw new Error("local storage is unavailable");
  return v;
}

const doseOf = (p: MedicationPlan) => fmtQty(p.dose) ?? "";

async function today(ctx: ToolContext) {
  const plans = need(ctx.repos.plans);
  const doses = need(ctx.repos.doses);
  const [active, reports, prefs, snoozes] = await ctx.guard(Promise.all([
    plans.listActive(ctx.profileId), doses.reports(ctx.profileId), doses.reminderPrefs(ctx.profileId), doses.snoozes(ctx.profileId),
  ]));
  const byId = new Map(active.map((p) => [p.id, p]));
  const occurrences = todaysOccurrences(active, reports, prefs, new Date(), ctx.timeZone, snoozes);
  return { byId, occurrences };
}

registerTool("read_today", async (_args, ctx) => {
  const t = tr(ctx);
  const { byId, occurrences } = await today(ctx);
  const items: TodayCard["items"] = occurrences.map((o) => {
    const p = byId.get(o.planId)!;
    return { occurrenceId: o.id, medicationId: o.planId, name: p.nameRaw, dose: doseOf(p), time: o.reminderTime, state: o.state };
  });
  const card: TodayCard = { kind: "today", items };
  return {
    forModel: { doses: items.map(({ medicationId, name, dose, time, state }) => ({ medicationId, name, dose, time, state })) },
    card,
    say: items.length
      ? items.map((i) => t("agent.today.item", { name: i.name, time: i.time, state: t(STATE[i.state]) })).join(" ")
      : t("agent.today.none"),
  };
});

registerTool("read_medicines", async (_args, ctx) => {
  const t = tr(ctx);
  const active = await ctx.guard(need(ctx.repos.plans).listActive(ctx.profileId));
  const items: MedicinesCard["items"] = active.map((p) => ({
    medicationId: p.id,
    name: p.nameRaw,
    strength: fmtQty(p.strength),
    dose: doseOf(p),
    times: slotsFor(p).flatMap((s) => (s.medicalTime ? [s.medicalTime] : [])),
    meal: fmtMeal(p.mealTiming, t),
  }));
  const card: MedicinesCard = { kind: "medicines", items };
  return {
    forModel: { medicines: items.map((i) => ({ ...i })) },
    card,
    say: items.length
      ? t("agent.medicines.say", { count: items.length, names: items.map((i) => i.name).join(", ") })
      : t("agent.medicines.none"),
  };
});

const LogDose = z.strictObject({ medicationId: z.string().min(1).max(64), status: z.enum(["taken", "skipped"]) });

registerTool("log_dose", async (args, ctx) => {
  const t = tr(ctx);
  const a = LogDose.parse(args);
  const { byId, occurrences } = await today(ctx);
  const mine = occurrences.filter((o) => o.planId === a.medicationId);
  // The open dose first; a dose past its window can still be reported (latest one).
  const open = nextDose(mine) ?? mine.filter((o) => o.state === "not_reported").at(-1);
  const plan = byId.get(a.medicationId);
  if (!plan || !open) return { forModel: { saved: false, reason: "no_open_dose" }, say: t("agent.dose.none") };
  const status = t(a.status === "taken" ? "today.dose.statusTaken" : "today.dose.statusSkipped");
  const yes = await ctx.confirm({
    kind: "confirm",
    title: t("agent.dose.title"),
    readback: t("agent.dose.readback", { name: plan.nameRaw, time: open.reminderTime, status }),
    fields: [
      { label: t("agent.dose.medicine"), value: plan.nameRaw },
      { label: t("agent.dose.time"), value: open.reminderTime },
      { label: t("agent.dose.report"), value: status },
    ],
  });
  if (!yes) return { forModel: { saved: false, reason: "person_said_no" }, say: t("agent.notSaved") };
  const r = await ctx.commit((pid) => need(ctx.repos.doses).report({ activeProfileId: pid, occurrenceId: open.id, status: a.status, now: new Date() }));
  const card: DoseLoggedCard = { kind: "dose_logged", name: plan.nameRaw, status: r.report.status, time: open.reminderTime, created: r.created };
  return {
    forModel: { saved: true, name: plan.nameRaw, status: r.report.status, alreadyRecorded: !r.created },
    card,
    say: t(r.created ? "today.dose.saved" : "today.dose.already", { status: t(r.report.status === "taken" ? "today.dose.statusTaken" : "today.dose.statusSkipped") }),
  };
}, { write: true });

const FindPlaces = z.strictObject({ category: PlaceCategory, district: District.optional(), accessible: z.boolean().optional() });

const DISTRICT_CENTRES: Record<z.infer<typeof District>, Coordinates> = {
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366 },
  kollam: { lat: 8.8932, lng: 76.6141 },
  pathanamthitta: { lat: 9.2648, lng: 76.7870 },
  alappuzha: { lat: 9.4981, lng: 76.3388 },
  kottayam: { lat: 9.5916, lng: 76.5222 },
  idukki: { lat: 9.9189, lng: 77.1025 },
  ernakulam: { lat: 9.9816, lng: 76.2999 },
  thrissur: { lat: 10.5276, lng: 76.2144 },
  palakkad: { lat: 10.7867, lng: 76.6548 },
  malappuram: { lat: 11.0510, lng: 76.0711 },
  kozhikode: { lat: 11.2588, lng: 75.7804 },
  wayanad: { lat: 11.6854, lng: 76.1320 },
  kannur: { lat: 11.8745, lng: 75.3704 },
  kasaragod: { lat: 12.4996, lng: 74.9869 },
};

function browserNear(): Promise<Coordinates | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve(roundNear(coords.latitude, coords.longitude)),
        () => resolve(null),
        { maximumAge: 60_000, timeout: 4000, enableHighAccuracy: false },
      );
    } catch {
      resolve(null);
    }
  });
}

registerTool("find_places", async (args, ctx) => {
  const t = tr(ctx);
  const a = FindPlaces.parse(args);
  // "Near me" (no district): sort the listed places by distance. The position stays on the device.
  const here = a.district ? null : await browserNear();
  const all = filterPlaces({ category: a.category, district: a.district, near: here ?? undefined });
  const wheelchair = a.accessible
    ? all.filter((p) => p.accessibility?.toilet.value === "yes" || p.accessibility?.entrance.value === "yes")
    : [];
  const found = (wheelchair.length ? wheelchair : all).slice(0, MAX_PLACES);
  const accessibleMatched = a.accessible ? wheelchair.length > 0 : null;
  const rawHandoff = !found.length ? moduleFor(a.category).handoffs[0] : undefined;
  const handoffUrl = rawHandoff
    ? rawHandoff.id === "toilet_search" && a.district
      ? searchUrl("public toilet", a.district)
      : rawHandoff.url
    : null;

  const liveCategory = a.category === "blood_centre"
    ? null
    : a.category === "jan_aushadhi" || a.category === "pharmacy_24x7"
      ? ("pharmacy" as const)
      : a.category;
  const shouldLive = Boolean(liveCategory) && (!found.length || a.category === "public_toilet" || a.category === "diagnostic_lab" || Boolean(a.accessible));
  const hasGrant = Boolean(placesGrant(ctx.profileId));
  let liveResults: (Record<string, unknown> & { km?: string })[] = [];
  let liveError: string | null = null;
  const needsLiveConsent = shouldLive && !hasGrant;

  if (shouldLive && liveCategory && hasGrant) {
    if (currentMode() !== "connected") {
      liveError = "offline";
    } else {
      const geo = await browserNear();
      const near = geo ?? (a.district ? roundNear(DISTRICT_CENTRES[a.district].lat, DISTRICT_CENTRES[a.district].lng) : null);
      const reply = await ctx.guard(searchLive({ category: liveCategory, near, locality: near ? null : (a.district ?? null) }, ctx.signal, ctx.profileId));
      if (reply.ok) {
        liveResults = reply.data.results.slice(0, MAX_PLACES).map((p) =>
          near && p.lat !== null && p.lng !== null
            ? { ...p, km: haversineKm(near, { lat: p.lat, lng: p.lng }).toFixed(1) }
            : { ...p },
        );
      } else {
        liveError = reply.reason;
      }
    }
  }

  const totalCount = found.length + liveResults.length;
  const hasLiveAccessEvidence = liveResults.some((r) => {
    const acc = r.accessibility as { toilet?: string; entrance?: string } | null | undefined;
    return acc?.toilet === "yes" || acc?.entrance === "yes";
  });
  const anyAccessEvidence = accessibleMatched === true || hasLiveAccessEvidence;

  const card: PlacesCard & Record<string, unknown> = {
    kind: "places",
    category: a.category,
    district: a.district ?? null,
    href: placesHref({ category: a.category, district: a.district }),
    accessibleMatched,
    ...(handoffUrl ? { handoffUrl } : {}),
    ...(needsLiveConsent ? { needsLiveConsent: true } : {}),
    ...(liveResults.length ? { liveResults } : {}),
    ...(liveError ? { liveError } : {}),
    items: found.map(({ id, name, address, phone, hours, mapUrl, lat, lng, accessibility, cleanliness }) => ({
      id, name, address, phone, hours, mapUrl, lat, lng, accessibility, cleanliness,
      ...(here && lat !== null && lng !== null ? { km: haversineKm(here, { lat, lng }).toFixed(1) } : {}),
    })),
  };

  const say = !totalCount
    ? [
        t("agent.places.none"),
        handoffUrl ? t("agent.places.handoff") : "",
        handoffUrl && a.accessible ? t("agent.places.handoffAccessUnknown") : "",
      ].filter(Boolean).join(" ")
    : [t("agent.places.say", { count: totalCount }), a.accessible && !anyAccessEvidence ? t("agent.places.accessUnknown") : ""]
        .filter(Boolean).join(" ");

  return {
    forModel: {
      count: totalCount,
      liveCount: liveResults.length,
      wheelchairAccessRecorded: a.accessible ? anyAccessEvidence : null,
      handoffOffered: Boolean(handoffUrl),
      needsLiveConsent,
      places: [
        ...found.map((p) => ({ name: p.name, district: p.district, km: here && p.lat !== null && p.lng !== null ? haversineKm(here, { lat: p.lat, lng: p.lng }).toFixed(1) : null })),
        ...liveResults.map((p) => ({ name: p.name, km: p.km ?? null })),
      ],
    },
    card,
    say,
  };
});

registerTool("navigate", async (args, ctx) => {
  const { path } = z.strictObject({ path: z.enum(AGENT_DESTINATIONS) }).parse(args);
  const card: NavigateCard = { kind: "navigate", path };
  return { forModel: { opened: path }, card, say: tr(ctx)("agent.navigate.say") };
});

registerTool("read_visit_summary", async (_args, ctx) => {
  const t = tr(ctx);
  const data = await ctx.guard(need(ctx.repos.exporter).build(ctx.profileId));
  const range = defaultRange(new Date(), data.profile.timezone);
  const rows = summaryRows(data);
  const summary = buildSummary(rows, { ...range, timeZone: data.profile.timezone, generatedAt: new Date(data.generatedAt) }, t);
  const card: SummaryCard = { kind: "summary", summary };
  // Names and counts only: symptom, note and reading text stays on the device.
  return {
    forModel: {
      from: range.from,
      to: range.to,
      medicines: rows.medicationPlans.filter((p) => p.status === "active").map((p) => p.nameRaw),
      followUps: rows.followUps.filter((f) => f.status !== "cancelled" && f.localDate >= range.from).length,
      symptomsRecorded: rows.symptoms.length,
      readingsRecorded: rows.observations.length,
    },
    card,
    say: t("agent.summary.say"),
  };
});

// AG-07 (#457) replaces this with the real scheduler through registerTool.
registerTool("schedule_test_reminder", async (_args, ctx) => ({
  forModel: { scheduled: false, reason: "not_available" },
  say: tr(ctx)("agent.notAvailable"),
}), { write: true });
