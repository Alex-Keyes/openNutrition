<div align="center">

<p>
<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/logo/opennutrition-wordmark-light.png">
  <img src="assets/logo/opennutrition-wordmark-dark.png" width="360" alt="openNutrition">
</picture>
</p>

<p><b>Eat like you train.</b> An open-source tracker for food, supplements and body weight,<br>
on your phone or on your own server. The sister app of <a href="https://github.com/DuarteSantos8/openGym">openGym</a>.</p>

<a href="https://discord.gg/e62jY6fwVb"><img src="https://img.shields.io/badge/Discord-join-a3e635?logo=discord&logoColor=white&style=flat-square&labelColor=0c0e12&color=a3e635" alt="Discord"></a>
<a href="https://github.com/DuarteSantos8/openNutrition/stargazers"><img src="https://img.shields.io/github/stars/DuarteSantos8/openNutrition?logo=github&logoColor=white&label=stars&style=flat-square&labelColor=0c0e12&color=a3e635" alt="Stars"></a>
<a href="https://opennutrition.ch/app/"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fopennutrition.ch%2Fapp%2Fversion.json&query=%24.android.version&label=android&style=flat-square&labelColor=0c0e12&color=a3e635" alt="Android version"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-a3e635?style=flat-square&labelColor=0c0e12&color=a3e635" alt="AGPL-3.0"></a>

[Website](https://opennutrition.ch) · [Get the app](https://opennutrition.ch/#get) · [Docs](https://opennutrition.ch/docs) · [FAQ](https://opennutrition.ch/faq)

</div>

<p align="center">
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/today-light.png"><img src="docs/screenshots/today-dark.png" width="200" alt="Today: rings for energy, protein and carbs, the week, and what is left for the day"></picture>
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/track-light.png"><img src="docs/screenshots/track-dark.png" width="200" alt="Track sheet: food, scan, photo, supplement, and foods to eat again"></picture>
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/food-sheet-light.png"><img src="docs/screenshots/food-sheet-dark.png" width="200" alt="Logging a portion: stepper, quick amounts, kcal and macros"></picture>
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/checkin-light.png"><img src="docs/screenshots/checkin-dark.png" width="200" alt="Weekly check-in: what you burn, worked out from your own log and weigh-ins"></picture>
</p>
<p align="center">
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/calendar-light.png"><img src="docs/screenshots/calendar-dark.png" width="200" alt="Month calendar with a set of rings per day"></picture>
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/supplements-light.png"><img src="docs/screenshots/supplements-dark.png" width="200" alt="Supplements: due today, the stack, reminders"></picture>
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/sources-light.png"><img src="docs/screenshots/sources-dark.png" width="200" alt="Iron, good sources: your usual meals first, then foods rich in iron"></picture>
  <picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/stats-light.png"><img src="docs/screenshots/stats-dark.png" width="200" alt="Stats: logged days, streak, average, weight change and a year of goals"></picture>
</p>

> **Public beta since 5 December 2026.** In daily use, getting better every week. Things can still move
> around between versions; your diary is kept safe across updates. Not to be confused with an unrelated open
> food dataset project with a similar name.

## Get it

| | |
|---|---|
| **Android** | The APK from [opennutrition.ch](https://opennutrition.ch/#get). It updates itself from inside the app. |
| **Google Play beta** | Join [the tester group](https://groups.google.com/g/opengym-testers), then [become a tester](https://play.google.com/apps/testing/ch.duartesantos.opennutrition). |
| **iPhone** | The TestFlight beta, link on [opennutrition.ch](https://opennutrition.ch/#get). |
| **Your own server** | Docker Compose, see [Quick start](#quick-start-docker). Every phone and browser can then sync to it. |

The phone apps can run **on the phone only**: no server, no account, 13,600 foods built in. Or point them at
your own server. Same app either way.

## What it does

### Why people switch to it

| | MyFitnessPal | Cronometer | MacroFactor | **openNutrition** |
| --- | --- | --- | --- | --- |
| Barcode scanner | paid | free | paid app | **free** |
| Adaptive expenditure + weekly check-in | no | no | yes (paid) | **yes** |
| Vitamins and minerals report | partial | yes | yes (paid) | **yes, and says when data is missing** |
| AI meal photo | paid, cloud | paid, cloud | paid, cloud | **on your own server (Ollama)** |
| Import from other apps | | | | **MyFitnessPal, Cronometer, Lose It!, any CSV, with undo** |
| Plan a day from your own meals | paid (Premium+) | no | no | **yes, scaled to your target** |
| "Where do I get more iron?" | no | paid (Gold) | no | **yes, your foods first** |
| Body measurements + tape body fat | yes | yes | yes | **yes, with waist-to-height** |
| Calorie goals per meal | paid | – | – | **yes** |
| Supplements with schedules | no | via custom foods | no | **first-class** |
| Lifts next to the diet ("bench −4 % on this cut") | no | no | no (separate Workouts app, no link) | **yes, with openGym** |
| Protein meals counted per day | no | no | no | **yes, 0.4 g/kg each** |
| Ads, tracking, subscription | yes | ads/paid | paid | **none, self-hosted, AGPL** |

(Prices and paywalls as researched in October 2026; they change.)

### For people who take their numbers seriously

- **Pace in % of body weight**: "lose 0.5 % a week" instead of a fixed half kilo, so the pace slows down by
  itself as you get lighter. Kilos are still there if you prefer them.
- **Protein and fat in g per kg**: type 2.2 g/kg and 0.9 g/kg, carbs take the rest, and the weekly check-in
  recalculates the grams from your trend weight.
- **Your own week**: more or less than the base target per weekday (a refeed Saturday, lower weekdays). It
  tells you whether the week still adds up and balances it in one tap.
- **How your numbers are calculated**: one screen with every formula filled in with your own values, the
  measured burn next to the estimate, and the papers behind each rule. No black box.
- **Soft landing**: over the last stretch before your goal weight the pace eases off, so a diet does not end
  on a cliff. One switch turns it off.
- **Your day can start later**: set the day start anywhere from midnight to 06:00 and a snack at 1:30 at
  night still counts for the evening before. Made for late nights and shift work.
- **Reference values that fit you**: vitamins and minerals are compared by sex and age band, from 14 years
  on. Whoever picks "Other" chooses which set of values to calculate with.

### Better together with openGym

Link your [openGym](https://github.com/DuarteSantos8/openGym) account once (a pairing code, openGym is only
read) and the two apps start talking about the same person:

- **Strength on this diet**: the weekly check-in puts the best estimated one-rep max of your three most
  trained lifts (last two weeks against the three before) next to the energy maths, and says what it means:
  lifts slipping on a cut ("a slower pace usually protects strength", one tap to slow down), holding while the
  weight comes off, or climbing. No other app links strength to the diet; MacroFactor's two apps share only
  weight and measurements.
- **Protein meals**: Today shows a dot for every meal with at least 0.4 g of protein per kg of body weight,
  out of four, and on a lift day suggests having one soon after training.
- **Training days, timed**: "Push today, usually around 17:00" with a carbs-before hint, worked out from when you
  really train, and each session's rough cost ("62 min · about 400 kcal"), shown but never eaten back: the
  check-in already measures what you burn, training included, and says so.
- **Training-day targets** from openGym's plan, weigh-ins and the goal weight coming over by themselves, and
  "Link openGym" in the first-run checklist when openGym lives next door.
- **And the other way round**: Settings → Connected apps → **Link openGym** shows a code; type it into openGym
  (Settings → Integrations → Sister apps) and openGym reads your daily totals, protein meals and fasting window
  for its performance report, month story and Home card. Totals only, never a food name; revoke it any time.
  The openGym web app needs its address in `INTEGRATION_ORIGINS` (or `OPENGYM_URL`).
- **Your coach sees both**: the read-only coach link lists each day's sessions under the food and the same lift
  trends as the check-in.

### Logging, fast

- **One Track button** for food, scan, photo, supplements and drinks. "Eat again" logs your usual portion in
  one tap, "Repeat yesterday" in two, **pick several** foods and log them at once.
- **Describe your meal**: type or say "2 eggs, a banana and 200 g skyr", check the matches, log. No AI needed,
  it uses the same search as typing, so it is instant. Rice and pasta on a plate count as cooked.
- **Search that finds the everyday food**: "salmon" is not salmonberries, "chicken breast" is not fried and
  coated, duplicates show once, and what you log often rises to the top. Works in English, German, French,
  Italian, Spanish and Portuguese.
- **Barcode scanner** with the camera, local catalogue first, then Open Food Facts, with **Nutri-Score and NOVA**.
- **Label scanner**: photograph a nutrition table and the server's own AI fills in "Add a product".
- **AI meal photos** (optional): local Ollama or an OpenAI-compatible endpoint; you confirm everything.
- **Usually with**: the butter that always comes with your toast is offered in the meal, at your usual amount.
- **Most protein per kcal**: one chip sorts any search by protein density.
- **Quick entry from macros**: type protein, carbs and fat off a label, the energy is worked out.
- **Your own portions** ("my scoop is 32 g"), recipes with **import from a link** (schema.org) **or a pasted list**, saved meals,
  quick entries. New foods start at 100 g, because people who train weigh their food.
- An e2e test keeps the tap counts honest: search and log ≤ 6 taps, scan ≤ 4, quick entry ≤ 4, repeat ≤ 2.

### Coaching that does the maths

- **Weekly check-in with adaptive expenditure**: what you really burn, worked out from what you ate and how
  your trend weight moved (energy balance, 7,700 kcal per kg, tested on simulated people). It explains every
  number, moves targets halfway per week, holds your goal weight once reached, and can be paused.
- **Training-day targets**: more carbs on training days, a little less on rest days, the same weekly total;
  fixed weekdays or the plan from your openGym account.
- **What fits now**: three foods you actually eat that fit what is left today, protein first.
- **Vitamins and minerals**: your average against adult reference values (food plus supplements), sources
  per nutrient, and "not enough data" instead of a fake "low" when your foods do not state a value.
- **Trend weight** line over the scale weigh-ins, goal ETA, streaks that survive an empty morning, heatmap,
  1W/1M/3M/1Y charts with today drawn as a dashed "so far".
- **Plan it for me** (undo in one tap): one tap builds a day from meals you really ate in the last two months, picked for the
  energy left and enough protein, portions scaled at most a quarter and rounded to what you can weigh.
  Shuffle for another, then it lands in the diary as planned.
- **Good sources**: tap a vitamin or mineral that runs low and see what your usual portions already bring,
  then plain foods rich in it per 100 g or per 100 kcal (no spice jars, powders or fortified cereal).
- **Patterns**: what stands out in the last eight weeks, in plain sentences: the weekend that eats the
  deficit, a breakfast without protein, the weekday that keeps going over, the foods carrying most calories.
- **Your own vitamin targets** (a doctor's iron number) replace the reference right on the report.
- **This week so far**: a Today pill with the energy balance since Monday, room for Saturday included.
- **Macro presets**: balanced, high protein, low carb or keto fill the grams from your energy target.
- **Meal split**: give each meal a share of the day and Today shows "520 of 600 kcal" per meal.
- **Body measurements**: waist, hips, chest, neck, arm, thigh and body fat, with the change over time,
  waist-to-height ratio and a tape estimate of body fat (Navy method) when nothing measured it.
- **Plan ahead**: log up to a week ahead (marked as planned) and get a **shopping list** summed from those days.
- **Fasting timer**, **weekly summary** on Sunday evening, an **evening reminder** on days with nothing
  logged, a **morning weigh-in reminder** and an **evening protein check**, all opt-in. Protein targets also shown in g per kg of body weight.

### Make it yours

- **Accent colour**: lime by default (the family's logo green), eight more in Settings → Look & Today. Every
  accent is measured for contrast in both themes; your macro and ring colours stay as they are.
- **Text size and motion**: six text sizes (the default follows the phone or the browser) with a live
  preview, and a "Less" motion switch on top of the system's Reduce Motion. Kept per device.
- **Your Today**: hide the cards you never look at (week strip, what fits, drinks, fasting, supplements, day
  note, the openGym chip) and put the rest in your order. Overview and meals always stay.
- **Notifications in one place**: every reminder with its switch and time, **quiet hours** in your own time
  zone, and a test notification. On iPhone the page says plainly that the app has to be on the Home Screen first.

### The rest

- **Supplements** as first-class records: label ingredients, compound vs elemental amounts, schedules, push
  reminders with a "Taken" button. No dosing advice.
- **Drinks and water**: water goal, +250/+500 ml, coffee, beer and friends with their sugar and alcohol.
- **Allergens**: the 14 label allergens and traces from Open Food Facts on every product; pick the ones you
  avoid and a scanned product warns you.
- **Day notes**: one line about the day ("dinner out"), on Today, in the export and on the coach link.
- **Honest numbers**: unknown stays unknown, partial totals show as "≥ x", every entry keeps a snapshot.
- **Passkeys, like openGym**: sign up and sign in with your face or fingerprint; passwords as a fallback.
- **Import from MyFitnessPal, Cronometer, Lose It!** (food and weight CSVs), preview first, **undo** any import.
- **Share with a coach**: a revocable read-only link with 4 weeks of totals, foods, notes, weight,
  measurements and check-ins, printable as a PDF report.
- **openGym link**: weigh-ins, goal weight, workouts and the plan come over; openGym is only read.
- **Works offline**: queued writes, cached screens, duplicates dropped by idempotency key.
- **Private by default**: no ads, no tracking. Export everything as JSON or CSV, delete your account.
- **Food names in your language** where the source has them: the Swiss database comes in German, French,
  Italian and English (`npm run import:swiss-names`).
- A **getting started** card walks a new account through the first meal, weigh-in, passkey and reminders.
- **Looks and moves like openGym**: the same colours, type, cards, rows, sheets and toasts; pages slide in
  like iPhone settings, and the **edge swipe back** (home-screen app on iPhone, Android) shows the page you
  came from under your finger, then lands right where you had scrolled to. Back always returns to the spot
  you left, tabs do not pile up in history, Increase Contrast and Reduce Motion are respected.
- PWA, system/dark/light theme with your own accent colour, **English, German, French, Italian, Spanish and Portuguese**, metric/imperial,
  kcal/kJ.

## Quick start (Docker)

```bash
git clone https://github.com/DuarteSantos8/openNutrition.git && cd openNutrition
cp .env.example .env          # set POSTGRES_PASSWORD, APP_URL and OFF_USER_AGENT (your contact)
docker compose up -d          # PostgreSQL 17 + app on http://localhost:3000
docker compose --profile tools run --rm tools npm run db:seed   # bundled USDA foods + supplement labels
```

Open the app and create the first account; it becomes the admin (moderates contributed products and sets up
AI photos).

### Who gets in

You decide how the door works. Three ways:

| Setup | Set | What happens |
|---|---|---|
| Open | nothing (the default) | Anyone who reaches the server can create an account. Fine at home, not on the internet. |
| Invite only | `REGISTRATION_OPEN=false` | Everyone signs in. A new person needs an invite code from the admin: Settings, Account, Invites (or `npm run invite -- "Name"`). A code works once and runs out after 7 days. Use this when the server is reachable from the internet. |
| No sign-in | `LOGIN_REQUIRED=false` | No sign-in screen at all. Whoever opens the app is the one user. Only for a server that nothing but you can reach (home network, VPN). |

`LOGIN_REQUIRED=false` means exactly what it says: anyone who can reach the address reads and changes your
data. Never combine it with a public URL. On a server that already has accounts, the first admin becomes
"you". To go back to sign-in later, set a password in Settings, Account first, then remove the variable.

Optional local AI: `docker compose --profile ai up -d`, pull a vision model (`gemma3:4b` runs on a plain CPU,
about 1 to 3 minutes per photo), then pick it in Settings, AI meal photos. Details: [docs/ai-ollama.md](docs/ai-ollama.md).

### More foods

The seed is small on purpose (363 USDA Foundation foods, 14 supplement labels). For everyday use, download
[USDA SR Legacy and FNDDS](https://fdc.nal.usda.gov/download-datasets) (JSON) and the
[Swiss Food Composition Database](https://naehrwertdaten.ch) workbook into `imports/` and run:

```bash
docker compose --profile tools run --rm -v "$PWD/imports:/imports" tools sh -c '
  npm run import:usda -- /imports/FoodData_Central_sr_legacy_food_json_2018-04.json &&
  npm run import:usda -- /imports/surveyDownload.json &&
  npm run import:swiss -- /imports/Schweizer_Nahrwertdatenbank.xlsx &&
  npm run import:swiss-names -- /imports/fr.xlsx /imports/it.xlsx /imports/en.xlsx'
```

That adds about 14,000 foods. Packaged products come from Open Food Facts live on the first scan, or import a
filtered dump with `npm run import:off`. Licences and details: [docs/data-sources.md](docs/data-sources.md).

## Configuration

Everything is in [`.env.example`](.env.example) with a comment per line. The ones you will touch:

| Variable | Default | What it does |
| --- | --- | --- |
| `DATABASE_URL` | `pglite:./data/pglite` | `postgres://…` in production; `pglite:` runs Postgres in-process for dev and tests |
| `POSTGRES_PASSWORD` | (required with Compose) | Database password Compose uses |
| `APP_URL` | `http://localhost:3000` | Public URL; `https://` makes cookies `Secure`; passkeys are bound to it |
| `RP_ID` | host of `APP_URL` | Passkey domain. Set the shared parent domain (e.g. `example.org`) on openNutrition and openGym to use the same passkeys on both |
| `PRIVACY_OPERATOR`, `PRIVACY_CONTACT`, `PRIVACY_BACKUP_RETENTION` | empty | Your name, contact and backup retention on the privacy page |
| `REGISTRATION_OPEN` | `true` | New accounts allowed (the first one always is). `false` = only with an invite code from the admin |
| `LOGIN_REQUIRED` | `true` | `false` = no sign-in, one local user. Only behind your own network or VPN, see [Who gets in](#who-gets-in) |
| `REGISTER_LIMIT_PER_HOUR` | `5` | Sign-ups per IP and hour |
| `TRUST_PROXY` | `false` | Behind a proxy or Cloudflare: read the client IP for rate limits |
| `AUTO_MIGRATE` | `false` (`true` in the image) | Apply migrations on start |
| `OFF_ENABLED`, `OFF_USER_AGENT` | `true`, placeholder | Open Food Facts lookups; put a real contact in the user agent |
| `USDA_ENABLED`, `USDA_API_KEY` | `false` | Live USDA search (bulk import needs no key) |
| `DSLD_ENABLED` | `true` | NIH supplement label search |
| `AI_PROVIDER` | `none` | `ollama`, `anthropic` (Claude), `openai-compatible` or `mock`; the admin can also set it in the app |
| `CLAUDE_CODE_BRIDGE_URL`, `CLAUDE_CODE_BRIDGE_SECRET` | none | Photos through Claude Code on this server with your own Claude plan, for your own account only: [docs/CLAUDE_CODE.md](docs/CLAUDE_CODE.md) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | none, `claude-opus-5-5` | Claude for meal photos and labels, with an API key from console.anthropic.com (billed per photo). A Claude.ai subscription cannot be used: Anthropic does not allow those in other apps |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | `localhost:11434`, `gemma3:4b` | Local vision model |
| `OPENGYM_URL` | guessed | openGym server offered when linking (else `gym.<your domain>`) |
| `INTEGRATION_ORIGINS` | origin of `OPENGYM_URL` | browser origins (comma separated) allowed to read the summary and redeem a pairing code, e.g. the openGym web app; never `*` |
| `UPLOAD_DIR`, `MAX_UPLOAD_MB` | `./uploads`, `10` | Kept meal photos (default retention: deleted right after analysis) |

Push reminders (water, supplements) need HTTPS; the VAPID keys are created on first start and stored in the
database.

## Development

Requirements: Node.js 20.9+ (22 recommended). PostgreSQL is optional for development: the default
`DATABASE_URL=pglite:./data/pglite` runs Postgres in-process (WASM) and migrates automatically.

```bash
npm install
cp .env.example .env
npm run db:seed               # optional: bundled data
npm run dev                   # http://localhost:3000
```

After pulling a new migration, restart the dev server (PGlite migrates on start). In a git worktree, give it a real
`node_modules` (copy or install): `next build` (Turbopack) refuses a `node_modules` symlink that points outside
the project.

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` | Next.js dev server, production build (`output: standalone`) |
| `npm start` | run the production build like the Docker image does (`scripts/start.sh`: standalone server + static files; `next start` does not work with `output: standalone`) |
| `npm run lint` / `typecheck` | ESLint (with the React Compiler rules), TypeScript |
| `npm test` | unit + integration tests (Vitest, in-memory PGlite, no network) |
| `npm run test:e2e` | Playwright end-to-end tests (needs `npm run build` first) |
| `npm run db:generate` | create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | apply migrations (also done on start with `AUTO_MIGRATE=true`) |
| `npm run db:seed` | import the bundled seed data (safe to rerun) |
| `npm run demo -- <url>` | a demo account with three weeks of meals, weigh-ins and measurements, through the API |
| `npm run import:usda -- <file>` | USDA FoodData Central JSON download |
| `npm run import:off -- <file> --country=switzerland` | Open Food Facts JSONL export |
| `npm run import:swiss -- <file.xlsx>` | Swiss Food Composition Database workbook |
| `npm run import:dsld -- --query="creatine"` | NIH supplement labels |

All importers upsert by `(source, source_id)` and record a row in `import_runs`; rerunning updates records
instead of duplicating them.

Project layout and rules: [docs/architecture.md](docs/architecture.md). The short version: one Next.js 16.4.3 app
(App Router, `src/proxy.ts` instead of middleware) with the UI and a versioned JSON API under `/api/v1`,
PostgreSQL through Drizzle, Zod on every input, thin route handlers over `src/modules/*` services that take
`(db, user, input)`.

## Testing

- `npm test` runs 693 unit and integration tests: adaptive expenditure on simulated people, the check-in and
  its strength card, the openGym training maths (lift estimates, trends, session cost, protein meals, usual training time),
  imports from other apps (parsing, duplicates, undo), recipe links (with a private-network guard), the nutrient
  report, training-day targets, search ranking on real catalogue names, six language packs, passkey sign-up and sign-in against a software
  authenticator with real signatures (wrong origin, replayed challenge, last way in), nutrient scaling and unit conversion, totals with missing
  values, recipes, barcode normalisation and provider failures (timeouts, outages, caching, concurrent scans),
  AI response validation and the photo job, supplement compound/elemental maths, reminders, quiet hours and the
  test notification, accent colours (contrast in both themes), text size and motion preferences, the Today order, the offline
  outbox, weight trend, historical snapshots, authorisation and data isolation between users, the openGym
  link, import idempotency, search ranking, CSV export, migrations on existing rows, translations, text contrast
  of the light theme and every grey that carries words in both themes, the client's date around midnight, the page stack's history index and the edge swipe's decisions, and the iPhone app's side (server picker addresses, Apple Health
  values, dose reminders, the native bridge).
- `npm run test:e2e` runs 56 flows (one against a stand-in openGym server, `e2e/mock-opengym.mjs`) on a production build in mobile Chromium (with reduced motion, except the swipe-back spec): passkey sign-up and sign-in
  through Chromium's virtual authenticator, register and sign in with a password, targets,
  search and log, **scan a real EAN-13 barcode through a fake camera feed**, photograph a meal and confirm,
  supplements, drinks, Foods, swipes with real touch events, logging while offline, totals and charts, the
  tap-count budgets, your own portions, picking several foods, the check-in, imports, describe-your-meal,
  the label scanner, the nutrient report, the fasting timer, coach links, the fixes from the October 2026 review,
  320 px phones in English, German and French (nothing sideways, no value cut to "…"), a title, heading and
  landmarks on every screen, a keyboard that stays inside an open sheet, and the edge swipe back with real touch
  events (the page you came from shows underneath, a short swipe springs back, a long one lands at the old scroll position).
  Open Food Facts and the AI are replaced by local mocks; no keys or external services are used. Set
  `PW_CHROMIUM_PATH` to reuse an installed Chromium.

## iPhone app

`mobile/` is the iPhone app (Capacitor 8), in beta on TestFlight, made the way openGym's is. On the first start it asks for your server's address (checked against `/api/v1/health`), then opens
your server in the app; offline it shows its own "server not answering" screen. Inside the app you get a
**native barcode scanner**, **Apple Health** (the day's energy, macros and water written as dietary
samples, behind a switch, nothing read), **supplement reminders as local notifications** and haptics; the same
pages in a browser are unchanged. Passkeys are not available in the app (a web view only allows them for the
app's own domains), so it signs in with your password.

```bash
cd mobile && npm ci && npm run build:mobile   # shell into www/, then cap sync ios (pod install runs on a Mac)
```

The `iOS` workflow (`.github/workflows/ios.yml`) compiles it on a macOS runner and leaves an unsigned IPA; signing
(`mobile/scripts/finish-ipa.sh`, rcodesign on Linux), the upload and the one-time App Store Connect steps are in
[docs/APP_STORES.md](docs/APP_STORES.md).

## Android app

The same app for Android: a signed APK from opennutrition.ch and a closed beta on Google Play. It does two things the iPhone app does not:

- **Use on this phone only.** The first screen offers it next to the server address: no server, no account, no
  internet needed. The app then runs its own server inside itself (the same route handlers, over PGlite, which is
  Postgres as WebAssembly, kept in the app's storage) with 13,600 public-domain USDA foods built in. Barcodes are
  still looked up at Open Food Facts when there is a connection. Settings, Your data has **Save a backup** and
  **Restore a backup** (one file with everything), because with no server there is no other copy. How it is put
  together: [local/README.md](local/README.md).
- **Updates from inside the app.** The app asks `https://opennutrition.ch/app/version.json` twice a day, shows a
  notification and a card when a newer build is out, and Settings, Updates downloads and installs it over the
  old one (same signing key, so data stays). The download is checked against the SHA-256 in that file and has to
  be this very app in a newer build.

Photo analysis works in both modes; on the phone alone the person puts in their own Claude or other API key.

```bash
node scripts/local/build.mjs                       # the on-phone app into .local-out/ (worker, catalogue, screens)
mobile/scripts/build-android-release.sh out/       # the signed APK (builds the line above if it is missing)
node mobile/scripts/publish-android.mjs out/openNutrition-x.y.z.apk notes.json   # website/app/ for the updater
```

## Deployment

The Docker image runs the Next.js standalone server as a non-root user, applies migrations on start and has a
health check (`/api/v1/health`). Put it behind a TLS reverse proxy (camera access and push need HTTPS) and set
`APP_URL=https://…` and `TRUST_PROXY=true`. On the open internet also set `REGISTRATION_OPEN=false` and hand out
invite codes, and leave `LOGIN_REQUIRED` alone. Uploaded meal photos (only if users choose to keep them) live in the
`/data` volume. Backups: [docs/backup-restore.md](docs/backup-restore.md).

Before opening it to other people: set `PRIVACY_OPERATOR` and `PRIVACY_CONTACT` so the privacy notice says
who runs the server.

## Documentation

The website has the guide for people using the app: [opennutrition.ch/docs](https://opennutrition.ch/docs) and the
[FAQ](https://opennutrition.ch/faq). In this repository:

| I want to | Read |
|---|---|
| Understand how it is built | [Architecture](docs/architecture.md): modules, data model, calculation rules, security |
| Know where the food data comes from | [Data sources and licensing](docs/data-sources.md) |
| Turn on meal photos with my own model | [AI setup with Ollama](docs/ai-ollama.md) |
| Link openGym | [openGym integration](docs/integration-opengym.md) |
| Keep my data safe | [Backup and restore](docs/backup-restore.md) |
| Know what it can't do yet | [Known limitations](docs/limitations.md) |
| Build the phone apps | [App stores](docs/APP_STORES.md), [the on-phone app](local/README.md) |
| Contribute | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Report a security problem | [SECURITY.md](SECURITY.md) |

## Community

- **[Discord](https://discord.gg/e62jY6fwVb)**: openNutrition shares the openGym server. News lands in
  #announcements, and it is the fastest place for a quick question.
- **[Issues](https://github.com/DuarteSantos8/openNutrition/issues)** for bugs you can reproduce and for ideas.
- **[Pull requests](https://github.com/DuarteSantos8/openNutrition/pulls)** are welcome. Read
  [CONTRIBUTING.md](CONTRIBUTING.md) first; for anything big, open an issue so we can agree on it before you build.

## Licence

Code: AGPL-3.0-or-later. Data keeps its own licences (Open Food Facts: ODbL, images CC BY-SA; USDA: CC0;
Swiss Food Composition Database: free with attribution; NIH DSLD: public domain). Attribution is stored on every
record and shown in the app (About and data sources).
The logo and brand kit are on the [brand page](https://opennutrition.ch/brand).
