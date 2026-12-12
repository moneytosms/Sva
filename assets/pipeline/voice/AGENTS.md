# Voice pipeline (pre-rendered phrases)

Purpose: render Ayu's fixed daily phrases once, with pinned Piper voices, into `apps/web/public/audio/phrases/*.m4a` and `apps/web/lib/voice/phrases.manifest.json`.

Command: `bash assets/pipeline/voice/render.sh` (Docker; network for pip and first-run voice downloads). Voice files are cached in `.cache/` (git-ignored) and checked against `configSha256` and `sha256` in `apps/web/lib/voice/phrases.json`.

Add a phrase: add an entry to `phrases.json` for each locale, with `review.fluentReview: "pending"` for new ml-IN and hi-IN text, then re-run the command. `tests/phrases.test.ts` fails if text and audio drift.

Bump a voice: change `voice`, `revision`, `sha256`, `configSha256` and `license` in `phrases.json` together, re-render, and update `docs/voice-licences.md`.

Licence rules: the Hindi voice dataset is CC BY-NC-SA 4.0, so non-commercial only; the Malayalam dataset terms are unverified, so confirm them before any commercial use. Keep the attribution line and licence notes. The fixed urgent 112 message (the exact `today.urgent.message` text in `en`, `ml` and `hi`) MAY be pre-rendered so it can play with no network (#270). Never pre-render medical advice, medicine names, doses, readbacks or answers; those stay dynamic.
