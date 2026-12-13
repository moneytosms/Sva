import type { FeatureCatalog } from "../../types";
import type { K } from "../en/agent";

// pending native review: English until a fluent reviewer writes these.
export const hi: FeatureCatalog<K>["hi"] = {
  "agent.today.item": { text: "{name}, {time}, {state}.", reviewed: false },
  "agent.today.none": { text: "No doses are scheduled for today.", reviewed: false },
  "agent.medicines.say": { text: "You have {count} verified medicines: {names}.", reviewed: false },
  "agent.medicines.none": { text: "No verified medicines yet.", reviewed: false },
  "agent.dose.none": { text: "There is no open dose for that medicine today.", reviewed: false },
  "agent.dose.title": { text: "Save this dose report?", reviewed: false },
  "agent.dose.readback": { text: "{name} at {time}: {status}. Shall I save it?", reviewed: false },
  "agent.dose.medicine": { text: "Medicine", reviewed: false },
  "agent.dose.time": { text: "Time", reviewed: false },
  "agent.dose.report": { text: "Report", reviewed: false },
  "agent.notSaved": { text: "Okay, nothing was saved.", reviewed: false },
  "agent.places.say": { text: "I found {count} places. They are on screen.", reviewed: false },
  "agent.places.none": { text: "No listed place matches that yet.", reviewed: false },
  "agent.places.accessUnknown": { text: "Wheelchair access is not recorded for these.", reviewed: false },
  "agent.navigate.say": { text: "Opening it.", reviewed: false },
  "agent.summary.say": { text: "Your visit summary is on screen.", reviewed: false },
  "agent.notAvailable": { text: "I cannot do that here yet.", reviewed: false },
  "agent.failed": { text: "I could not do that. Please try again.", reviewed: false },
  "agent.done": { text: "Done.", reviewed: false },
  "agent.tool.today": { text: "Checking today's doses", reviewed: false },
  "agent.tool.medicines": { text: "Reading your medicines", reviewed: false },
  "agent.tool.logDose": { text: "Preparing a dose report", reviewed: false },
  "agent.tool.places": { text: "Looking up places", reviewed: false },
  "agent.tool.navigate": { text: "Opening a screen", reviewed: false },
  "agent.tool.summary": { text: "Preparing your visit summary", reviewed: false },
  "agent.tool.reminder": { text: "Setting a test reminder", reviewed: false },
  "agent.tool.other": { text: "Working on it", reviewed: false },
};
