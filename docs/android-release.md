# Android release runbook (lead)

Testers install Sva as a sideloaded APK from a GitHub Release. This is not a Play Store release and must not be described as one. The workflow is `.github/workflows/android.yml`; agents never create the key, set secrets or publish releases.

## 1. One-time setup

### 1.1 Create the signing key

Do this once, on your own machine. The key signs every future update; if it is lost see section 5.

```sh
keytool -genkeypair -v -keystore sva-release.jks -alias sva \
  -keyalg RSA -keysize 4096 -validity 10000
```

- Choose a strong keystore password. Use the same value for the key password when asked (or note both).
- Store `sva-release.jks` and both passwords in two separate offline places (for example a password manager and an encrypted USB drive). Never put them in the repository, an issue, a chat or a PR.

### 1.2 Add GitHub secrets and variable

```sh
base64 -i sva-release.jks | pbcopy        # macOS; on Linux: base64 -w0 sva-release.jks
```

Repository Settings, Secrets and variables, Actions:

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `ANDROID_KEYSTORE_BASE64` | the base64 text copied above |
| Secret | `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| Secret | `ANDROID_KEY_ALIAS` | `sva` |
| Secret | `ANDROID_KEY_PASSWORD` | key password |
| Variable | `SVA_API_ORIGIN` | public HTTPS API origin, for example `https://api.example.org` (not a secret) |

Clear the clipboard afterwards. The release job prints the origin in its summary; a wrong origin ships a broken app, so check it.

### 1.3 Register with Android developer verification

In the Android Developer Console, register package `in.sva.app` as limited distribution (free, up to 50 devices) and add the signing certificate fingerprint. After the first signed build get it with:

```sh
apksigner verify --print-certs sva-1.0.0.apk
```

(`apksigner` is in `$ANDROID_HOME/build-tools/<version>/`.) Use the SHA-256 digest it prints.

## 2. Cut a release

1. Actions > Android > Run workflow. Branch: `main`. Enter `version`, e.g. `1.0.0` (`MAJOR.MINOR.PATCH`, no `v`).
2. Review the draft release it creates (tag `v<version>` on the dispatched commit), then publish it.

Version parts must each be below 100; anything else fails early. `versionCode = major*10000 + minor*100 + patch` (`1.2.3` is 10203), so it only grows with the version. Tag pushes and normal pushes trigger no release.

The `release` job builds, aligns, signs, verifies and creates a draft release with `sva-<version>.apk` and `sva-<version>.apk.sha256`. Open the draft, check the version, API origin in the run summary and checksum, then publish it. The job fails, producing nothing, if the branch is not `main`, the version is malformed, or any secret or `SVA_API_ORIGIN` is missing.

Pull requests that touch `apps/mobile` or `apps/web` run `build-debug` instead: unsigned debug APK as the `sva-debug` artifact (7 days), no secrets.

## 3. Testers: install

1. Download `sva-1.0.0.apk` and `sva-1.0.0.apk.sha256` from the release into one folder.
2. Check the file: `shasum -a 256 -c sva-1.0.0.apk.sha256` (Linux: `sha256sum -c ...`). It must print `OK`.
3. On the phone allow "Install unknown apps" for the browser or file manager used, then open the APK and install.
4. Early access build. Use synthetic or non-clinical data only.

## 4. Update rules

An update installs over the old app only if it uses the same key and a higher `versionCode`. Always release a higher tag than the last one; never reuse or lower a tag.

## 5. If the key is lost

Android refuses updates signed with a different key. Recovery: choose a new package name (change `appId` in `apps/mobile/capacitor.config.ts` and the Android project, with a ticket), create a new key, and ask testers to install the new app. Data does not carry over; testers must uninstall the old app and start fresh. This is why the key is backed up in two offline places.
