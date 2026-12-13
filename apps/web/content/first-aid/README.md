# Reviewed first-aid content

Intentionally empty. Agents must not write, paraphrase or translate steps, grant approvals, or treat urgent-phrase review as clinical review.

1. A human editor prepares a separately versioned record per locale matching `FirstAidSequence` in `lib/emergency/firstAid.ts`. Record the scenario, ID, version, exact locale and source titles, HTTPS URLs and licences. Confirm reuse rights.
2. Obtain clinical review of the exact text and version. Malayalam and Hindi also require a fluent human review of that version. Retain the review evidence with the change. Record reviewer roles, ISO dates and explicit approval only after real sign-off. Any edit requires a new version and fresh review.
3. Only after sign-off, import the reviewed record into `index.ts`. In that reviewed change replace the empty-content assertion in `tests/first-aid-gate.test.ts` with a check that each record, in isolation, passes `approvedSequence` in its own locale. Keep the rejection tests and check placement below the 112 call link. Do not enable fainting content for unrelated emergencies.
