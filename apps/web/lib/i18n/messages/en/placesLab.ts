export const en = {
  "placesLab.title": "Diagnostic labs",
  "placesLab.external": "Opens an official website",
  "placesLab.search": "Search NABL accredited labs (official)",
  "placesLab.unknown": "Accreditation not checked by Sva. Check on the NABL website.",
  "placesLab.expired": "NABL certificate {certificate} expired on {date} per our last check. Check the NABL website.",
  "placesLab.valid": "NABL certificate {certificate}, valid until {date}.",
  "placesLab.scope": "Check the scope for your test on the NABL website.",
  "placesLab.call": "Call ahead to confirm the test you need is offered.",
} as const;

export type K = keyof typeof en;
