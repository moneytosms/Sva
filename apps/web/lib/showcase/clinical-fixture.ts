import type { TranscriptRevision } from "@sva/contracts";
import { editSegment } from "@/lib/consultation/segments";
import { localDateIn } from "@/lib/plan/dates";
import { localTimeIn } from "@/lib/plan/occurrences";
import { buildFollowUp, emptyFuForm } from "@/lib/plan/followup";
import { buildProposal, candidateRecord, EMPTY_FORM, evidenceFromSelection } from "@/lib/plan/medication";
import { draftObservation } from "@/lib/plan/observation";
import { draftSymptom } from "@/lib/plan/symptom";
import { showcase } from "./data";
import type { ActiveSeed } from "./seed";

type Case = (typeof showcase.profiles)[keyof typeof showcase.profiles];
type Prescription = Case["prescription"][number];

const RELATIVE = { amount: 2, unit: "weeks" } as const;

function consultationText(fixture: Case): string {
  const prescriptions = fixture.prescription.map(
    ({ name, strength, meal }) => `${name} ${strength} mg. 1 tablet after ${meal} daily.`,
  );
  const followUp = "followUpId" in fixture ? [`Return to ${showcase.clinic} in two weeks.`] : [];
  return ["Synthetic rehearsal consultation.", ...prescriptions, ...followUp].join("\n");
}

// A stable fixture id allows a retry even though the repository allocates the consultation id.
export async function keptTranscript(seed: ActiveSeed, fixture: Case) {
  const { consultations } = seed.deps;
  const text = consultationText(fixture);
  const found = (await seed.read(consultations.list(seed.id))).find((draft) => draft.fixtureId === fixture.segmentId);
  let transcript: TranscriptRevision | undefined;
  let consultationAt: string;
  if (found) {
    const revisions = await seed.read(consultations.revisions(seed.id, found.id));
    transcript = revisions.at(-1);
    consultationAt = found.createdAt;
  } else {
    const { draft, revision } = await seed.commit((profileId) => consultations.create({
      profileId,
      source: "fixture",
      fixtureId: fixture.segmentId,
      locale: "en-IN",
      segments: [{ id: fixture.segmentId, text, startMs: null, endMs: null, speaker: "unknown", attributionSource: "none" }],
    }));
    transcript = revision;
    consultationAt = draft.createdAt;
  }

  const segment = transcript?.segments[0];
  if (!transcript || !segment || transcript.segments.length !== 1 || segment.text !== text || segment.id !== fixture.segmentId) {
    return null;
  }
  // This attribution comes from fixture authorship, under the explicit rehearsal confirmation.
  // A retained transcript changed during rehearsal belongs to the presenter.
  if (transcript.revision === 1 && segment.speaker === "unknown") {
    const { consultationId, revision } = transcript;
    transcript = await seed.commit((pid) =>
      consultations.addRevision(pid, consultationId, revision, [editSegment(segment, text, "doctor")]),
    );
  }
  return transcript.segments[0].speaker === "doctor" ? { transcript, consultationAt } : null;
}

function exactQuote(t: TranscriptRevision, quote: string, startAt = 0) {
  const segment = t.segments[0];
  const start = segment.text.indexOf(quote, startAt);
  const evidence = start >= 0 && evidenceFromSelection(segment.text, start, start + quote.length, segment.id, t.revision);
  if (!evidence) throw new Error("Showcase source text changed");
  return evidence;
}

function verifiedPrescription(t: TranscriptRevision, fixture: Prescription, now: Date) {
  const { id, name, strength, meal } = fixture;
  const timing = `after ${meal}`;
  const first = t.segments[0].text.indexOf(`${name} ${strength} mg. 1 tablet ${timing}`);
  if (first < 0) throw new Error("Showcase prescription missing");
  const proposal = buildProposal(id, {
    ...EMPTY_FORM,
    name,
    strengthValue: strength,
    doseValue: "1",
    frequency: "daily",
    mealRelation: "after",
    meal,
  }, {
    name: exactQuote(t, name, first),
    strength: exactQuote(t, `${strength} mg`, first),
    dose: exactQuote(t, "1 tablet", first),
    frequency: exactQuote(t, "daily", first),
    mealTiming: exactQuote(t, timing, first),
  });
  if (!proposal.success) throw proposal.error;
  // The fixture attests the five supplied fields and the three explicitly blank fields.
  return candidateRecord(t, proposal.data, 1, {
    method: "prescription_checked",
    verifiedAt: now.toISOString(),
    attestedFields: ["name", "strength", "dose", "frequency", "mealTiming", "weekday", "explicitTimes", "startDate"],
  });
}

export async function seedCarePlan(seed: ActiveSeed, profile: Case, now: Date) {
  const { plans } = seed.deps;
  const [versions, followUps] = await seed.read(Promise.all([plans.listVersions(seed.id), plans.listFollowUps(seed.id)]));
  const missing = profile.prescription.filter((p) => !versions.some((v) => v.candidateId === p.id));
  const needsFollowUp = "followUpId" in profile && !followUps.some((f) => f.candidateId === profile.followUpId);
  const source = await keptTranscript(seed, profile);
  if (!source) return;
  const { transcript: t, consultationAt } = source;
  for (const prescription of missing) {
    const record = verifiedPrescription(t, prescription, now);
    await seed.commit((activeProfileId) => plans.applyMedication({ activeProfileId, record, transcript: null }));
  }
  if (needsFollowUp && "followUpId" in profile) {
    const consultationDate = localDateIn(consultationAt, showcase.timeZone);
    const proposal = buildFollowUp(profile.followUpId, {
      ...emptyFuForm(consultationDate),
      facility: showcase.clinic,
      amount: String(RELATIVE.amount),
      unit: RELATIVE.unit,
    }, {
      date: exactQuote(t, "in two weeks"),
      facility: exactQuote(t, showcase.clinic),
    });
    if (!proposal.success) throw proposal.error;
    const record = candidateRecord(t, proposal.data, 1, {
      method: "clinician_confirmed",
      verifiedAt: now.toISOString(),
      attestedFields: ["date", "facility", "time"],
    });
    await seed.commit((activeProfileId) => plans.applyFollowUp({
      activeProfileId, record, transcript: null, relative: { consultationDate, ...RELATIVE }, consultationAt: null,
    }));
  }
}

export async function seedReading(seed: ActiveSeed, now: Date) {
  const { observations } = seed.deps;
  const id = showcase.profiles.ammachi.readingId;
  if ((await seed.read(observations.list(seed.id))).some((item) => item.id === id)) return;
  const timeZone = showcase.timeZone;
  const observation = draftObservation({
    metric: "fasting blood glucose",
    taskId: null,
    valueRaw: "130",
    unit: "mg/dL",
    unitOther: "",
    date: localDateIn(now, timeZone),
    time: localTimeIn(now, timeZone),
    context: "fasting",
    timeZone,
  }, now);
  if (!observation.ok) throw new Error(observation.issues.join(", "));
  await seed.commit((activeProfileId) => observations.record({ activeProfileId, draft: observation.draft, id, now }));
}

export async function seedSymptom(seed: ActiveSeed, now: Date) {
  const { symptoms } = seed.deps;
  const { symptomId: id, symptom: text } = showcase.profiles.priya;
  if ((await seed.read(symptoms.list(seed.id))).some((item) => item.id === id)) return;
  const symptom = draftSymptom({ text, onset: { kind: "today" }, now, timeZone: showcase.timeZone });
  if (symptom.kind !== "draft") throw new Error("Showcase symptom invalid");
  await seed.commit((activeProfileId) => symptoms.record({ activeProfileId, draft: symptom.draft, id, now }));
}
