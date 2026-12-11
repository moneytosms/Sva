export const en = {
  "showcase.title": "Showcase kit (synthetic data)",
  "showcase.description": "Load two fictional profiles to rehearse consultations, daily care, and the emergency card.",
  "showcase.useRehearsalAccount": "Sign in as {email} on the rehearsal server to load both profiles.",
  "showcase.openAccount": "Open account settings",
  "showcase.checkingAccount": "Checking the rehearsal account…",
  "showcase.load": "Load showcase profiles",
  "showcase.confirmation": "Add Ammachi and Priya with fictional records on this device, then open Ammachi’s Today page. Existing profiles and records are kept.",
  "showcase.confirm": "Add profiles and open Today",
  "showcase.cancel": "Cancel",
  "showcase.loadingButton": "Loading showcase profiles…",
  "showcase.loadingStatus": "Adding synthetic records to this device.",
  "showcase.ready": "Ammachi and Priya are ready. Opening Today.",
  "showcase.failed": "The showcase kit did not finish loading. Try again to resume.",
  "showcase.interrupted": "The active profile changed. Load the showcase kit again when ready.",
  "showcase.storageUnavailable": "Device storage is unavailable. Reopen Sva and try again.",
} as const;

export type K = keyof typeof en;
