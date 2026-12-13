import { CandidateRecord, ConsultationReview, type Evidence, type TranscriptRevision } from "@sva/contracts";
import { ConsultationDraft, RETENTION_POLICY_VERSION, RetentionConsent, StoredRevision } from "@/lib/consultation/model";
import { addDays, localDateIn } from "@/lib/plan/dates";
import { buildFollowUp, FU_FIELDS, type FuField, resolveRelative } from "@/lib/plan/followup";
import { buildMeasurement, MS_FIELDS, type MsField } from "@/lib/plan/measurement";
import { buildProposal, candidateRecord, EMPTY_FORM, evidenceFromSelection, MED_FIELDS, type MedField, type MedForm } from "@/lib/plan/medication";
import { draftObservation, instantIn } from "@/lib/plan/observation";
import { DEFAULT_REMINDER, localTimeIn, occurrenceId, slotsFor } from "@/lib/plan/occurrences";
import { draftSymptom } from "@/lib/plan/symptom";
import type { EmergencyCardRecord } from "@/lib/plan/visitPreparation";
import type { z } from "zod";
import { StoredDocument } from "./documents";
import { StoredReport } from "./doses";
import { getDeviceId, newId, request, stamp, type StoreName, transact } from "./idb";
import { InboxItem } from "./inbox";
import { Observation } from "./observations";
import { FollowUp, MeasurementTask, MedicationPlan, planIdFor } from "./plans";
import { DEMO_PROFILES, Profile } from "./profiles";
import { RefillRecord } from "./refills";
import { SharingRecord } from "./sharing";
import { StoredSymptom } from "./symptoms";

const SEED_KEY = "demoSamplesSeeded";
const SEED_VERSION = "v1";
const [MEERA_ID] = DEMO_PROFILES.map((p) => p.id);
const SEED_STORES: StoreName[] = [
  "profiles",
  "meta",
  "consultations",
  "transcriptRevisions",
  "consents",
  "candidates",
  "medicationPlans",
  "followUps",
  "measurementTasks",
  "doseReports",
  "observations",
  "symptoms",
  "refills",
  "documents",
  "documentBlobs",
  "inbox",
  "sharing",
];

type EmergencyCard = z.infer<typeof EmergencyCardRecord>;
type MedSpec = {
  candidateId: string;
  form: MedForm;
  quotes: Partial<Record<MedField, string>>;
  refillCount?: number;
};

function quoteIn(segmentId: string, text: string, revision: number, phrase: string, fromIndex = 0): Evidence {
  const start = text.indexOf(phrase, fromIndex);
  if (start < 0) throw new Error(`Demo seed phrase missing: ${phrase}`);
  const ev = evidenceFromSelection(text, start, start + phrase.length, segmentId, revision);
  if (!ev) throw new Error(`Invalid demo seed span: ${phrase}`);
  return ev;
}

function quotesOf(p: Record<string, unknown>, fields: readonly string[]) {
  return fields.flatMap((k) => {
    const e = (p[k] as { evidence: Evidence | null }).evidence;
    return e ? [{ field: k, quote: e.quote, segmentId: e.segmentId, startChar: e.startChar, endChar: e.endChar }] : [];
  });
}

function safeObsTime(date: string, preferred: string, timeZone: string, now: Date): { measuredAt: string; time: string } {
  const at = instantIn(date, preferred, timeZone);
  if (at && at.getTime() <= now.getTime()) return { measuredAt: at.toISOString(), time: preferred };
  const fallback = localTimeIn(now, timeZone);
  const clamped = instantIn(date, fallback, timeZone) ?? now;
  return { measuredAt: clamped.toISOString(), time: fallback };
}

async function seedMedication(
  t: IDBTransaction,
  transcript: TranscriptRevision,
  consultAt: Date,
  now: Date,
  deviceId: string,
  spec: MedSpec,
): Promise<MedicationPlan> {
  const seg = transcript.segments[0];
  const evidence = Object.fromEntries(
    Object.entries(spec.quotes).map(([k, phrase]) => [k, quoteIn(seg.id, seg.text, transcript.revision, phrase!)]),
  ) as Partial<Record<MedField, Evidence>>;
  const built = buildProposal(spec.candidateId, spec.form, evidence);
  if (!built.success) throw built.error;
  const verification = { method: "prescription_checked" as const, verifiedAt: consultAt.toISOString(), attestedFields: [...MED_FIELDS] };
  const candidate = CandidateRecord.parse({
    ...candidateRecord(transcript, built.data, 1, verification),
    state: "applied",
  });
  ConsultationReview.parse({
    consultationId: transcript.consultationId,
    profileId: transcript.profileId,
    transcript,
    candidates: [candidate],
  });
  const p = built.data;
  const plan = MedicationPlan.parse({
    ...stamp(null, { now: consultAt, deviceId }),
    id: planIdFor(p.id, 1),
    profileId: transcript.profileId,
    candidateId: p.id,
    candidateVersion: 1,
    consultationId: transcript.consultationId,
    transcriptRevision: transcript.revision,
    nameRaw: p.name.value,
    strength: p.strength.value,
    dose: p.dose.value,
    frequency: p.frequency.value,
    weekday: p.weekday.value,
    mealTiming: p.mealTiming.value,
    explicitTimes: p.explicitTimes.value,
    startDate: p.startDate.value,
    endDate: null,
    status: "active",
    verification,
    provenance: { transcriptRetained: true, quotes: quotesOf(p, MED_FIELDS) },
    createdAt: consultAt.toISOString(),
  });
  await request(t.objectStore("candidates").put(candidate));
  await request(t.objectStore("medicationPlans").add(plan));
  if (spec.refillCount !== undefined) {
    const refill = RefillRecord.parse({
      ...stamp(null, { now, deviceId }),
      id: p.id,
      profileId: transcript.profileId,
      candidateId: p.id,
      count: spec.refillCount,
      unit: plan.dose.unit,
      countedAt: now.toISOString(),
    });
    await request(t.objectStore("refills").put(refill));
  }
  return plan;
}

async function seedFollowUp(
  t: IDBTransaction,
  transcript: TranscriptRevision,
  consultAt: Date,
  consultDate: string,
  deviceId: string,
  spec: { candidateId: string; daysFromConsult: number; datePhrase: string; facility: string },
): Promise<void> {
  const seg = transcript.segments[0];
  const evidence: Partial<Record<FuField, Evidence>> = {
    date: quoteIn(seg.id, seg.text, transcript.revision, spec.datePhrase),
    facility: quoteIn(seg.id, seg.text, transcript.revision, spec.facility),
  };
  const built = buildFollowUp(
    spec.candidateId,
    {
      mode: "relative",
      amount: String(spec.daysFromConsult),
      unit: "days",
      consultationDate: consultDate,
      exactDate: "",
      time: "",
      facility: spec.facility,
    },
    evidence,
  );
  if (!built.success) throw built.error;
  const verification = { method: "prescription_checked" as const, verifiedAt: consultAt.toISOString(), attestedFields: [...FU_FIELDS] };
  const candidate = CandidateRecord.parse({ ...candidateRecord(transcript, built.data, 1, verification), state: "applied" });
  ConsultationReview.parse({
    consultationId: transcript.consultationId,
    profileId: transcript.profileId,
    transcript,
    candidates: [candidate],
  });
  const p = built.data;
  const resolved = resolveRelative(consultDate, { amount: spec.daysFromConsult, unit: "days" });
  const followUp = FollowUp.parse({
    ...stamp(null, { now: consultAt, deviceId }),
    id: planIdFor(p.id, 1),
    profileId: transcript.profileId,
    candidateId: p.id,
    candidateVersion: 1,
    consultationId: transcript.consultationId,
    transcriptRevision: transcript.revision,
    localDate: resolved,
    localTime: p.time.value,
    facility: p.facility.value,
    status: "reminder",
    resolvedFrom: { consultationDate: consultDate, amount: spec.daysFromConsult, unit: "days" },
    verification,
    provenance: { transcriptRetained: true, quotes: quotesOf(p, FU_FIELDS) },
    createdAt: consultAt.toISOString(),
  });
  await request(t.objectStore("candidates").put(candidate));
  await request(t.objectStore("followUps").add(followUp));
}

async function seedMeasurementTask(
  t: IDBTransaction,
  transcript: TranscriptRevision,
  consultAt: Date,
  deviceId: string,
  spec: { candidateId: string; metric: string; timing: string; timingPhrase: string },
): Promise<MeasurementTask> {
  const seg = transcript.segments[0];
  const evidence: Partial<Record<MsField, Evidence>> = {
    metric: quoteIn(seg.id, seg.text, transcript.revision, spec.metric),
    frequency: quoteIn(seg.id, seg.text, transcript.revision, "daily"),
    timing: quoteIn(seg.id, seg.text, transcript.revision, spec.timingPhrase),
  };
  const built = buildMeasurement(spec.candidateId, { metric: spec.metric, frequency: "daily", timing: spec.timing }, evidence);
  if (!built.success) throw built.error;
  const verification = { method: "prescription_checked" as const, verifiedAt: consultAt.toISOString(), attestedFields: [...MS_FIELDS] };
  const candidate = CandidateRecord.parse({ ...candidateRecord(transcript, built.data, 1, verification), state: "applied" });
  ConsultationReview.parse({
    consultationId: transcript.consultationId,
    profileId: transcript.profileId,
    transcript,
    candidates: [candidate],
  });
  const p = built.data;
  const task = MeasurementTask.parse({
    ...stamp(null, { now: consultAt, deviceId }),
    id: planIdFor(p.id, 1),
    profileId: transcript.profileId,
    candidateId: p.id,
    candidateVersion: 1,
    consultationId: transcript.consultationId,
    transcriptRevision: transcript.revision,
    metric: p.metric.value,
    frequency: p.frequency.value,
    timing: p.timing.value,
    status: "active",
    verification,
    provenance: { transcriptRetained: true, quotes: quotesOf(p, MS_FIELDS) },
    createdAt: consultAt.toISOString(),
  });
  await request(t.objectStore("candidates").put(candidate));
  await request(t.objectStore("measurementTasks").add(task));
  return task;
}

async function seedObservation(
  t: IDBTransaction,
  profileId: string,
  timeZone: string,
  now: Date,
  deviceId: string,
  input: { metric: string; taskId: string | null; valueRaw: string; unit: string; date: string; preferredTime: string },
): Promise<void> {
  const { measuredAt, time } = safeObsTime(input.date, input.preferredTime, timeZone, now);
  const res = draftObservation(
    {
      metric: input.metric,
      taskId: input.taskId,
      valueRaw: input.valueRaw,
      unit: input.unit,
      unitOther: "",
      date: input.date,
      time,
      context: "",
      timeZone,
    },
    now,
  );
  if (!res.ok) throw new Error(`Demo observation invalid: ${res.issues.join(", ")}`);
  const atDate = new Date(measuredAt);
  const row = Observation.parse({
    ...stamp(null, { now: atDate, deviceId }),
    id: newId(atDate.getTime()),
    profileId,
    metric: res.draft.metric,
    taskId: res.draft.taskId,
    valueRaw: res.draft.valueRaw,
    value: res.draft.value,
    values: res.draft.values,
    unit: res.draft.unit,
    measuredAt: res.draft.measuredAt,
    measuredLocalDate: res.draft.measuredLocalDate,
    context: res.draft.context,
    source: "self_reported",
    recordedAt: measuredAt,
  });
  await request(t.objectStore("observations").add(row));
}

async function addDoseReport(
  t: IDBTransaction,
  profileId: string,
  plan: MedicationPlan,
  date: string,
  slot: string,
  loggedAt: Date,
  deviceId: string,
): Promise<void> {
  const row = StoredReport.parse({
    ...stamp(null, { now: loggedAt, deviceId }),
    id: occurrenceId(plan.id, date, slot),
    profileId,
    planId: plan.id,
    date,
    slot,
    status: "taken",
    loggedAt: loggedAt.toISOString(),
    selfReported: true,
    source: "manual",
  });
  await request(t.objectStore("doseReports").add(row));
}

async function seedConsultation(
  t: IDBTransaction,
  profile: Profile,
  consultAt: Date,
  deviceId: string,
  ids: { consultationId: string; consentId: string; segmentId: string; fixtureId: string },
  text: string,
): Promise<TranscriptRevision> {
  const ts = consultAt.toISOString();
  const s = stamp(null, { now: consultAt, deviceId });
  const consent = RetentionConsent.parse({
    ...s,
    id: ids.consentId,
    profileId: profile.id,
    consultationId: ids.consultationId,
    scope: "retain",
    grantedAt: ts,
    revokedAt: null,
    policyVersion: RETENTION_POLICY_VERSION,
  });
  const draft = ConsultationDraft.parse({
    ...s,
    id: ids.consultationId,
    profileId: profile.id,
    source: "fixture",
    fixtureId: ids.fixtureId,
    locale: profile.locale,
    retained: true,
    consentId: ids.consentId,
    status: "draft",
    createdAt: ts,
    updatedAt: ts,
    latestRevision: 1,
  });
  const segments: TranscriptRevision["segments"] = [
    { id: ids.segmentId, text, startMs: null, endMs: null, speaker: "doctor", attributionSource: "user_labeled" },
  ];
  const rev = StoredRevision.parse({
    consultationId: ids.consultationId,
    profileId: profile.id,
    revision: 1,
    source: "fixture",
    locale: profile.locale,
    segments,
    savedAt: ts,
  });
  await request(t.objectStore("consents").add(consent));
  await request(t.objectStore("consultations").add(draft));
  await request(t.objectStore("transcriptRevisions").add(rev));
  return { consultationId: rev.consultationId, profileId: rev.profileId, revision: rev.revision, source: rev.source, locale: rev.locale, segments: rev.segments };
}

async function seedPendingMedication(
  t: IDBTransaction,
  transcript: TranscriptRevision,
  spec: Omit<MedSpec, "refillCount">,
): Promise<void> {
  const seg = transcript.segments[0];
  const evidence = Object.fromEntries(
    Object.entries(spec.quotes).map(([k, phrase]) => [k, quoteIn(seg.id, seg.text, transcript.revision, phrase!)]),
  ) as Partial<Record<MedField, Evidence>>;
  const built = buildProposal(spec.candidateId, spec.form, evidence);
  if (!built.success) throw built.error;
  const candidate = CandidateRecord.parse(candidateRecord(transcript, built.data, 1, null));
  await request(t.objectStore("candidates").put(candidate));
}

async function seedDocument(
  t: IDBTransaction,
  profileId: string,
  now: Date,
  deviceId: string,
  spec: {
    id: string;
    type: StoredDocument["type"];
    docDate: string;
    facility: string;
    notes: string;
    lines: string[];
  },
): Promise<void> {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const blob = new Blob([jpeg], { type: "image/jpeg" });
  const s = stamp(null, { now, deviceId });
  const ocrLines = spec.lines.map((text, idx) => ({
    id: `${spec.id.slice(0, 14)}4${spec.id.slice(15, 34)}${String(idx + 1).padStart(2, "0")}`,
    text,
    box: { x: 0.05, y: 0.1 + idx * 0.15, w: 0.9, h: 0.1 },
  }));
  const doc = StoredDocument.parse({
    ...s,
    id: spec.id,
    profileId,
    type: spec.type,
    docDate: spec.docDate,
    facility: spec.facility,
    notes: spec.notes,
    mime: "image/jpeg",
    byteSize: jpeg.byteLength,
    width: 1,
    height: 1,
    ocr: {
      engine: "tesseract.js",
      engineVersion: "5.0.0",
      processingPlace: "device",
      languages: ["eng"],
      createdAt: now.toISOString(),
      lines: ocrLines,
    },
  });
  await request(t.objectStore("documentBlobs").put({ ...s, id: spec.id, profileId, mime: "image/jpeg", byteSize: jpeg.byteLength, blob }));
  await request(t.objectStore("documents").put(doc));
}

async function seedMeera(t: IDBTransaction, profile: Profile, now: Date, deviceId: string): Promise<void> {
  const prefix = profile.id === MEERA_ID ? "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9" : "6f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9";
  const tz = profile.timezone;
  const today = localDateIn(now, tz);
  const consultAt = new Date(now.getTime() - 7 * 86_400_000);
  const consultDate = localDateIn(consultAt, tz);
  const transcriptText =
    "Continue Amlodipine 5 mg, 1 tablet daily after breakfast. " +
    "Take Atorvastatin 10 mg, 1 tablet daily after dinner. " +
    "Consider Metformin 500 mg, 1 tablet daily after lunch. " +
    "Check Blood pressure daily in the morning. " +
    "Follow up at Cardiology clinic in 17 days.";
  const transcript = await seedConsultation(
    t,
    profile,
    consultAt,
    deviceId,
    {
      consultationId: `${prefix}101`,
      consentId: `${prefix}102`,
      segmentId: `${prefix}103`,
      fixtureId: "sample-meera",
    },
    transcriptText,
  );

  const amlodipine = await seedMedication(t, transcript, consultAt, now, deviceId, {
    candidateId: `${prefix}111`,
    form: { ...EMPTY_FORM, name: "Amlodipine", strengthValue: "5", strengthUnit: "mg", doseValue: "1", doseUnit: "tablet", frequency: "daily", mealRelation: "after", meal: "breakfast" },
    quotes: { name: "Amlodipine", strength: "5 mg", dose: "1 tablet", frequency: "daily", mealTiming: "after breakfast" },
    refillCount: 14,
  });
  const atorvastatin = await seedMedication(t, transcript, consultAt, now, deviceId, {
    candidateId: `${prefix}112`,
    form: { ...EMPTY_FORM, name: "Atorvastatin", strengthValue: "10", strengthUnit: "mg", doseValue: "1", doseUnit: "tablet", frequency: "daily", mealRelation: "after", meal: "dinner" },
    quotes: { name: "Atorvastatin", strength: "10 mg", dose: "1 tablet", frequency: "daily", mealTiming: "after dinner" },
    refillCount: 4,
  });
  await seedPendingMedication(t, transcript, {
    candidateId: `${prefix}115`,
    form: { ...EMPTY_FORM, name: "Metformin", strengthValue: "500", strengthUnit: "mg", doseValue: "1", doseUnit: "tablet", frequency: "daily", mealRelation: "after", meal: "lunch" },
    quotes: { name: "Metformin", strength: "500 mg", dose: "1 tablet", frequency: "daily", mealTiming: "after lunch" },
  });

  for (const offset of [-3, -2, -1]) {
    const d = addDays(today, offset);
    await addDoseReport(t, profile.id, amlodipine, d, slotsFor(amlodipine)[0].slot, instantIn(d, "09:45", tz) ?? consultAt, deviceId);
    await addDoseReport(t, profile.id, atorvastatin, d, slotsFor(atorvastatin)[0].slot, instantIn(d, "20:45", tz) ?? consultAt, deviceId);
  }
  // Only a slot whose reminder time has passed can be reported taken today.
  const breakfastAt = instantIn(today, DEFAULT_REMINDER.breakfast, tz);
  if (breakfastAt && breakfastAt <= now)
    await addDoseReport(t, profile.id, amlodipine, today, slotsFor(amlodipine)[0].slot, new Date(now.getTime() - 1000), deviceId);

  await seedFollowUp(t, transcript, consultAt, consultDate, deviceId, {
    candidateId: `${prefix}113`,
    daysFromConsult: 17,
    datePhrase: "in 17 days",
    facility: "Cardiology clinic",
  });

  const bpTask = await seedMeasurementTask(t, transcript, consultAt, deviceId, {
    candidateId: `${prefix}114`,
    metric: "Blood pressure",
    timing: "Morning",
    timingPhrase: "in the morning",
  });

  const bpSeries = [
    { offset: -5, valueRaw: "130/84" },
    { offset: -4, valueRaw: "128/82" },
    { offset: -3, valueRaw: "126/82" },
    { offset: -2, valueRaw: "126/80" },
    { offset: -1, valueRaw: "124/80" },
    { offset: 0, valueRaw: "122/78" },
  ];
  for (const item of bpSeries) {
    await seedObservation(t, profile.id, tz, now, deviceId, {
      metric: "Blood pressure",
      taskId: bpTask.id,
      valueRaw: item.valueRaw,
      unit: "mmHg",
      date: addDays(today, item.offset),
      preferredTime: "08:00",
    });
  }

  const sugarSeries = [
    { offset: -5, valueRaw: "114" },
    { offset: -4, valueRaw: "110" },
    { offset: -3, valueRaw: "108" },
    { offset: -2, valueRaw: "106" },
    { offset: -1, valueRaw: "104" },
  ];
  for (const item of sugarSeries) {
    await seedObservation(t, profile.id, tz, now, deviceId, {
      metric: "Fasting blood sugar",
      taskId: null,
      valueRaw: item.valueRaw,
      unit: "mg/dL",
      date: addDays(today, item.offset),
      preferredTime: "07:30",
    });
  }

  const symDraft = draftSymptom({ text: "Mild ankle tiredness in the evening", onset: { kind: "yesterday" }, now, timeZone: tz });
  if (symDraft.kind !== "draft") throw new Error("Demo symptom invalid");
  const symAt = instantIn(addDays(today, -1), "20:00", tz) ?? new Date(now.getTime() - 86_400_000);
  const symptom = StoredSymptom.parse({
    ...stamp(null, { now: symAt, deviceId }),
    id: newId(symAt.getTime()),
    profileId: profile.id,
    description: symDraft.draft.description,
    onset: symDraft.draft.onset,
    recordedAt: symAt.toISOString(),
    source: "self_reported",
  });
  await request(t.objectStore("symptoms").add(symptom));

  const emergencyCard: EmergencyCard = {
    showName: true,
    bloodGroup: "B+",
    birthYear: 1958,
    allergies: "Sulfa drugs",
    conditions: "Hypertension",
    preferredHospital: "Lakeshore Clinic",
    notes: "Carries printed medicine list",
    // Real demo number, approved by the lead for the live SOS demo (2026-12-13).
    contacts: [{ name: "Arjun", relation: "Son", phone: "85900 64993", sosMessage: true }],
    show: { age: true, bloodGroup: true, allergies: true, conditions: true, contacts: true, preferredHospital: true, notes: true, medicines: true },
    medicationIds: [amlodipine.id, atorvastatin.id],
    reviewedAt: now.toISOString(),
    cardLocale: "ml-IN",
  };
  await request(t.objectStore("profiles").put(Profile.parse({ ...profile, emergencyCard, ...stamp(profile, { now, deviceId }) })));

  await seedDocument(t, profile.id, consultAt, deviceId, {
    id: `${prefix}201`,
    type: "prescription",
    docDate: consultDate,
    facility: "Lakeshore Clinic",
    notes: "Follow-up prescription for blood pressure",
    lines: ["Amlodipine 5 mg once daily after breakfast", "Atorvastatin 10 mg once daily after dinner"],
  });
  await seedDocument(t, profile.id, new Date(now.getTime() - 2 * 86_400_000), deviceId, {
    id: `${prefix}202`,
    type: "lab_report",
    docDate: addDays(today, -2),
    facility: "Kochi Diagnostics",
    notes: "Fasting blood sugar and lipid check",
    lines: ["Fasting blood sugar: 106 mg/dL", "Total cholesterol: 188 mg/dL"],
  });

  const sharing = SharingRecord.parse({
    ...stamp(null, { now: consultAt, deviceId }),
    profileId: profile.id,
    shareReadings: true,
    lastPublishedAt: consultAt.toISOString(),
    lastPayloadHash: null,
    lastError: null,
  });
  await request(t.objectStore("sharing").put(sharing));

  const inbox = InboxItem.parse({
    ...stamp(null, { now: symAt, deviceId }),
    id: `${prefix}301`,
    profileId: profile.id,
    source: "text",
    status: "ready",
    text: "Arjun asked how your morning blood pressure reading was today.",
    locale: "en-IN",
    processingPlace: "device",
    receivedAt: symAt.toISOString(),
    routedTo: null,
    externalRef: null,
  });
  await request(t.objectStore("inbox").put(inbox));
}

async function hasExistingRecords(t: IDBTransaction, profileId: string): Promise<boolean> {
  const [plans, obs] = await Promise.all([
    request(t.objectStore("medicationPlans").index("profileId").getAllKeys(profileId)),
    request(t.objectStore("observations").index("profileId").getAllKeys(profileId)),
  ]);
  return plans.length > 0 || obs.length > 0;
}

// Populates realistic synthetic sample records for a demo profile once per profile.
// Never overwrites profiles that already have medications or readings.
export async function seedDemoSamples(db: IDBDatabase, now: Date = new Date(), targetProfileId: string = MEERA_ID): Promise<void> {
  await transact(db, SEED_STORES, "readwrite", async (t) => {
    const isMeera = targetProfileId === MEERA_ID;
    if (isMeera) {
      const flag = (await request(t.objectStore("meta").get(SEED_KEY))) as { value?: unknown } | undefined;
      if (flag?.value === SEED_VERSION) return;
    }

    const deviceId = await getDeviceId(t);
    const target = Profile.safeParse(await request(t.objectStore("profiles").get(targetProfileId)));
    if (target.success && !(await hasExistingRecords(t, targetProfileId))) {
      await seedMeera(t, target.data, now, deviceId);
    }

    if (isMeera) {
      await request(t.objectStore("meta").put({ key: SEED_KEY, value: SEED_VERSION }));
    }
  });
}
