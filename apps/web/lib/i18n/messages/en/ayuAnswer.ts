export const en = {
  "ayu.answer.doseChange":
    "I can read your verified care plan, but I can't change a dose or stop a medicine. A change needs your doctor and a verified prescription. Please contact your doctor or pharmacist. Nothing was changed.",
  "ayu.answer.clinical":
    "I can't give medical advice. Please ask your doctor or pharmacist. Nothing was changed.",
  "ayu.answer.outOfScope":
    "I can't do that by voice yet, and nothing was changed. To report or snooze a dose, use the buttons in Today's doses.",
  "ayu.answer.rephrase":
    'Sorry, I didn\'t understand that. Nothing was changed. You can ask: "{first}", "{second}" or "{third}"',
  "ayu.answer.notKept":
    "The transcript was not kept. Only the verified instructions and their quoted words were saved.",
  "ayu.answer.notConfirmed":
    "This is a reminder. The booking is not confirmed.",
  "ayu.answer.todayNone":
    "No doses are scheduled today for {name} in the verified care plan.",
  "ayu.answer.todayOne": "One dose today for {name}.",
  "ayu.answer.todayMany": {
    one: "{count} dose today for {name}.",
    other: "{count} doses today for {name}.",
  },
  "ayu.answer.todayHint": "The list is on the screen.",
  "ayu.answer.dayNone":
    "No doses are scheduled for {date} for {name} in the verified care plan.",
  "ayu.answer.dayOne": "One dose on {date} for {name}.",
  "ayu.answer.dayMany": "{count} doses on {date} for {name}.",
  "ayu.answer.whichDay": "Which day do you mean?",
  "ayu.answer.yesterdayOrTomorrow": "Yesterday or tomorrow?",
  "ayu.answer.state.upcoming": "upcoming",
  "ayu.answer.state.due": "due now",
  "ayu.answer.state.snoozed": "snoozed",
  "ayu.answer.state.not_reported": "not reported",
  "ayu.answer.state.taken": "reported taken",
  "ayu.answer.state.skipped": "reported skipped",
  "ayu.answer.snoozedUntil": "snoozed until {time}",
  "ayu.answer.at": "at {time}",
  "ayu.answer.reminder": "reminder {time}",
  "ayu.answer.followNone": "No upcoming follow-up is recorded for {name}.",
  "ayu.answer.next": "Next follow-up for {name}: {date}.",
  "ayu.answer.time": "Time {time}.",
  "ayu.answer.noTime": "No time was given.",
  "ayu.answer.place": "Place: {place}.",
  "ayu.answer.noPlace": "No place was given.",
  "ayu.answer.doctorWords": "The doctor's words: {quotes}",
  "ayu.answer.noQuote": "No quote was saved.",
  "ayu.answer.fromOn": "From the consultation on {date}.",
  "ayu.answer.gone": "From a consultation that is no longer on this device.",
  "ayu.answer.appliedSrc":
    "From a consultation whose transcript was not kept (instructions applied on {date}).",
  "ayu.answer.cNone": "No consultation is recorded for {name}.",
  "ayu.answer.cApplied":
    "A consultation with instructions applied on {date}, for {name}.",
  "ayu.answer.cOn": "The consultation on {label}, for {name}.",
  "ayu.answer.unreadable": "The transcript could not be read on this device.",
  "ayu.answer.verifiedN": "Verified instructions: {count}.",
  "ayu.answer.noVerified":
    "No verified instructions were saved from this consultation.",
  "ayu.answer.heard": {
    one: "From the transcript, not verified: {count} line labeled as the doctor.",
    other:
      "From the transcript, not verified: {count} lines labeled as the doctor.",
  },
  "ayu.answer.noDoctor": "No transcript lines are labeled as the doctor.",
  "ayu.answer.heardHead": "From the transcript, not verified:",
  "ayu.answer.quoted": "Quoted:",
  "ayu.answer.details": "The details are on the screen.",
  "ayu.answer.medicine": "Medicine:",
  "ayu.answer.followUp": "Follow-up:",
  "ayu.answer.measurement": "Measurement:",
  "ayu.answer.noUnit": "No unit or target given.",
  "ayu.answer.confirmedBooking": "The record marks the booking as confirmed.",
  "ayu.answer.chooseLead": "{name} has {count} consultations.",
  "ayu.answer.retry": "That did not match one consultation.",
  "ayu.answer.which": "Which one?",
  "ayu.answer.mostRecent": "the most recent",
  "ayu.answer.tap": "Tap one, or say its number or date.",
  "ayu.answer.storedLabel": "{date} (transcript not kept)",
  "ayu.answer.appliedLabel":
    "instructions applied on {date} (transcript not kept)",
  "ayu.answer.askGone":
    "That consultation is no longer on this device. Nothing was changed.",
  "ayu.answer.askFailed":
    "Ayu couldn't check that just now. Nothing was changed. Try again.",
  "ayu.answer.askTooLong": "Ask a shorter question (up to {max} characters).",
  "ayu.answer.askReadFailed":
    "Couldn't read your care plan on this device. Nothing was changed.",
} as const;

export type K = keyof typeof en;
