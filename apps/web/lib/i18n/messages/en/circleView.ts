export const en = {
  "circleView.title": "People you care for",
  "circleView.count": "{taken} of {total} reported taken today",
  "circleView.updated": "Updated {ago}",
  "circleView.noUpdate": "No update yet",
  "circleView.stale": "May be out of date",
  "circleView.dotNotReported": "Not reported",
  "circleView.dotSos": "SOS active",
  "circleView.refreshFailed": "Could not refresh",
  "circleView.noAccess": "You no longer have access",
  "circleView.goToday": "Back to Today",
  "circleView.loadError": "Could not load this summary. Try again later.",
  "circleView.noSummary": "Nothing has been shared yet.",
  "circleView.noDoses": "No doses shared for today.",
  "circleView.doses": "Today's doses",
  "circleView.nextFollowUp": "Next follow-up",
  "circleView.followUp": "{date}, {time}",
  "circleView.readings": "Readings",
  "circleView.fromPhone": "From {name}'s phone. Self-reported, not checked by a clinician.",
  "circleView.loading": "Loading...",
  "circleView.pageTitle": "Care summary",
} as const;

export type K = keyof typeof en;
