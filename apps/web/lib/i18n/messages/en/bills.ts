export const en = {
  "bills.title": "Bill details",
  "bills.suggested": "Suggested from photo text. Check every field before confirming.",
  "bills.amount": "Amount (₹)",
  "bills.date": "Bill date",
  "bills.facility": "Hospital, clinic or pharmacy",
  "bills.payer": "Who paid?",
  "bills.self": "Self",
  "bills.insurance": "Insurance",
  "bills.scheme": "Scheme",
  "bills.confirm": "Confirm bill",
  "bills.confirmed": "Bill confirmed.",
  "bills.error": "Couldn't save the bill. Please try again.",
  "bills.loadError": "Couldn't load bills. Please try again.",
  "bills.totals": "Yearly bill totals",
  "bills.empty": "No confirmed bills yet.",
  "bills.total": "Total",
  "bills.exportLabel": "Confirmed bills",
} as const;

export type K = keyof typeof en;
