# components/voice-mode

Full-screen voice surface for Ayu. `VoiceModeToggle` is mounted once in the shell header; `VoiceMode` is the overlay.

## Boundaries
- No record writes here. Writes happen in agent tools, after the person taps Yes or No on a confirm card.
- Urgent and SOS words are checked before any agent turn and show only `UrgentHelp`.
- The mode is the `?voice=1` query parameter. No `localStorage` (the privacy gate forbids it).
- `stub.ts` mirrors the `lib/agent` names and event shapes. Delete it when `lib/agent` is wired.
- Card union is open: built-in views in `AgentCardView`, others through `registerCardView(kind, Component)` from `cardViews.ts`, registered in `extra/index.ts`. Read card fields defensively.

## Test
`npm run build`, serve `out/`, then `E2E_BASE_URL=http://localhost:<port> npx playwright test e2e/voice-mode.spec.ts`.
