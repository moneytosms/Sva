export const en = {
  "receipt.visitReview.sessionOnly": "Items set aside are lost when you leave this page or reload.",
  "receipt.visitReview.finish": "Finish",
  "receipt.visitReview.title": "Review this visit",
  "receipt.visitReview.recap": { one: "Found 1 item. For a closer look: {uncertain}.", other: "Found {count} items. For a closer look: {uncertain}." },
  "receipt.visitReview.start": "Start",
  "receipt.visitReview.later": "Not sure, decide later",
  "receipt.visitReview.reject": "This is not an instruction",
  "receipt.visitReview.rejectConfirm": "Confirm rejection",
  "receipt.visitReview.cancel": "Cancel",
  "receipt.visitReview.commands": "Voice commands",
  "receipt.visitReview.examples": "Say “Later” or “Next” to defer, or “Stop” to leave. Only touch can verify.",
  "receipt.visitReview.end": "{done} verified · {deferred} for later · {rejected} rejected",
  "receipt.visitReview.resume": "Resume later items",
  "receipt.title": "Review",
  "receipt.common.selectInParagraph":
    "Select words inside one paragraph of the transcript above, then press the button again.",
  "receipt.common.suggestUnavailable": "Suggestions are unavailable right now.",
  "receipt.common.selectYourself":
    "{error} Select the words in the transcript yourself.",
  "receipt.common.useWords": "Use selected words",
  "receipt.common.remove": "Remove",
  "receipt.common.useWordsFor": "Use selected words for {label}",
  "receipt.common.removeWordsFor": "Remove words for {label}",
  "receipt.common.notSpecified": "Not specified",
  "receipt.common.notSaid": "Not said",
  "receipt.common.revision": "Revision {rev} · {speaker}",
  "receipt.common.checkEachField": "Check each field",
  "receipt.common.confirmSpeaker": "Confirm who said this before saving",
  "receipt.common.couldntSave": "Couldn't save. Nothing was added.",
  "receipt.common.alreadySaved":
    "Already in the care plan. Nothing was added twice.",
  "receipt.common.openTranscript": "Open transcript",
  "receipt.common.reading": "Reading the transcript",
  "receipt.common.suggest": "Suggest from transcript",
  "receipt.common.careReceipt": "Care Receipt",
  "receipt.common.labelValue": "{label}: {value}",
  "receipt.common.chooseHowConfirm":
    "Choose how you confirmed it and check every field.",
  "receipt.common.dropped": {
    one: "1 suggestion was left out because the quoted words do not match this revision of the transcript.",
    other:
      "{count} suggestions were left out because the quoted words do not match this revision of the transcript.",
  },
  "receipt.common.unused": {
    one: "Some words in paragraph {list} were not used for suggestions (not a supported instruction, or text addressed to the app). Read it yourself.",
    other:
      "Some words in paragraphs {list} were not used for suggestions (not a supported instruction, or text addressed to the app). Read them yourself.",
  },
  "receipt.method.legendVerify": "How did you verify it?",
  "receipt.method.legendConfirm": "How did you confirm it?",
  "receipt.method.prescriptionShort":
    "Checked against the written prescription",
  "receipt.method.prescriptionLong":
    "I checked it against the written note or prescription",
  "receipt.method.clinician": "The clinician confirmed it with me",
  "receipt.state.savedInVisits": "Saved in Visits",
  "receipt.state.readyToSave": "Verified · Ready to save",
  "receipt.state.needsConfirmation": "Needs confirmation",
  "receipt.state.needsVerification": "Needs verification",
  "receipt.field.name": "Medicine name",
  "receipt.field.strength": "Strength",
  "receipt.field.dose": "Dose",
  "receipt.field.frequency": "How often",
  "receipt.field.frequencyShort": "Frequency",
  "receipt.field.weekday": "Day of the week",
  "receipt.field.mealTiming": "Timing with meals",
  "receipt.field.explicitTimes": "Clock times",
  "receipt.field.startDate": "Start date",
  "receipt.field.fuDate": "Date",
  "receipt.field.fuTime": "Time",
  "receipt.field.fuFacility": "Place",
  "receipt.field.msMetric": "What to measure",
  "receipt.field.msTiming": "When",
  "receipt.missing.name": "medicine name",
  "receipt.missing.dose": "dose",
  "receipt.missing.frequency": "frequency",
  "receipt.missing.weekday": "day of the week",
  "receipt.missing.timing": "timing",
  "receipt.block.selectWords":
    "{field}: select the words in the transcript that say this.",
  "receipt.block.doctorVerify":
    "Label the paragraphs you selected as Doctor in the transcript. Only the clinician's instructions can be verified.",
  "receipt.block.doctorConfirm":
    "Label the paragraphs you selected as Doctor in the transcript. Only the clinician's instructions can be confirmed.",
  "receipt.block.keepLimit": "Keep each value under 200 characters.",
  "receipt.explain.attested":
    "Check every field, including the ones marked Not specified.",
  "receipt.explain.medMissing":
    "Medicine name, dose and frequency are required. A weekly medicine also needs the day.",
  "receipt.explain.twiceSlots":
    "Twice daily needs the two clock times from the prescription.",
  "receipt.explain.timesMatch":
    "The number of clock times must match the frequency (1 for daily or weekly, 2 for twice daily).",
  "receipt.explain.timingRequired":
    "Add the timing with meals or the clock time from the prescription.",
  "receipt.explain.ambiguous":
    "A field is ambiguous. Correct it before verifying.",
  "receipt.explain.unsupported":
    "This schedule is not supported. Keep it pending and ask the clinician.",
  "receipt.explain.doctorOnly":
    "Only text labeled as the Doctor can support a verified instruction.",
  "receipt.explain.staleText":
    "The selected text no longer matches the transcript. Select it again.",
  "receipt.explain.revisionChanged":
    "The transcript changed after this was selected. Select the words again.",
  "receipt.explain.versionStale":
    "This version is out of date. Nothing was changed.",
  "receipt.explain.profileChanged":
    "The active profile changed. Nothing was saved.",
  "receipt.explain.medFallback":
    "This medication can't be verified yet. Check each field.",
  "receipt.explain.fuMissing": "The follow-up date is required.",
  "receipt.explain.fuRelative":
    "The date does not match the consultation date plus the stated interval. Check both.",
  "receipt.explain.fuFallback":
    "This follow-up can't be confirmed yet. Check each field.",
  "receipt.explain.msMissing": "What to measure and how often are required.",
  "receipt.explain.msWeekly":
    "Weekly measurement tasks are not supported yet because the day of the week can't be recorded. Keep it pending and ask the clinician.",
  "receipt.explain.msFallback":
    "This measurement task can't be confirmed yet. Check each field.",
  "receipt.explain.notePatient":
    "Label the paragraph as Patient in the transcript to keep it as the patient's own statement.",
  "receipt.explain.noteOther":
    "This note belongs to another profile. Nothing was saved.",
  "receipt.explain.noteFallback":
    "This note couldn't be kept. Nothing was saved.",
  "receipt.med.heading": "Medicine to review",
  "receipt.med.section": "Medication",
  "receipt.med.possible": "{count} possible medicines",
  "receipt.med.inCarePlan": "In the care plan",
  "receipt.med.checking": "Checking the transcript…",
  "receipt.med.stillNeeded": "Still needed: {list}",
  "receipt.med.stillNeededFooter": "Still needed: {list}.",
  "receipt.med.chooseOne": "Choose one to review",
  "receipt.med.reviewOrAdd": "Review or add details from the transcript",
  "receipt.med.addMedicine": "Add medicine",
  "receipt.med.reviewMedicine": "Review medicine",
  "receipt.med.reviewNext": "Review next suggested medicine",
  "receipt.med.noMedication":
    "No medication was found. You can enter the details and link the transcript words.",
  "receipt.med.chooseToReview": "Choose a medicine to review.",
  "receipt.suggest.placeDevice": "Suggested on this device",
  "receipt.suggest.placeServer": "Suggested by the Sva server",
  "receipt.med.suggestedCheck":
    "Suggested from the transcript. Check every field.",
  "receipt.med.unnamed": "Unnamed medicine {n}",
  "receipt.med.unclear":
    "{field} is unclear in the transcript ({quote}). It was left empty. Check the prescription.",
  "receipt.med.editDetails": "Edit medicine details",
  "receipt.med.enterMissing":
    "Enter missing details and link the exact words in the transcript.",
  "receipt.med.nameLabel": "Medicine name, exactly as said",
  "receipt.med.namePlaceholder": "Metformin",
  "receipt.med.strengthAmount": "Strength amount",
  "receipt.med.strengthUnit": "Strength unit",
  "receipt.med.unitMg": "mg",
  "receipt.med.unitTablet": "tablet",
  "receipt.med.doseEach": "Dose each time",
  "receipt.med.doseAmount": "Dose amount",
  "receipt.med.doseUnit": "Dose unit",
  "receipt.med.withMeals": "With meals",
  "receipt.med.mealTimingAria": "Before, after or with",
  "receipt.med.mealAria": "Meal",
  "receipt.med.clockTimes": "Clock times, if given",
  "receipt.med.startDate": "Start date, if given",
  "receipt.med.notStated": "Not stated",
  "receipt.med.inPlan": "In {name}'s care plan",
  "receipt.med.inThisProfile": "In this profile's care plan",
  "receipt.med.appearsNow": "It now appears on Today and in Medicines.",
  "receipt.med.versionLine": "In the care plan · version {version}",
  "receipt.med.tickNote":
    "Tick each value only after you match it to the prescription or the clinician confirms it.",
  "receipt.med.correctionWarn":
    "This corrects an applied medication. Saving creates version {next} and retires version {applied}. Check every field again.",
  "receipt.med.saveCorrection": "Save correction as version {version}",
  "receipt.med.addToPlan": "Add to {name}'s care plan",
  "receipt.med.addToThisPlan": "Add to this profile's care plan",
  "receipt.med.correctThis": "Correct this medication",
  "receipt.med.confirmFirst":
    "Confirm each field and choose how you verified it before adding this medicine.",
  "receipt.med.added": "1 medication added to {name}'s care plan.",
  "receipt.med.version":
    "Version {version} is now active. Version {prev} is kept in history.",
  "receipt.med.problemFallback":
    "Check the values: numbers must be positive, times like 08:00.",
  "receipt.med.suggestedDetails":
    "Suggested from the transcript. Check every field.",
  "receipt.weekday.mon": "Mon",
  "receipt.weekday.tue": "Tue",
  "receipt.weekday.wed": "Wed",
  "receipt.weekday.thu": "Thu",
  "receipt.weekday.fri": "Fri",
  "receipt.weekday.sat": "Sat",
  "receipt.weekday.sun": "Sun",
  "receipt.timing.before": "Before",
  "receipt.timing.after": "After",
  "receipt.timing.with": "With",
  "receipt.meal.breakfast": "Breakfast",
  "receipt.meal.lunch": "Lunch",
  "receipt.meal.dinner": "Dinner",
  "receipt.meal.food": "Food",
  "receipt.freq.daily": "Daily",
  "receipt.freq.twice": "Twice daily",
  "receipt.freq.weekly": "Weekly",
  "receipt.ms.heading": "Add a measurement task from this transcript",
  "receipt.ms.hint":
    "Use the doctor's own words. Leave out units and targets the doctor did not give; Sva never fills them in.",
  "receipt.ms.timingLabel": "When (as the doctor said it, if stated)",
  "receipt.ms.timingPlaceholder": "every morning",
  "receipt.ms.added": "Measurement task added to {name}'s care plan.",
  "receipt.ms.taskLine": "Measurement task · {state}",
  "receipt.ms.unitTarget": "Unit and target",
  "receipt.ms.notGiven": "Not given in the consultation",
  "receipt.ms.addTask": "Add measurement task",
  "receipt.ms.useWordsFor": "Use selected words for measurement {label}",
  "receipt.ms.removeWordsFor": "Remove words for measurement {label}",
  "receipt.fu.openTranscript":
    "Open the transcript and select words inside one paragraph, then press the button again.",
  "receipt.fu.saved":
    "Follow-up reminder saved for {name}: {date}. Not a booking.",
  "receipt.fu.alreadySaved": "Already saved. Nothing was added twice.",
  "receipt.fu.heading": "Follow-up",
  "receipt.fu.dateNeeds": "Date needs clarification",
  "receipt.fu.checkDate": "Check the date before saving a reminder",
  "receipt.fu.openVisits": "Open Visits",
  "receipt.fu.review": "Review follow-up",
  "receipt.fu.addFromTranscript": "Add a follow-up from this transcript",
  "receipt.fu.hint":
    "Enter when the doctor asked to come back. Select the exact words in the transcript for each value. This saves a reminder, not a booking.",
  "receipt.fu.suggestedFrom":
    "Suggested from the transcript. Dates said as an interval or a weekday were counted from the consultation on {date}. Check every field.",
  "receipt.fu.noneFound":
    "No follow-up was found. Select the words in the transcript yourself.",
  "receipt.fu.unclear":
    "{field} is unclear in the transcript ({quote}). It was left empty. Check the written note or ask the clinic.",
  "receipt.fu.howDate": "How was the date given?",
  "receipt.fu.intervalExample": "As an interval, for example “in two weeks”",
  "receipt.fu.asDate": "As a calendar date",
  "receipt.fu.interval": "Interval",
  "receipt.fu.intervalAmount": "Interval amount",
  "receipt.fu.intervalUnit": "Interval unit",
  "receipt.unit.days": "days",
  "receipt.unit.weeks": "weeks",
  "receipt.fu.consultDate": "Date of the consultation",
  "receipt.fu.intervalNote":
    "The interval counts calendar days from this date in {tz}. Change it if you typed the transcript later.",
  "receipt.fu.followUpDate": "Follow-up date",
  "receipt.fu.relative": "{amount} {unit} after {consultDate} is {date}.",
  "receipt.fu.timeOnly": "Time (only if the doctor gave one)",
  "receipt.fu.placeOnly": "Place (only if stated)",
  "receipt.fu.dateOnlyNote": "(date only)",
  "receipt.fu.problemFallback":
    "Check the values: the time must look like 10:30.",
  "receipt.fu.reminderLine": "Follow-up reminder · {state}",
  "receipt.fu.saveReminder": "Save follow-up reminder",
  "receipt.fu.useWordsFor": "Use selected words for follow-up {label}",
  "receipt.fu.removeWordsFor": "Remove words for follow-up {label}",
  "receipt.note.kept":
    "Note kept for review. Nothing was added to the care plan.",
  "receipt.note.alreadyKept":
    "This note was already kept. Nothing was saved twice.",
  "receipt.note.couldntKeep": "Couldn't save. Nothing was kept.",
  "receipt.note.heading": "Keep a note from this transcript",
  "receipt.note.hint":
    "For lifestyle advice, something the patient said, or an instruction that is unclear. The note keeps the exact words you select. {safe}",
  "receipt.note.safe":
    "Notes never change the care plan. They don't schedule a medicine, set a reminder or record a dose.",
  "receipt.note.wordsLabel": "Words from the transcript",
  "receipt.note.kindQuestion": "What kind of note is this?",
  "receipt.note.label": "Note",
  "receipt.note.kindNotChosen": "Kind not chosen",
  "receipt.note.keptNotAdded": "Kept for review, not added to the care plan",
  "receipt.note.keepNote": "Keep note",
  "receipt.note.keptList": "Notes kept for review",
  "receipt.note.keptBadge": "Kept for review",
  "receipt.note.selectButton":
    "Select the exact words in the transcript, then press Use selected words.",
  "receipt.note.maxChars": "Select {max} characters or fewer for one note.",
  "receipt.note.chooseKind": "Choose what kind of note this is.",
  "receipt.note.useWordsAria": "Use selected words for the note",
  "receipt.note.removeWordsAria": "Remove words for the note",
  "receipt.noteKind.lifestyle": "Lifestyle advice",
  "receipt.noteKind.patient_statement": "Patient's own statement",
  "receipt.noteKind.uncertain": "Uncertain or unresolved instruction",
  "receipt.read.loading": "Preparing Ayu's voice.",
  "receipt.read.playing": "Ayu is reading the proposal aloud.",
  "receipt.read.stop": "Stop",
  "receipt.read.play": "Play",
  "receipt.read.again": "Read aloud again",
  "receipt.read.readAloud": "Read aloud",
  "receipt.read.hintNamed":
    "Reading aloud is not verification. Check each field below.",
  "receipt.read.hintNoName": "Add the medicine name to read it aloud.",
  "receipt.read.changed": "Changed since read aloud. Read again.",
} as const;

export type K = keyof typeof en;
