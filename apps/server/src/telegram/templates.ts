import { SharedSummary } from "@sva/contracts";
import { doseSchedules, sharedSummaries, sosEvents, subjects, type Db } from "@sva/db";
import { and, eq, gt, isNull } from "drizzle-orm";
import { registerVarsLoader } from "../notify/templates";
import type { Locale, Params, TemplateId } from "../notify/types";
import { STALE_MS } from "../services/summary";

// Telegram renders HTML, not MarkdownV2: only three characters need escaping, and a display
// name like "Amma <3" must never break the markup or inject a link.
export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export interface TelegramButton {
  text: string;
  url?: string;
  callbackData?: string;
}

export interface TelegramData {
  subjectName: string;
  subjectId: string;
  sosId: string | null;
  taken: number;
  total: number;
  time: string | null;
  stale: boolean;
  hasSummary: boolean;
  hasLocation: boolean;
  locationUrl: string | null;
  cancelled: boolean;
}

interface Copy {
  digest: string;
  digestStale: string;
  digestNone: string;
  missed: string;
  sos: string;
  sosCancelled: string;
  generic: string;
  open: string;
  called: string;
  mute: string;
  location: string;
}

// Malayalam and Hindi drafts need native review before release.
const en: Copy = {
  digest: "{name}: {taken} of {total} doses reported taken today.",
  digestStale: "Last update {time}. {name}'s summary was not updated since.",
  digestNone: "No update from {name} yet.",
  missed: "{name}'s {time} dose is not reported yet.",
  sos: "SOS from {name} at {time}. Try calling them now. If you think it is an emergency, call 112. Sva cannot tell whether help has been sent.",
  sosCancelled: "The SOS from {name} was cancelled.",
  generic: "Sva: you have an update.",
  open: "Open in Sva",
  called: "Called them",
  mute: "Mute 1 day",
  location: "Location",
};

const ml: Copy = {
  digest: "{name}: ഇന്ന് {total}-ൽ {taken} ഡോസുകൾ കഴിച്ചതായി റിപ്പോർട്ട് ചെയ്തു.",
  digestStale: "അവസാന അപ്ഡേറ്റ് {time}. അതിനുശേഷം {name}-ന്റെ സംഗ്രഹം അപ്ഡേറ്റ് ചെയ്തിട്ടില്ല.",
  digestNone: "{name}-ൽ നിന്ന് ഇതുവരെ വിവരം ഇല്ല.",
  missed: "{name}-ന്റെ {time} ഡോസ് ഇതുവരെ റിപ്പോർട്ട് ചെയ്തിട്ടില്ല.",
  sos: "{name} {time}-ന് SOS അമർത്തി. ഇപ്പോൾ അവരെ വിളിക്കാൻ ശ്രമിക്കൂ. അടിയന്തര സാഹചര്യമെങ്കിൽ 112-ൽ വിളിക്കൂ. സഹായം എത്തിയോ എന്ന് Sva-ക്ക് അറിയാൻ കഴിയില്ല.",
  sosCancelled: "{name}-ന്റെ SOS റദ്ദാക്കി.",
  generic: "Sva: നിങ്ങൾക്ക് ഒരു പുതിയ വിവരം ഉണ്ട്.",
  open: "Sva-യിൽ തുറക്കൂ",
  called: "അവരെ വിളിച്ചു",
  mute: "1 ദിവസം മ്യൂട്ട് ചെയ്യൂ",
  location: "സ്ഥലം",
};

const hi: Copy = {
  digest: "{name}: आज {total} में से {taken} खुराक ली गई बताई गई।",
  digestStale: "पिछला अपडेट {time}। उसके बाद {name} का सारांश अपडेट नहीं हुआ।",
  digestNone: "{name} से अभी तक कोई अपडेट नहीं है।",
  missed: "{name} की {time} की खुराक अभी तक रिपोर्ट नहीं की गई है।",
  sos: "{name} ने {time} पर SOS दबाया। अभी उन्हें कॉल करने की कोशिश करें। आपात स्थिति में 112 पर कॉल करें। Sva नहीं बता सकता कि मदद भेजी गई है या नहीं।",
  sosCancelled: "{name} का SOS रद्द कर दिया गया।",
  generic: "Sva: आपके लिए एक नई जानकारी है।",
  open: "Sva में खोलें",
  called: "उन्हें कॉल किया",
  mute: "1 दिन म्यूट करें",
  location: "स्थान",
};

export const TELEGRAM_COPY: Record<Locale, Copy> = { en, ml, hi };

export function callbackLine(locale: Locale, kind: "called" | "muted"): string {
  if (kind === "called") return locale === "ml" ? "ഇത് വിളിച്ചതായി അടയാളപ്പെടുത്തി." : locale === "hi" ? "यह कॉल किया हुआ चिह्नित किया गया।" : "You marked this as called.";
  return locale === "ml" ? "1 ദിവസത്തേക്ക് മ്യൂട്ട് ചെയ്തു." : locale === "hi" ? "1 दिन के लिए म्यूट किया गया।" : "Muted for 1 day.";
}

const SLOT = /\{([a-zA-Z][A-Za-z0-9_]*)\}/g;
const fill = (t: string, vars: Record<string, string>): string =>
  t.replace(SLOT, (_m, k: string) => escapeHtml(vars[k] ?? ""));

export interface RenderOptions {
  appOrigin: string | null;
}

// Pure: every value comes from the loaded summary, display name, times and counts. No
// diagnosis, no "missed", no promise that help is coming.
export function renderTelegram(
  template: TemplateId,
  locale: Locale,
  d: TelegramData,
  opts: RenderOptions,
): { text: string; buttons: TelegramButton[] } | null {
  const c = TELEGRAM_COPY[locale];
  const vars = { name: d.subjectName, taken: String(d.taken), total: String(d.total), time: d.time ?? "" };
  let text: string;
  switch (template) {
    case "daily_digest":
      text = d.hasSummary ? (d.stale ? fill(c.digestStale, vars) : fill(c.digest, vars)) : fill(c.digestNone, vars);
      break;
    case "missed_dose":
      text = fill(c.missed, vars);
      break;
    case "sos_alert":
      text = fill(c.sos, vars);
      break;
    case "generic_update":
      text = d.cancelled ? fill(c.sosCancelled, vars) : c.generic;
      break;
    default:
      return null;
  }

  const buttons: TelegramButton[] = [];
  // Telegram rejects http and localhost URLs ("Wrong HTTP URL") and then drops the whole
  // message, so the app button is only shown for a public https origin.
  if (opts.appOrigin?.startsWith("https://") && new URL(opts.appOrigin).hostname !== "localhost") {
    buttons.push({ text: c.open, url: `${opts.appOrigin}/person?id=${d.subjectId}` });
  }
  if (template === "sos_alert") {
    if (d.sosId) buttons.push({ text: c.called, callbackData: `v1:called:${d.sosId}` });
    if (d.locationUrl) buttons.push({ text: c.location, url: d.locationUrl });
  }
  if ((template === "daily_digest" || template === "missed_dose") && d.subjectId) {
    buttons.push({ text: c.mute, callbackData: `v1:mute:${d.subjectId}` });
  }
  return { text, buttons };
}

const TZ = "Asia/Kolkata";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function formatTime(d: Date): string {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return `${get("hour")}:${get("minute")}`;
}

export interface TelegramSource {
  template: TemplateId;
  params: Params;
  subjectId: string | null;
}

const asId = (v: unknown): string | null => (typeof v === "string" && UUID.test(v) ? v : null);

// Display data is read at send time, never from the outbox params: the row keeps ids only.
export async function loadTelegramData(db: Db, src: TelegramSource, now: Date): Promise<TelegramData | null> {
  const subjectId = asId(src.subjectId) ?? asId(src.params.subjectId);
  if (!subjectId) return null;
  const [s] = await db
    .select({ displayName: subjects.displayName })
    .from(subjects)
    .where(and(eq(subjects.id, subjectId), isNull(subjects.erasedAt)))
    .limit(1);
  if (!s) return null;
  const base: TelegramData = {
    subjectName: s.displayName,
    subjectId,
    sosId: null,
    taken: 0,
    total: 0,
    time: null,
    stale: false,
    hasSummary: false,
    hasLocation: false,
    locationUrl: null,
    cancelled: false,
  };

  if (src.template === "daily_digest") {
    const [row] = await db
      .select({ payload: sharedSummaries.payload, publishedAt: sharedSummaries.publishedAt })
      .from(sharedSummaries)
      .where(
        and(
          eq(sharedSummaries.subjectId, subjectId),
          eq(sharedSummaries.kind, "daily"),
          isNull(sharedSummaries.revokedAt),
          gt(sharedSummaries.expiresAt, now),
        ),
      )
      .limit(1);
    if (!row) return base;
    const p = SharedSummary.safeParse(row.payload);
    if (!p.success) return base;
    return {
      ...base,
      hasSummary: true,
      taken: p.data.doses.filter((d) => d.status === "taken").length,
      total: p.data.doses.length,
      stale: now.getTime() - row.publishedAt.getTime() > STALE_MS,
      time: formatTime(row.publishedAt),
    };
  }

  if (src.template === "missed_dose") {
    const slotKey = String(src.params.slotId ?? "");
    const [schedule] = await db
      .select({ remindAtLocal: doseSchedules.remindAtLocal })
      .from(doseSchedules)
      .where(and(eq(doseSchedules.subjectId, subjectId), eq(doseSchedules.slotKey, slotKey)))
      .orderBy(doseSchedules.planKey)
      .limit(1);
    return { ...base, time: schedule ? schedule.remindAtLocal.slice(0, 5) : null };
  }

  if (src.template === "sos_alert") {
    const sosId = asId(src.params.sosId);
    if (!sosId) return null;
    const [ev] = await db.select().from(sosEvents).where(eq(sosEvents.id, sosId)).limit(1);
    if (!ev || ev.subjectId !== subjectId) return null;
    const hasLocation = ev.approxLat !== null && ev.approxLng !== null;
    return {
      ...base,
      sosId,
      time: formatTime(ev.createdAt),
      hasLocation,
      // A maps link the recipient chooses to open; the message itself carries no coordinates.
      locationUrl: hasLocation ? `https://www.google.com/maps?q=${ev.approxLat},${ev.approxLng}` : null,
    };
  }

  if (src.template === "generic_update" && src.params.kind === "sos_cancelled") {
    return { ...base, cancelled: true };
  }
  return base;
}

// The worker renders before it calls the channel. These loaders keep that render valid for
// the Telegram templates; the channel then builds the buttoned message from the same data.
export function registerTelegramVars(): () => void {
  const offs = [
    registerVarsLoader("daily_digest", async (db, msg) => {
      const d = await loadTelegramData(db, { template: "daily_digest", params: msg.params, subjectId: msg.subjectId }, new Date());
      return { name: d?.subjectName ?? "", taken: d?.taken ?? 0, total: d?.total ?? 0 };
    }),
    registerVarsLoader("sos_alert", async (db, msg) => {
      const d = await loadTelegramData(db, { template: "sos_alert", params: msg.params, subjectId: msg.subjectId }, new Date());
      return { name: d?.subjectName ?? "", time: d?.time ?? "" };
    }),
  ];
  return () => offs.forEach((f) => f());
}
