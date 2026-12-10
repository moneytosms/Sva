export const en = {
  "refills.heading": "Tablets on hand",
  "refills.empty": "No medicines to show yet.",
  "refills.loadFailed": "Couldn't load this. Please try again later.",
  "refills.notSet": "Not set",
  "refills.onHand": "{count} left",
  "refills.set": "Set",
  "refills.update": "Update",
  "refills.clear": "Clear",
  "refills.save": "Save",
  "refills.cancel": "Cancel",
  "refills.inputLabel": "How many {name} do you have now?",
  "refills.invalid": "Enter 0 or a larger number.",
  "refills.saveFailed": "Couldn't save this. Nothing else was changed.",
  "refills.nudgeTitle": "Running low",
  "refills.daysLeft": { one: "About {count} day left at the current schedule.", other: "About {count} days left at the current schedule." },
  "refills.askRefill": "Remember to ask your pharmacy or doctor for a refill.",
} as const;

export type K = keyof typeof en;
