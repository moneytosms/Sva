---
status: accepted
date: 2026-12-10
---

# Safety rules: what 1.0 loosens and what stays fixed

Fixed: no diagnosis, no prescribing, no dose or frequency changes, no catch-up advice, verification against a prescription or clinician before any medication becomes active, consent before recording, no claim of emergency monitoring, Sva never replaces calling 112.

Allowed in 1.0:
- **LLM-assisted proposals** (extraction, OCR clean-up) that land as unverified proposals with evidence (ADR 0008).
- **Readings shown as charts against the user's own entries**, with no "high/normal" labels, no targets unless a verified care plan states one, and no interpretation.
- **Caregivers see adherence and the shared summary** with the patient's consent (ADR 0005).
- **Cited reference guides** (schemes, blood eligibility, scam warning signs, hospital checklists) answered only from a curated corpus with source and "last verified" date; Ayu refuses when the corpus has no answer.

Allowed later, each behind its own research ticket on sources and liability: general health information Q&A, and drug-interaction or duplicate-medicine warnings from a licensed drug database (warnings only, always "ask your doctor or pharmacist").

## Amendment (M6-AYU)

#270 keeps the rules above and adds an ordering and a model boundary.

- A model returns one validated intent or one evidence-backed proposal with bounded parameters. It never returns tool calls, executable names, generated URLs, shell or SQL, or an action chain.
- Application code resolves ids, authorises the operation, renders approved copy and asks for missing details. The same contracts hold with the model off.
- The urgent check runs first, the scope check second and routing third. An explicit urgent statement interrupts other work and shows the fixed 112 message before anything else.
