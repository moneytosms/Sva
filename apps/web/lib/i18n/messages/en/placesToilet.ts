export const en = {
  "placesToilet.title": "Public toilets",
  "placesToilet.entrance": "Step-free entrance",
  "placesToilet.parking": "Accessible parking",
  "placesToilet.seating": "Accessible seating",
  "placesToilet.toilet": "Accessible toilet",
  "placesToilet.yes": "Yes",
  "placesToilet.no": "No",
  "placesToilet.unknown": "Not known",
  "placesToilet.checked": "checked {date}",
  "placesToilet.noReport": "Cleanliness unknown",
  "placesToilet.report": "Cleanliness reported on {date} by {source}",
  "placesToilet.call": "Access not fully known. Call {phone} before you go.",
  "placesToilet.search": "Search public toilets on Google Maps",
} as const;

export type K = keyof typeof en;
