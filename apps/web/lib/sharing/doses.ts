import { ListLinksResponse, PostDoseEventsRequest, PutDoseScheduleRequest } from "@sva/contracts";
import { ownsActiveLink } from "./owner";
import { z } from "zod";
import { accountFetch } from "@/lib/account/client";
import type { MedicationPlan } from "@/lib/db/plans";
import { addDays, localDateIn } from "@/lib/plan/dates";
import { DEFAULT_REMINDER, slotsFor } from "@/lib/plan/occurrences";
import { StaleSessionError } from "@/lib/session/session";
import type { PublishResult, SyncContext } from "./publish";

export type DoseSchedule = z.infer<typeof PutDoseScheduleRequest>;
export type MuteState = { ok: true; muted: Record<string, boolean> } | { ok: false; result: PublishResult };

// Only taken and skipped reports are sent; a not-reported slot is the caregiver's nudge, not a report.
const OCCURRENCE = /^(.+?):(\d{4}-\d{2}-\d{2}):(.+)$/;
const MAX_LABEL = 120;
const MAX_EVENTS = 200;

const skipped = (reason: string): PublishResult => ({ status: "skipped", reason });
const failed = (code: string, retryable: boolean): PublishResult => ({ status: "failed", reason: code, retryable });
const capCodePoints = (s: string, max: number) => Array.from(s).slice(0, max).join("");

// Per-profile memory only: nothing about sent events is kept in IndexedDB, so a reload sends the
// schedule once more and posts the recent reports again, which the server accepts. Cleared on
// sign-out; `authEpoch` drops any in-flight sync results that settle after sign-out.
type ProfileDoseState = { muted: Record<string, boolean> | null; hash: string | null; sent: Set<string> };
const states = new Map<string, ProfileDoseState>();
let authEpoch = 0;

export function clearDoseSyncState(): void {
  authEpoch += 1;
  states.clear();
}

function stateFor(profileId: string): ProfileDoseState {
  let s = states.get(profileId);
  if (!s) {
    s = { muted: null, hash: null, sent: new Set() };
    states.set(profileId, s);
  }
  return s;
}

async function digestOf(value: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildDoseSchedule(input: { plans: MedicationPlan[]; reminderPrefs: Record<string, string>; muted: Record<string, boolean>; timezone: string }): DoseSchedule {
  const seen = new Set<string>();
  const items: DoseSchedule["items"] = [];
  for (const p of input.plans) {
    for (const { slot, medicalTime } of slotsFor(p)) {
      const pair = `${p.candidateId}\u0000${slot}`;
      if (seen.has(pair)) continue;
      seen.add(pair);
      items.push({
        planKey: p.candidateId,
        medicineLabel: capCodePoints(p.nameRaw, MAX_LABEL),
        slotKey: slot,
        remindAtLocal: medicalTime ?? input.reminderPrefs[`${p.id}:${slot}`] ?? (p.mealTiming ? DEFAULT_REMINDER[p.mealTiming.meal] : "09:30"),
        delayMinutes: 60,
        daysOfWeek: null,
        muted: input.muted[p.candidateId] === true,
      });
    }
  }
  return PutDoseScheduleRequest.parse({ timezone: input.timezone, items });
}

// Reports for today and yesterday only, for plans and slots that are in the schedule the caregiver sees.
export function buildDoseEvents(input: { reports: { id: string; status: "taken" | "skipped" }[]; plans: MedicationPlan[]; schedule: DoseSchedule; now: Date; timezone: string; sent: Set<string> }) {
  const today = localDateIn(input.now, input.timezone);
  const yesterday = addDays(today, -1);
  const planById = new Map(input.plans.map((p) => [p.id, p]));
  const pairs = new Set(input.schedule.items.map((i) => `${i.planKey}\u0000${i.slotKey}`));
  const reportedAt = input.now.toISOString();
  const events: z.infer<typeof PostDoseEventsRequest>["events"] = [];
  for (const r of input.reports) {
    const m = OCCURRENCE.exec(r.id);
    if (!m) continue;
    const [, planId, date, slot] = m;
    if (date !== today && date !== yesterday) continue;
    const plan = planById.get(planId);
    if (!plan || !pairs.has(`${plan.candidateId}\u0000${slot}`)) continue;
    if (input.sent.has(`${r.id}|${r.status}`)) continue;
    events.push({ occurrenceId: r.id, planKey: plan.candidateId, slotKey: slot, localDate: date, status: r.status, reportedAt });
  }
  return events;
}

async function checkLink(ctx: SyncContext): Promise<PublishResult | null> {
  const id = ctx.profile.id;
  const links = await ctx.manager.guard(ctx.session, accountFetch(`/api/v1/subjects/${encodeURIComponent(id)}/links`, ListLinksResponse, { signal: ctx.signal }));
  if (!links.ok) {
    if (links.code === "UNAUTHENTICATED") states.clear();
    if (links.code === "NOT_FOUND") return skipped("no_active_link");
    return failed(links.code, links.retryable);
  }
  return ownsActiveLink(links.data.links, ctx.userId) ? null : skipped("no_active_link");
}

// Mutes come from the server once per profile; a sync that cannot read them must not PUT, or it
// would overwrite the caregiver-facing settings with defaults.
export async function loadDoseMutes(ctx: SyncContext): Promise<MuteState> {
  if (!ctx.signedIn) {
    clearDoseSyncState();
    return { ok: false, result: skipped("signed_out") };
  }
  const epoch = authEpoch;
  const cached = states.get(ctx.profile.id);
  if (cached?.muted) return { ok: true, muted: cached.muted };
  const res = await ctx.manager.guard(ctx.session, accountFetch(`/api/v1/subjects/${encodeURIComponent(ctx.profile.id)}/dose-schedule`, PutDoseScheduleRequest, { signal: ctx.signal }));
  if (epoch !== authEpoch) return { ok: false, result: skipped("signed_out") };
  if (!res.ok) {
    if (res.code === "UNAUTHENTICATED") {
      states.clear();
      return { ok: false, result: failed(res.code, res.retryable) };
    }
    if (res.code === "NOT_FOUND") {
      stateFor(ctx.profile.id).muted = {};
      return { ok: true, muted: {} };
    }
    return { ok: false, result: failed(res.code, res.retryable) };
  }
  const muted: Record<string, boolean> = {};
  for (const item of res.data.items) if (item.muted) muted[item.planKey] = true;
  stateFor(ctx.profile.id).muted = muted;
  return { ok: true, muted };
}

async function scheduleFor(ctx: SyncContext, muted: Record<string, boolean>) {
  const id = ctx.profile.id;
  const [plans, reminderPrefs] = await ctx.manager.guard(ctx.session, Promise.all([ctx.repos.plans.listActive(id), ctx.repos.doses.reminderPrefs(id)]));
  const schedule = buildDoseSchedule({ plans, reminderPrefs, muted, timezone: ctx.profile.timezone });
  return { plans, schedule, hash: await digestOf(schedule) };
}

async function putSchedule(ctx: SyncContext, schedule: DoseSchedule): Promise<PublishResult | null> {
  const put = await ctx.manager.guard(ctx.session, accountFetch(`/api/v1/subjects/${encodeURIComponent(ctx.profile.id)}/dose-schedule`, z.undefined(), { method: "PUT", body: schedule, signal: ctx.signal }));
  if (!put.ok) {
    if (put.code === "UNAUTHENTICATED") states.clear();
    return failed(put.code, put.retryable);
  }
  return null;
}

// Sends the schedule when it changed and the unsent taken/skipped reports. Results for a profile
// that is no longer active are dropped, the same way publishSummary drops them.
export async function syncDoses(ctx: SyncContext, opts: { now?: Date } = {}): Promise<PublishResult> {
  if (!ctx.signedIn) {
    clearDoseSyncState();
    return skipped("signed_out");
  }
  if (ctx.manager.current().profileId !== ctx.profile.id) return skipped("profile_changed");
  try {
    return await syncOnce(ctx, opts.now ?? new Date(), authEpoch);
  } catch (e) {
    if (e instanceof StaleSessionError) return skipped("profile_changed");
    throw e;
  }
}

async function syncOnce(ctx: SyncContext, now: Date, epoch: number): Promise<PublishResult> {
  const link = await checkLink(ctx);
  if (epoch !== authEpoch) return skipped("signed_out");
  if (link) return link;
  const mutes = await loadDoseMutes(ctx);
  if (epoch !== authEpoch) return skipped("signed_out");
  if (!mutes.ok) return mutes.result;
  const { schedule, hash, plans } = await scheduleFor(ctx, mutes.muted);
  if (epoch !== authEpoch) return skipped("signed_out");
  const state = stateFor(ctx.profile.id);
  let sent = false;
  // Skip PUT if a concurrent setDoseMute updated mutes while the schedule was being built.
  if (hash !== state.hash && state.muted === mutes.muted) {
    const failure = await putSchedule(ctx, schedule);
    if (epoch !== authEpoch) return skipped("signed_out");
    if (failure) return failure;
    state.hash = hash;
    sent = true;
  }
  const reports = await ctx.manager.guard(ctx.session, ctx.repos.doses.reports(ctx.profile.id));
  if (epoch !== authEpoch) return skipped("signed_out");
  const events = buildDoseEvents({ reports, plans, schedule, now, timezone: ctx.profile.timezone, sent: state.sent }).slice(0, MAX_EVENTS);
  if (events.length > 0) {
    const body = PostDoseEventsRequest.parse({ events });
    const post = await ctx.manager.guard(ctx.session, accountFetch(`/api/v1/subjects/${encodeURIComponent(ctx.profile.id)}/dose-events`, z.undefined(), { method: "POST", body, signal: ctx.signal }));
    if (epoch !== authEpoch) return skipped("signed_out");
    if (!post.ok) {
      if (post.code === "UNAUTHENTICATED") states.clear();
      return failed(post.code, post.retryable);
    }
    for (const e of events) state.sent.add(`${e.occurrenceId}|${e.status}`);
    sent = true;
  }
  return { status: sent ? "published" : "unchanged" };
}

export async function syncDosesTask(ctx: SyncContext): Promise<void> {
  await syncDoses(ctx);
}

// Saves one medicine's mute switch. The schedule is pushed at once so the change does not wait for
// the next foreground sync; the local copy only changes after the server accepted it.
export async function setDoseMute(ctx: SyncContext, planKey: string, muted: boolean): Promise<PublishResult> {
  if (!ctx.signedIn) {
    clearDoseSyncState();
    return skipped("signed_out");
  }
  if (ctx.manager.current().profileId !== ctx.profile.id) return skipped("profile_changed");
  const epoch = authEpoch;
  try {
    const link = await checkLink(ctx);
    if (epoch !== authEpoch) return skipped("signed_out");
    if (link) return link;
    const mutes = await loadDoseMutes(ctx);
    if (epoch !== authEpoch) return skipped("signed_out");
    if (!mutes.ok) return mutes.result;
    const next = { ...mutes.muted, [planKey]: muted };
    const { schedule, hash } = await scheduleFor(ctx, next);
    if (epoch !== authEpoch) return skipped("signed_out");
    const failure = await putSchedule(ctx, schedule);
    if (epoch !== authEpoch) return skipped("signed_out");
    if (failure) return failure;
    const state = stateFor(ctx.profile.id);
    state.muted = next;
    state.hash = hash;
    return { status: "published" };
  } catch (e) {
    if (e instanceof StaleSessionError) return skipped("profile_changed");
    throw e;
  }
}
