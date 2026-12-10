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
import { StoredReport } from "./doses";
import { getDeviceId, newId, request, stamp, type StoreName, transact } from "./idb";
import { Observation } from "./observations";
import { FollowUp, MeasurementTask, MedicationPlan, planIdFor } from "./plans";
import { DEMO_PROFILES, Profile } from "./profiles";
import { RefillRecord } from "./refills";
import { StoredSymptom } from "./symptoms";

const SEED_KEY = "demoSamplesSeeded";
const SEED_VERSION = "v1";
const [MEERA_ID, ARJUN_ID] = DEMO_PROFILES.map((p) => p.id);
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
];
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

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

function weekdayOf(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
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

async function seedMeera(t: IDBTransaction, profile: Profile, now: Date, deviceId: string): Promise<void> {
  const tz = profile.timezone;
  const today = localDateIn(now, tz);
  const consultAt = new Date(now.getTime() - 7 * 86_400_000);
  const consultDate = localDateIn(consultAt, tz);
  const transcriptText =
    "Continue Amlodipine 5 mg, 1 tablet daily after breakfast. " +
    "Take Atorvastatin 10 mg, 1 tablet daily after dinner. " +
    "Check Blood pressure daily in the morning. " +
    "Follow up at Cardiology clinic in 17 days.";
  const transcript = await seedConsultation(
    t,
    profile,
    consultAt,
    deviceId,
    {
      consultationId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9101",
      consentId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9102",
      segmentId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9103",
      fixtureId: "sample-meera",
    },
    transcriptText,
  );

  const amlodipine = await seedMedication(t, transcript, consultAt, now, deviceId, {
    candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9111",
    form: { ...EMPTY_FORM, name: "Amlodipine", strengthValue: "5", strengthUnit: "mg", doseValue: "1", doseUnit: "tablet", frequency: "daily", mealRelation: "after", meal: "breakfast" },
    quotes: { name: "Amlodipine", strength: "5 mg", dose: "1 tablet", frequency: "daily", mealTiming: "after breakfast" },
    refillCount: 14,
  });
  const atorvastatin = await seedMedication(t, transcript, consultAt, now, deviceId, {
    candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9112",
    form: { ...EMPTY_FORM, name: "Atorvastatin", strengthValue: "10", strengthUnit: "mg", doseValue: "1", doseUnit: "tablet", frequency: "daily", mealRelation: "after", meal: "dinner" },
    quotes: { name: "Atorvastatin", strength: "10 mg", dose: "1 tablet", frequency: "daily", mealTiming: "after dinner" },
    refillCount: 4,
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
    candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9113",
    daysFromConsult: 17,
    datePhrase: "in 17 days",
    facility: "Cardiology clinic",
  });

  const bpTask = await seedMeasurementTask(t, transcript, consultAt, deviceId, {
    candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9114",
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
    contacts: [{ name: "Arjun", relation: "Son", phone: "+91 90000 00001" }],
    show: { age: true, bloodGroup: true, allergies: true, conditions: true, contacts: true, preferredHospital: true, notes: true, medicines: true },
    medicationIds: [amlodipine.id, atorvastatin.id],
    reviewedAt: now.toISOString(),
    cardLocale: "ml-IN",
  };
  await request(t.objectStore("profiles").put(Profile.parse({ ...profile, emergencyCard, ...stamp(profile, { now, deviceId }) })));
}

async function seedArjun(t: IDBTransaction, profile: Profile, now: Date, deviceId: string): Promise<void> {
  const tz = profile.timezone;
  const today = localDateIn(now, tz);
  const consultAt = new Date(now.getTime() - 7 * 86_400_000);
  const consultDate = localDateIn(consultAt, tz);
  const transcriptText =
    "Take Losartan 50 mg, 1 tablet daily before breakfast. " +
    "Take Vitamin D3 60000 IU, 1 capsule weekly on Monday after breakfast. " +
    "Check Pulse daily in the morning. " +
    "Follow up at City Care Clinic in 21 days.";
  const transcript = await seedConsultation(
    t,
    profile,
    consultAt,
    deviceId,
    {
      consultationId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9201",
      consentId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9202",
      segmentId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9203",
      fixtureId: "sample-arjun",
    },
    transcriptText,
  );

  const losartan = await seedMedication(t, transcript, consultAt, now, deviceId, {
    candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9211",
    form: { ...EMPTY_FORM, name: "Losartan", strengthValue: "50", strengthUnit: "mg", doseValue: "1", doseUnit: "tablet", frequency: "daily", mealRelation: "before", meal: "breakfast" },
    quotes: { name: "Losartan", strength: "50 mg", dose: "1 tablet", frequency: "daily", mealTiming: "before breakfast" },
    refillCount: 18,
  });
  const vitD3 = await seedMedication(t, transcript, consultAt, now, deviceId, {
    candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9212",
    form: { ...EMPTY_FORM, name: "Vitamin D3", strengthValue: "60000", strengthUnit: "IU", doseValue: "1", doseUnit: "capsule", frequency: "weekly", weekday: "mon", mealRelation: "after", meal: "breakfast" },
    quotes: { name: "Vitamin D3", strength: "60000 IU", dose: "1 capsule", frequency: "weekly", weekday: "Monday", mealTiming: "after breakfast" },
  });

  for (const offset of [-3, -2, -1]) {
    const d = addDays(today, offset);
    await addDoseReport(t, profile.id, losartan, d, slotsFor(losartan)[0].slot, instantIn(d, "08:45", tz) ?? consultAt, deviceId);
  }
  for (let offset = -7; offset <= -1; offset++) {
    const d = addDays(today, offset);
    if (weekdayOf(d) === "mon") {
      await addDoseReport(t, profile.id, vitD3, d, slotsFor(vitD3)[0].slot, instantIn(d, "09:45", tz) ?? consultAt, deviceId);
      break;
    }
  }

  await seedFollowUp(t, transcript, consultAt, consultDate, deviceId, {
    candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9213",
    daysFromConsult: 21,
    datePhrase: "in 21 days",
    facility: "City Care Clinic",
  });

  const pulseTask = await seedMeasurementTask(t, transcript, consultAt, deviceId, {
    candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9214",
    metric: "Pulse",
    timing: "Morning",
    timingPhrase: "in the morning",
  });

  const pulseSeries = [
    { offset: -4, valueRaw: "76" },
    { offset: -3, valueRaw: "74" },
    { offset: -2, valueRaw: "73" },
    { offset: -1, valueRaw: "72" },
    { offset: 0, valueRaw: "70" },
  ];
  for (const item of pulseSeries) {
    await seedObservation(t, profile.id, tz, now, deviceId, {
      metric: "Pulse",
      taskId: pulseTask.id,
      valueRaw: item.valueRaw,
      unit: "bpm",
      date: addDays(today, item.offset),
      preferredTime: "07:45",
    });
  }

  const weightSeries = [
    { offset: -4, valueRaw: "72.4" },
    { offset: -3, valueRaw: "72.2" },
    { offset: -2, valueRaw: "72.0" },
    { offset: -1, valueRaw: "71.8" },
  ];
  for (const item of weightSeries) {
    await seedObservation(t, profile.id, tz, now, deviceId, {
      metric: "Weight",
      taskId: null,
      valueRaw: item.valueRaw,
      unit: "kg",
      date: addDays(today, item.offset),
      preferredTime: "07:30",
    });
  }

  const emergencyCard: EmergencyCard = {
    showName: true,
    bloodGroup: "O+",
    birthYear: 1986,
    allergies: "None known",
    conditions: "Mild hypertension",
    preferredHospital: "City Care Clinic",
    notes: "Prefers English card",
    contacts: [{ name: "Meera", relation: "Mother", phone: "+91 90000 00002" }],
    show: { age: true, bloodGroup: true, allergies: true, conditions: true, contacts: true, preferredHospital: true, notes: true, medicines: true },
    medicationIds: [losartan.id, vitD3.id],
    reviewedAt: now.toISOString(),
    cardLocale: "en-IN",
  };
  await request(t.objectStore("profiles").put(Profile.parse({ ...profile, emergencyCard, ...stamp(profile, { now, deviceId }) })));
}

async function hasExistingRecords(t: IDBTransaction, profileId: string): Promise<boolean> {
  const [plans, obs] = await Promise.all([
    request(t.objectStore("medicationPlans").index("profileId").getAllKeys(profileId)),
    request(t.objectStore("observations").index("profileId").getAllKeys(profileId)),
  ]);
  return plans.length > 0 || obs.length > 0;
}

// Populates realistic synthetic sample records for Meera and Arjun once per database
// (or after a reset). Never overwrites profiles that already have medications or readings.
export async function seedDemoSamples(db: IDBDatabase, now: Date = new Date()): Promise<void> {
  await transact(db, SEED_STORES, "readwrite", async (t) => {
    const flag = (await request(t.objectStore("meta").get(SEED_KEY))) as { value?: unknown } | undefined;
    if (flag?.value === SEED_VERSION) return;

    const deviceId = await getDeviceId(t);
    const meera = Profile.safeParse(await request(t.objectStore("profiles").get(MEERA_ID)));
    if (meera.success && !(await hasExistingRecords(t, MEERA_ID))) {
      await seedMeera(t, meera.data, now, deviceId);
    }

    const arjun = Profile.safeParse(await request(t.objectStore("profiles").get(ARJUN_ID)));
    if (arjun.success && !(await hasExistingRecords(t, ARJUN_ID))) {
      await seedArjun(t, arjun.data, now, deviceId);
    }

    await request(t.objectStore("meta").put({ key: SEED_KEY, value: SEED_VERSION }));
  });
}
