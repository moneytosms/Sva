export type BloodPointer = { id: "pol-blood" | "eraktkosh" | "pol-blood-report"; url: string; accessed: string };

// Pol-Blood: keralapolice.gov.in/pol-blood is the official Kerala Police page for the service (read on the
// live site; it describes Pol-Blood inside the Pol-App and has no stable deep link into the app).
// eRaktKosh: the public stock availability page (titled "Stock Availability") on the MoHFW portal.
// The report address is the one Kerala Police gives for blood-donation scams (docs/research/civic-health-features.md).
export const BLOOD_POINTERS: readonly BloodPointer[] = [
  { id: "pol-blood", url: "https://keralapolice.gov.in/pol-blood", accessed: "2026-12-10" },
  { id: "eraktkosh", url: "https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/stockAvailability.cnt", accessed: "2026-12-10" },
  { id: "pol-blood-report", url: "mailto:polblood.pol@kerala.gov.in", accessed: "2026-12-10" },
];
