export const en = {
  "readings.title": "Readings",
  "readings.series.heading": "{metric} ({unit})",
  "readings.chart.label": "Line chart of {metric} ({unit}), {count} entries from oldest to newest",
  "readings.list.context": "Note: {context}",
  "readings.empty.heading": "No readings yet",
  "readings.empty.action": "Go to Today",
  "readings.logReading": "Log reading",
  "readings.loadError": "Couldn't read your readings. Try again.",
  "readings.loading": "Loading your readings...",
  "readings.retry": "Try again",
  "readings.metrics": "Choose a measurement",
  "readings.showAll": "Show all {count}",
  "readings.showFewer": "Show fewer",
} as const;

export type K = keyof typeof en;
