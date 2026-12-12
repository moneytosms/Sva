# Sva on iPhone

Sva has no paid Apple Developer account. There are two ways onto an iPhone: the Home Screen web app from Safari (anywhere, no expiry), and the Sva iOS app in `apps/mobile/ios`, installed from the lead's Mac with a free Xcode Personal Team (expires after 7 days). Decisions: `docs/adr/0003-ios-distribution.md`, `docs/adr/0017-committed-ios-app.md`. Background and sources: `docs/research/ios-distribution.md`.

## 1. Main path: add Sva to the Home Screen

Needs an iPhone on iOS 16.4 or later. No Apple account, no expiry.

1. Open Safari (not the browser inside WhatsApp, Instagram or Gmail) and go to `https://sva.centralindia.cloudapp.azure.com`.
2. Open `/install` for the same steps in the app.
3. Tap Share, then Add to Home Screen. If you see Open as Web App, keep it on. Tap Add. On iOS 27 Safari's compact bar, Share is inside the menu button (three lines) next to the address, and Add to Home Screen is under View More in the share sheet.
4. Close Safari. Open Sva from the new icon on the Home Screen.
5. Set up your profile inside this Home Screen app. Use it from the icon from now on. The first launch can show a blank white screen for several seconds while Sva loads; wait for it.

Things to know:

- **Separate storage.** The Home Screen app keeps its own data, apart from Safari. Anything entered in Safari before installing does not appear in the app. Install first, then add records.
- **Keeping data.** Safari can clear website data after 7 days without use. The Home Screen app is exempt. Sva also asks iOS to keep its storage (`navigator.storage.persist()`); `/install` shows whether iOS agreed. iOS can still clear data when the phone is very low on space.
- **Microphone.** iOS asks for microphone permission the first time you tap the mic. In Home Screen apps iOS sometimes asks again after the app is reopened, and some iOS 26 versions have reported the mic failing after a relaunch. Tap Allow each time. If the mic keeps failing, install the iOS app (section 2), which keeps the permission.
- **Notifications.** Work only in the Home Screen app, not in Safari, on iOS 16.4 or later. Turn them on from Sva Settings with a tap; iOS will not show the prompt any other way. Manage them later in iPhone Settings, Notifications, Sva. A reported iOS 26 bug can stop saving after notifications are turned on: after enabling them, add a test record and check it is still there after reopening.
- **No closed-app alarms.** A web app cannot run timers in the background. Reminders while Sva is closed arrive only as notifications from the server.

## 2. The Sva iOS app (free Personal Team)

The project is committed in `apps/mobile/ios` (bundle ID `in.sva.app`, Sva icon and launch screen). Install it when the tester can bring the iPhone to the lead's Mac. Needs Xcode, a cable for the first install, and the lead's free Apple ID signed into Xcode on the Mac (Xcode, Settings, Accounts). Nothing is signed in on the tester's phone, and the tester never gives their Apple ID.

Limits of a free Personal Team:

- The app stops opening **7 days** after install. Reinstall from the Mac before then. Data stays if the app is not deleted.
- At most **3 devices** registered and **3 apps** per device, both expiring after 7 days.
- At most **10 App IDs** per 7 days. Changing the bundle ID uses one.
- **No APNs push.** Push Notifications and Associated Domains are not available. Local reminders scheduled on the phone still work while the build is valid.
- The Mac is needed for every reinstall: by cable, or over the same Wi-Fi after Connect via network is turned on in Xcode, Devices.

Steps (on the Mac, from the repo):

1. Build the static app against the production API: `cd apps/web && npm ci && NEXT_PUBLIC_SVA_API_ORIGIN=https://sva.centralindia.cloudapp.azure.com npm run build`.
2. Copy it into the iOS project: `cd ../mobile && npm ci && SVA_API_ORIGIN=https://sva.centralindia.cloudapp.azure.com npm run sync:ios`.
3. `npx cap open ios`. In Xcode, select the App target, Signing & Capabilities, Team = the lead's Personal Team. If Xcode says `in.sva.app` is taken, change the bundle ID to something unique (for example `in.sva.app.<lead>`). Do not commit the team or bundle ID change.
4. Connect the iPhone by cable and tap Trust on the phone. On the phone turn on Settings, Privacy & Security, Developer Mode, restart, and confirm. The option appears only after the phone has been connected to Xcode once.
5. Choose the iPhone as the run destination and press Run.
6. On the phone: Settings, General, VPN & Device Management, trust the lead's developer profile. Open Sva.
7. Repeat step 5 within 7 days to keep it working.

To check a build without a phone, run it in the iOS Simulator: choose an iPhone simulator in step 5 (no signing needed), or `xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build`.

Server features (Ask Ayu's server answers and voice, transcription, document reading) need the edge to allow the app's origin `capacitor://localhost` (ADR 0017). Until that is deployed, records, reminders, SOS and the emergency card work, and server calls fail.

Do not set `server.url` or `allowNavigation` in the Capacitor config; the app runs from the bundled files, as on Android.

Skipped: AltStore, SideStore and Sideloadly. They have the same free-account limits, need a third-party signing server, and their refresh has broken on iOS 26.

## 3. Later: paid Apple Developer Program

USD 99 per year. Gives TestFlight for outside testers, App Store release, APNs push and builds that last a year. Revisit if iPhone becomes a main target.

## Checklist before a demo

Run at least two days before, on the demo iPhone and its exact iOS version, inside the Home Screen app. Record results in `docs/validation.md`.

1. Install from Safari, open from the icon, complete onboarding with a synthetic profile.
2. Note what `/install` shows for storage.
3. Ask Ayu "What is due today?" by voice; check caption and audio.
4. Record a 5 second synthetic consultation; check the transcript.
5. Force-quit, reopen, ask Ayu again by voice. Note any repeat prompt or failure.
6. Check the profile and records are still there after reopening.
7. If notifications are on: receive a test notification, then add a record and check it saved.
