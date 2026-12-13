# apps/mobile

Capacitor 9 Android and iOS shells (package and bundle ID `in.sva.app`) around the static web UI in `apps/web/out` (ADR 0002, ADR 0017). No UI code lives here.

## Flow

`apps/web` build (`out/`) -> `npm run stage` (copy to `www/`, drop `sw.js`, inject CSP meta into every HTML file) -> `cap sync android` or `cap sync ios`.

```sh
cd apps/web && NEXT_PUBLIC_SVA_API_ORIGIN=https://<api-origin> npm run build
cd ../mobile && SVA_API_ORIGIN=https://<api-origin> npm run sync      # or sync:ios
```

Both origins must be the same HTTPS origin. `stage` fails for a missing `out/` or a non-HTTPS origin.

## Rules

- Node 24 or newer (Capacitor 9 CLI).
- The APK bundles files. Never set `server.url`, `allowNavigation` or cleartext in `capacitor.config.ts`.
- The package name `in.sva.app` is permanent after the first install.
- Never commit `www/`, `android/local.properties`, `*.jks`, `*.keystore` or build output. In `ios/`, never commit a signing team (`DEVELOPMENT_TEAM`), a changed bundle ID, provisioning profiles or `App/App/public` (ignored by `ios/.gitignore`).
- The iOS app icon and launch screen are generated from `apps/web/public/icons/icon-512.png` and the Android splash; regenerate both if the icon changes.
- Do not enable `CapacitorHttp`: it decodes `audio/wav` replies as text and ignores abort signals. Native API calls rely on CORS at the edge for `capacitor://localhost` and `https://localhost`.
- `android:allowBackup="false"` and cleartext off stay in `AndroidManifest.xml`: records live in the WebView's IndexedDB and must not reach Google backup.
- The CSP in `scripts/stage-web.mjs` must stay in sync with `deploy/Caddyfile` (plus the API origin in `connect-src`).
- Capacitor packages must have the same pinned versions here and in `apps/web`.
- Native camera, share and notify seams live in `apps/web/lib/platform/*.native.ts`, loaded by dynamic import only inside `isNative()`; the web bundle must never import the plugins statically.
- Temp share files go to `Directory.Cache` and are deleted in `finally`; the APK needs no extra Android permissions for them.
- Plugin versions (camera, share, filesystem, haptics) must stay identical in `apps/web` and `apps/mobile`.
- `capacitor.config.ts` needs `typescript` installed here, or `cap` cannot read it.
- Service worker is not registered in the app (`isNative()` guard in `OfflineShellStatus`).

## Commands

- `npm ci && npm test` (stage script tests)
- `npm run sync` (stage then `cap sync android`); `npm run sync:ios` (stage then `cap sync ios`)
- `xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build` (Mac with Xcode; no iOS CI, macOS runners are billed). Installing on a phone: `docs/ios.md`.
- `cd android && ./gradlew assembleDebug` (needs JDK and Android SDK; CI builds it)

## Release

Tag `vMAJOR.MINOR.PATCH` runs `.github/workflows/android.yml`: `scripts/version.mjs` maps the tag to `versionName`/`versionCode` (Gradle `-P` properties, defaults `0.0.0-dev`/`1`), `assembleRelease`, then `zipalign` and `apksigner` in the workflow (signing never touches Gradle), draft GitHub Release with `.sha256`. PRs build an unsigned debug APK with no secrets. JDK 21, Node 24. Agents never hold the keystore or publish; see `docs/android-release.md`.

The home-screen widget opens only in.sva.app://open/{talk,record,sos}; keep its labels generic and actions navigation-only.

- SvaSpeechPlugin is an unregistered, fail-closed boundary for #292. Do not register it or add engine dependencies until ADR 0018 approves specific redistributable pins and an Android adapter; asset presence alone is not readiness.
