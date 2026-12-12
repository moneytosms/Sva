---
status: accepted
date: 2026-12-12
---

# Commit a Capacitor iOS app for free Personal Team installs

Amends ADR 0003. The lead approved a native iPhone build next to the Android one, so a tester can get the iPhone app without the paid Apple Developer Program. `apps/mobile/ios/` is now in git: Capacitor 9 with Swift Package Manager, bundle ID `in.sva.app`, the Sva icon and launch screen, and microphone and camera usage texts. It runs from the same bundled `apps/web` build as Android.

The lead installs it from their Mac with Xcode and a free Personal Team. The signing team, Apple ID and provisioning profiles stay out of git. The Home Screen web app (ADR 0003) is still the path when the tester cannot come to the Mac.

## Consequences

- Free provisioning: the app stops opening 7 days after install and is reinstalled from the Mac; at most 3 devices and 3 apps; no APNs remote push. Local reminders work while the build is valid.
- Microphone permission is kept per app, unlike the Home Screen web app, where iOS asks again after a relaunch.
- Both native apps call the API from a different origin (`capacitor://localhost` on iOS, `https://localhost` on Android). Server features need CORS at the edge for those origins; until that is deployed, the apps' local features work and server calls fail. Capacitor's native HTTP was rejected: it decodes `audio/wav` replies as text and ignores abort signals.
- No iOS CI: macOS runners are billed. The iOS build is checked on the lead's Mac (`docs/ios.md`).
