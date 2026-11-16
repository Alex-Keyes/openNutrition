# openNutrition on the iPhone (TestFlight, App Store)

The iPhone app lives in `mobile/`. It is a Capacitor 8 shell around **your own openNutrition
server**, built and shipped the way openGym's iPhone app is: compiled unsigned on a GitHub macOS
runner, signed on the release machine with `rcodesign` (no Mac), uploaded through the App Store
Connect API.

## How the app works

openNutrition is a Next.js app with its own API routes, sessions and database, so its pages cannot
be exported into a static bundle that runs on the phone. The app therefore does what Home Assistant,
Nextcloud or Jellyfin do for self-hosted servers:

1. **First start: the server picker** (`mobile/shell`, bundled in the app, works offline). The person
   types their server's address (`food.example.org`, or `192.168.1.20:3000` at home). The shell
   checks `GET /api/v1/health` answers `{ ok: true, app: "openNutrition" }` (servers from before
   that field: the web manifest's name), saves the origin in the app (`OnServerPlugin`,
   UserDefaults) and opens it.
2. **Then the person's own server**, in the app's web view, with the normal sign-in (password; see
   *Passkeys*). Every later start is a short hop from the shell to the saved server.
3. **Server not answering** (no VPN, server down): Capacitor's `errorPath` shows the shell's offline
   screen with *Try again* and *Use another server*, instead of a blank page.
4. Settings → **iPhone app** (only shown inside the app) shows the server and the app version, and
   *Use another server* goes back to the picker.

Only the saved server's origin runs inside the app (`OnServerPlugin.shouldOverrideLoad`); any other
web address opens in Safari, so no other site ever has the native plugins in reach. Plain `http://`
is accepted for local addresses only (Info.plist `NSAllowsLocalNetworking`); the internet is HTTPS.

The server's pages reach the native side through the bridge Capacitor injects
(`src/lib/client/native.ts`, no Capacitor package in the server's bundle). Outside the app all of it
does nothing, so the web app and PWA are unchanged.

### What the app adds over the website (App Review 4.2, "minimum functionality")

| Native feature | Where |
|---|---|
| **Native barcode scanner** (Google ML Kit, `@capacitor-mlkit/barcode-scanning`): full-screen camera, faster and more reliable than the web scanner, with a haptic on a hit | `BarcodeScanner.tsx` → `lib/client/nativeScan.ts` |
| **Apple Health**: the day's energy, protein, carbohydrates, fat, saturated fat, sugar, fibre, sodium, caffeine and water written as dietary samples (one per value and day, replaced when the day changes, removed when it is emptied; nothing read). Behind a switch, off by default | `OnHealthPlugin.swift`, `lib/client/appleHealth.ts`, Settings → iPhone app |
| **Supplement dose reminders as local notifications** at the planned times (web push does not exist in a web view): one per time and weekday, naming what is due, rebuilt from the stack whenever it loads | `lib/client/nativeReminders.ts`, Settings → Notifications → *Remind me of doses* |
| **Haptics** (Taptic Engine) on swipes, pull to refresh and a found barcode | `lib/client/haptics.ts` |
| **Server picker + offline screen** bundled in the app, in six languages | `mobile/shell` |

What does **not** work in the app (and why):

- **Passkeys.** A web view may only use passkeys for domains in the app's own Associated Domains
  entitlement, and a self-hosted server is never one of them. The app hides passkeys and signs in
  with the password. A passkey-only account needs a password first (Settings → Account, in a
  browser). If you want passkeys for *your* server later: add `webcredentials:<your host>` to the
  App ID and `App.entitlements`, and serve `/.well-known/apple-app-site-association` there with
  `<TEAMID>.ch.duartesantos.opennutrition` under `webcredentials.apps`.
- **Offline diary.** WKWebView only runs service workers for App-Bound Domains (fixed at build
  time), so the app has no offline cache of the diary; when the server is away the offline screen
  shows. The PWA keeps its offline mode.
- **Web push** (water, weigh-in, protein, weekly reminders) does not reach a web view. Supplement
  doses are local notifications (above); the other reminders stay a browser/PWA feature for now.
- **Voice input** for "Describe your meal" (no Web Speech API in WKWebView); typing works.
- **A sign-in proxy on another host** (Authelia, Cloudflare Access) opens in Safari, not in the app.
  Put openNutrition behind its own sign-in, or a VPN.

## Layout

```
mobile/
  package.json, package-lock.json   Capacitor 8.5.3 + plugins, esbuild (separate from the server's deps)
  capacitor.config.json             appId ch.duartesantos.opennutrition, webDir www, errorPath offline.html
  shell/                            the picker: index.html, style.css, main.ts (DOM), server.ts (logic, tested)
  www/                              built by `npm run build:shell` (git-ignored)
  assets/icon.svg                   the logo (the kiwi), written by assets/logo/build.mjs
  scripts/build-shell.mjs           shell → www (esbuild)
  scripts/build-app-icons.mjs       icon.svg → AppIcon (1024), launch screen, shell logo (needs root npm ci for sharp)
  scripts/finish-ipa.sh             sign the CI's unsigned IPA on Linux (rcodesign)
  ios/App/                          the Xcode project (CocoaPods): MainViewController, OnServerPlugin,
                                    OnHealthPlugin, Info.plist, App.entitlements (HealthKit), PrivacyInfo.xcprivacy
.github/workflows/ios.yml           macOS runner: simulator build + launch check, unsigned App Store IPA
```

Build it locally (Linux is fine up to `cap sync`; it skips `pod install`):

```sh
cd mobile && npm ci && npm run build:mobile
```

Tests: `tests/unit/mobile-shell.test.ts` (addresses, health answers, the picker's six languages),
`tests/unit/native-app.test.ts` (bridge, Apple Health values and writes, dose reminders, scanner
formats), `tests/integration/iphone-app.test.ts` (a real server's health answer and a real diary
day as Apple Health values).

## Requirements the build meets

- Xcode 26 (`macos-26` runner), iOS 15.5 and up (ML Kit's minimum), **iPhone only**
  (`TARGETED_DEVICE_FAMILY = 1`: no iPad screenshots needed), portrait.
- Privacy manifest (`PrivacyInfo.xcprivacy`): no tracking, no data collected; UserDefaults (CA92.1)
  for the server address.
- `ITSAppUsesNonExemptEncryption = NO` (HTTPS only, no own cryptography).
- Usage strings: camera (barcode, meal and label photos), local network (a server at home), Health
  write (`NSHealthUpdateUsageDescription`). No Health read, no location, no tracking prompt.
- Account deletion is in the app (Settings → Account → Delete account), as Guideline 5.1.1(v) asks.

## Owner steps, once

The Apple Developer account, the Apple Distribution certificate (`dist.p12`) and the App Store
Connect API key already exist for openGym (`/root/.config/opengym/`); one certificate signs every
app of the team. What is new is per app:

1. **App ID** (developer.apple.com → Certificates, Identifiers & Profiles → Identifiers → +, App IDs,
   App): description "openNutrition", explicit bundle id **`ch.duartesantos.opennutrition`**,
   capability **HealthKit** ticked (nothing else). If Apple says the id is taken (it happened to
   `ch.duartesantos.opengym`: any Xcode build of public code reserves it for that team), pick
   `ch.opennutrition.app` and change `appId` in `mobile/capacitor.config.json`,
   `PRODUCT_BUNDLE_IDENTIFIER` (both configurations) in `mobile/ios/App/App.xcodeproj/project.pbxproj`
   and the bundle id in `.github/workflows/ios.yml`.
2. **Provisioning profile**: Profiles → + → App Store Connect (Distribution) → the App ID above →
   the existing Apple Distribution certificate → name it `openNutrition_AppStore` → download
   `openNutrition_AppStore.mobileprovision` into `/root/.config/opengym/` (next to the rest, never in
   a repo).
3. **App record** in App Store Connect → Apps → + → New App: platform iOS, name
   "openNutrition" (if taken as a store name, e.g. "openNutrition: Food Tracker"; the home screen
   still says openNutrition), primary language English, bundle id from step 1, SKU `opennutrition`,
   full access. Note the **Apple ID** of the app (App Information → General): the upload needs it.
4. **App Information**: category Health & Fitness (secondary: Food & Drink), age rating
   questionnaire all "None" → 4+, content rights "does not contain third-party content" (food data
   comes from the user's own server).
5. **App Privacy** → Get Started → **"No, we do not collect data from this app"**, *as long as* the
   only servers are ones the users run themselves: the diary, the e-mail address and the photos go to
   the user's server, never to the developer, and nothing goes to third parties. Privacy policy URL:
   `https://<your server>/privacy` works (every server has the page) or the project site. **If you
   ever run a public server for other people** (a hosted instance, also a demo for App Review that
   strangers use), this changes: then declare Contact Info (email), Health & Fitness, User Content
   (photos) and Identifiers (user id), all "linked to the user", "app functionality", no tracking.
6. **TestFlight internal group**: TestFlight → Internal Testing → + → group "Team", add yourself
   (and anyone on the team). Internal builds need **no review**; a build appears for them as soon as
   Apple has processed it and the export compliance question is answered (it is, via Info.plist).
   An external/public group needs Beta App Review (see step 7).
7. **For external TestFlight and the App Store** (not needed for internal testing): a **demo server
   and account** for the reviewer, since the app does nothing without a server. E.g. a small public
   instance with `REGISTRATION_OPEN=false` and one account with a few days logged. App Review notes,
   in plain words:
   > openNutrition is a client for a self-hosted server (like Nextcloud or Home Assistant). On the
   > first screen enter `<demo host>`, then sign in with `<email>` / `<password>`. Native features:
   > barcode scanner (Track → Scan), Apple Health (Settings → iPhone app → Apple Health, writes
   > dietary energy and macros, reads nothing), supplement reminders as local notifications
   > (Supplements → Remind me of doses), account deletion in Settings → Account.

   Lessons from openGym's reviews: no price words ("free") in the subtitle, and no "Not now" on a
   screen in front of a system permission dialog (the app asks for Health, camera and notifications
   only when the person flips the switch or taps Scan, so it has no such screens).

## Every build (release machine, pve)

Bump `MARKETING_VERSION` (= `mobile/package.json` version) and always `CURRENT_PROJECT_VERSION`
(the build number; App Store Connect refuses one it has seen) in
`mobile/ios/App/App.xcodeproj/project.pbxproj`, both configurations. Then:

1. **Compile (CI).** Push to `main` or `ios-shell` with a change under `mobile/`, or run the `iOS`
   workflow by hand (Actions → iOS → Run workflow). It builds for the simulator, starts the app once
   (the shell must reach `OnServer`), archives for devices unsigned and uploads `ios-unsigned-ipa`.
   macOS minutes count ten times on a private repository, so it runs only for `mobile/` changes.
   ```sh
   gh run list -R DuarteSantos8/openNutrition -w iOS -L 3
   gh run download <run-id> -R DuarteSantos8/openNutrition -n ios-unsigned-ipa -D /mnt/backup-hdd/build-cache/on-ipa
   ```
2. **Sign** from a checkout at the same commit (the script refuses another commit or a version that
   differs from `mobile/package.json`):
   ```sh
   K=/root/.config/opengym
   TMPDIR=/mnt/backup-hdd/build-cache RCODESIGN=/mnt/backup-hdd/build-cache/tools/rcodesign \
     mobile/scripts/finish-ipa.sh /mnt/backup-hdd/build-cache/on-ipa/App-unsigned.ipa \
     $K/dist.p12 $K/dist.pass $K/openNutrition_AppStore.mobileprovision
   #  → openNutrition-<version>.ipa, entitlements from the profile (HealthKit, team)
   ```
   (File names as openGym keeps them; the `.p12` must be exported with `openssl pkcs12 -legacy`
   for rcodesign.)
3. **Upload** through the App Store Connect API (Build Uploads; no Mac, no Transporter, which
   refuses to run on Linux). openGym's script is generic, it takes the app's Apple ID:
   ```sh
   node /root/homelab/scripts/asc/upload-build.mjs <openNutrition Apple ID> openNutrition-0.1.0.ipa 0.1.0 1
   ```
   It creates the build upload, sends the parts, confirms with the MD5 and polls until Apple has it.
   The build shows up in TestFlight after processing (about 10 to 30 minutes), for the internal
   group at once.

## Later

- Associated Domains for the owner's own server, so passkeys work there (see *Passkeys*).
- Local notifications for the water, weigh-in and protein reminders too, from the same settings
  (Settings → Notifications). Quiet hours only hold back web push today; local notifications would need the same window.
- A Home Screen widget (today's rings) through an App Group, like openGym's.
