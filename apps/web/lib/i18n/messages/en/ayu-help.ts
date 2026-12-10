// The ayuHelp.q.* strings are questions Ayu is asked verbatim, so each one must pass classify() in lib/ayu/rules.ts
// (tests/ayu-suggestions.test.ts proves it). Reword a ml or hi question only together with that test.
export const en = {
  "ayuHelp.q.today": "What is due today?",
  "ayuHelp.q.evening": "What do I take this evening?",
  "ayuHelp.q.today2": "What medicines do I take today?",
  "ayuHelp.q.followUp": "When is my next follow-up?",
  "ayuHelp.q.followUp2": "When is my next appointment?",
  "ayuHelp.q.consult": "What did the doctor say?",
  "ayuHelp.q.consult2": "What was the last consultation?",
  "ayuHelp.cat.today": "Today's medicines",
  "ayuHelp.cat.followUp": "Follow-ups and visits",
  "ayuHelp.cat.consult": "What the doctor said",
  "ayuHelp.suggestionsLabel": "Suggested questions",
  "ayuHelp.openHelp": "What can I ask Ayu?",
  "ayuHelp.helpTitle": "What you can ask",
  "ayuHelp.helpIntro": "Tap a question to ask it.",
  "ayuHelp.cannotTitle": "What Ayu cannot do",
  "ayuHelp.cannotBody": "Ayu does not change doses, give medical advice or explain readings. Ask your doctor for those.",
  "ayuHelp.meaning": "Ayu only reads records you have checked and saved. It never changes a dose or a medicine.",
  "ayuHelp.coach.speak.title": "Speak your question",
  "ayuHelp.coach.speak.body": "Tap Speak, ask, then pause. Ayu stops listening on its own.",
  "ayuHelp.coach.chip.title": "Or tap a question",
  "ayuHelp.coach.chip.body": "Suggested questions come from your own records. Tap one to ask it.",
  "ayuHelp.coach.help.title": "See every question",
  "ayuHelp.coach.help.body": "Tap the ? button to see all the questions Ayu can answer.",
  "ayuHelp.tip.speak": "Speak your question. Pause when you are done and Ayu stops listening.",
  "ayuHelp.tip.stop": "Stop listening. Nothing is sent.",
  "ayuHelp.tip.stopSpeaking": "Stop Ayu reading the answer aloud.",
  "ayuHelp.tip.play": "Hear the answer read aloud again.",
  "ayuHelp.tip.help": "See every question Ayu can answer.",
} as const;

export type K = keyof typeof en;
