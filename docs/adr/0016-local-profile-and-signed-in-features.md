---
status: accepted
date: 2026-12-11
---

# One private local profile; other people need an account

Sva on a device holds one person: the one who uses the phone. That profile is named at onboarding, works fully without an account and stays on the device (ADR 0004). Anything that involves another person or the server needs sign-in: dependants, the family circle and caregivers (care links, ADR 0005), shared summaries, caregiver nudges, SOS alerts to the circle, Web Push, Telegram, the blood donor circle and requests, emergency card sync and admin. Signed out, those features are hidden, not shown as locked; a gated link opened directly shows a sign-in card that returns to the same link.

## Dependants

A person without their own phone is a dependant of a signed-in account (a son, a daughter or a home nurse). The dependant's records stay in IndexedDB on the managing device; the server holds only the subject registration with `ownerUserId` set to the manager. Others see the dependant through care links. Signing out hides dependants on that device without deleting them; another account on the same device never sees them. This is hiding, not encryption, and the UI does not claim otherwise. The profile switcher is shown only to a signed-in account that manages a dependant.

Existing installs with several local profiles keep every record: the "Self" profile (else the oldest) stays local and the rest become unclaimed dependants, claimed by the first account that signs in.

## Relationship labels

`subjects.relation` (set by the owner for a dependant) and `care_links.relation` (set by the owner when inviting) are nullable free text, at most 40 characters, never translated. They let the circle show "Mother" or "Nurse" next to a name.

## Future scope (milestone M7)

Paid tiers and payments, encrypted record sync to object storage (the change log in ADR 0004), dependant handover between managers and server-sent SOS SMS. None is built now; record sync stays local.

## Considered options

- **Several local profiles without an account (the 1.0 onboarding "Who is this for?")**: rejected; it gave sign-in no clear purpose and mixed other people's records into a private device.
- **Clerk for auth**: rejected. Clerk states it offers no regional data residency (infrastructure in the US, no India region), which works against the DPDP posture; its Next.js docs centre on middleware and server components that ADR 0002 rules out, with no documented static export or Capacitor support; and it adds a vendor for what Better Auth already does. Sources: clerk.com/security, clerk.com/docs/guides/development/rendering-modes.
- **Paywall now**: deferred to M7; there is no payment provider and spending needs the lead's approval.
