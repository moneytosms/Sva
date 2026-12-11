export const en = {
  "checklists.title": 'Hospital and claim checklists',
  "checklists.choose": 'Choose a checklist',
  "checklists.verified": 'Last verified: {date} · Version {version}',
  "checklists.ready": 'Ready for this visit',
  "checklists.wallet": 'In wallet ({count})',
  "checklists.add": 'Add to wallet',
  "checklists.sources": 'Sources',
  "checklists.loading": 'Checking your wallet',
  "checklists.error": 'Could not read your wallet. Try again.',
  "checklists.retry": 'Try again',
} as const;

export type K = keyof typeof en;
