# components/voice-mode

Full-screen voice surface for Ayu. The shell opens it through `openVoiceMode` and mounts `VoiceModeHost` (`VoiceModeToggle.tsx`); `VoiceMode` is the overlay.

## Boundaries
- No record writes here. Writes happen in agent tools, after the person taps Yes or No on a confirm card.
- Urgent and SOS words are checked before any agent turn and show only `UrgentHelp`.
- The mode is the `?voice=1` query parameter. No `localStorage` (the privacy gate forbids it).
- The turn loop is `lib/agent`. A navigate card only records the path; the screen opens after the reply is spoken, or after 4 s without speech.
- A `proposal` card mounts `VerifyCard` and stays mounted across turns until another card replaces it, so spoken answers reach it.
- Card union is open: built-in views in `AgentCardView`, others through `registerCardView(kind, Component)` from `cardViews.ts`, registered in `extra/index.ts`. Read card fields defensively.

## Hands-free loop
- Listening starts on entry and again after Ayu stops. It stops on pause, typing, urgent words, an app-hidden event, leaving, a mic fault or 2 silent turns. Never add a path that records in the background.
- `VerifyCard` announces its own speech with the `sva:verify-speaking` window event, so the loop does not listen over it.

## Sarvam offer
- When the server reports Sarvam and the profile lacks `short_stt` or `playback`, `SarvamConsent` replaces the screen before anything listens or speaks. Grants go through `grant()` in `lib/consent/grants.ts`; `consultation_stt` belongs to the visit flow. "Not now" lasts until reload.

## Test
`npm run build`, `node scripts/serve-static.mjs <port>`, then `E2E_BASE_URL=http://localhost:<port> npx playwright test e2e/voice-mode.spec.ts`.
