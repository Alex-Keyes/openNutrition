# openNutrition

Self-hosted nutrition, supplement and body-weight tracking for people who train. A sibling of
[openGym](https://github.com/DuarteSantos8/openGym): same look, separate app, your data on your server.
No ads, no tracking, no paywalled barcode scanner, and no paid API key needed for anything.

> **Status:** v0.1, in daily use by its author, not released yet. The repository is private for now and
> the name still has to be checked (an unrelated open dataset project is also called "OpenNutrition").

<p>
  <img src="docs/screenshots/today-light.png" width="200" alt="Today: rings, macros, drinks and meals">
  <img src="docs/screenshots/track-sheet.png" width="200" alt="Track sheet: food, scan, photo, supplement, eat again">
  <img src="docs/screenshots/food-sheet.png" width="200" alt="Food sheet with stepper and quick amounts">
  <img src="docs/screenshots/today-dark.png" width="200" alt="Today in dark mode">
</p>
<p>
  <img src="docs/screenshots/calendar-light.png" width="200" alt="Month calendar with a ring per day">
  <img src="docs/screenshots/supplements-light.png" width="200" alt="Supplements: due today, stack, history">
  <img src="docs/screenshots/rings-light.png" width="200" alt="Choose up to four rings and their colours">
</p>

## What it does

- **Passkeys, like openGym**: sign up with just a name, an email and your face or fingerprint, then sign in
  with one tap and no email to type. Add a passkey per device in Settings, Account. Passwords still work as a
  fallback, and an account never loses its last way in.
- **Food diary**: meals you name yourself, search (English and German) that ranks the everyday food first
  ("banana" finds a ripe banana, not an overripe one) and learns from what you log, barcode, recents with your
  last portion, favourites, recipes, saved meals, quick entries, "same as yesterday", copy a meal or a day.
  New foods start at 100 g, because people who train weigh their food. Save your own portions ("my scoop
  is 32 g") without changing the food for anyone else, and tick several foods to log them with one button.
- **Fast logging**: one Track button for food, scan, photo and supplements; "Eat again" logs your usual
  portion in one tap; swipe a diary row right to duplicate, left to delete (with undo). An e2e test keeps
  the tap counts honest: search and log ≤ 6 taps, scan ≤ 4, quick entry ≤ 4, repeat yesterday ≤ 2.
- **Drinks and water**: water goal, +250/+500 ml buttons, coffee, tea, juice, soft drinks, beer, wine and
  spirits with their sugar and alcohol. Alcohol does not count toward the water goal.
- **Honest numbers**: unknown values stay unknown (never silently zero), totals that miss data show as
  "≥ x", estimates are marked, and every past entry keeps a snapshot of the data it was logged with.
- **Barcode scanner**: real camera scanning (BarcodeDetector or ZXing), local catalogue first, then Open Food
  Facts; missing products can be contributed and moderated.
- **Supplements** as first-class records: label ingredients, compound weight vs elemental amount
  (500 mg magnesium citrate is not 500 mg magnesium), schedules, "Take" from Today, push reminders with a
  "Taken" button, intake history, no dosing advice.
- **AI meal photos (optional)**: local Ollama or any OpenAI-compatible vision endpoint, set up in the app by
  the admin. The model only suggests foods and rough portions; you confirm everything, and nutrients come from
  the database. Slow local models are fine: the analysis runs as a job and pings you when it is done.
- **Rings and calendar**: up to four Apple-Fitness-style rings (energy, protein, carbs, fat, fibre, water,
  supplements) on Today and on every day of a week, month or year calendar.
- **Stats**: logged days and streak (an empty morning does not break it), goal heatmap, calories against
  targets (1W/1M/3M/1Y, today drawn as a dashed "so far"), macro split, micronutrients, body weight with goal
  line, trend and an ETA.
- **Setup survey**: goal, pace and a few facts about you give suggested targets (Mifflin-St Jeor). Your
  targets stay your call and are versioned by date, so old days are judged by the targets of that day.
- **openGym link**: pair with your openGym account to bring over weigh-ins, the goal weight, finished
  workouts and the training plan (dumbbell on training days). openNutrition only reads; openGym is never changed.
- **Works offline**: the PWA keeps the main screens readable without a connection and queues food, drinks,
  supplements and weigh-ins until you are back (the server drops duplicates by idempotency key).
- **Private by default**: no ads, no tracking, no telemetry. Export everything as JSON, or your diary,
  weigh-ins and supplement intakes as CSV for a spreadsheet; delete your account.
- PWA with home-screen shortcuts, system/dark/light theme, English and German, metric/imperial, kcal/kJ.

## Quick start (Docker)

```bash
git clone https://github.com/DuarteSantos8/openNutrition.git && cd openNutrition
cp .env.example .env          # set POSTGRES_PASSWORD, APP_URL and OFF_USER_AGENT (your contact)
docker compose up -d          # PostgreSQL 16 + app on http://localhost:3000
docker compose --profile tools run --rm tools npm run db:seed   # bundled USDA foods + supplement labels
```

Open the app and create the first account; it becomes the admin (moderates contributed products and sets up
AI photos). Set `REGISTRATION_OPEN=false` afterwards if the server is just for you.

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
  npm run import:swiss -- /imports/Schweizer_Nahrwertdatenbank.xlsx'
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
| `REGISTRATION_OPEN` | `true` | New accounts allowed (the first one always is) |
| `TRUST_PROXY` | `false` | Behind a proxy or Cloudflare: read the client IP for rate limits |
| `AUTO_MIGRATE` | `false` (`true` in the image) | Apply migrations on start |
| `OFF_ENABLED`, `OFF_USER_AGENT` | `true`, placeholder | Open Food Facts lookups; put a real contact in the user agent |
| `USDA_ENABLED`, `USDA_API_KEY` | `false` | Live USDA search (bulk import needs no key) |
| `DSLD_ENABLED` | `true` | NIH supplement label search |
| `AI_PROVIDER` | `none` | `ollama`, `openai-compatible` or `mock`; the admin can also set it in the app |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | `localhost:11434`, `gemma3:4b` | Local vision model |
| `OPENGYM_URL` | guessed | openGym server offered when linking (else `gym.<your domain>`) |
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

After pulling a new migration, restart the dev server (PGlite migrates on start).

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
| `npm run import:usda -- <file>` | USDA FoodData Central JSON download |
| `npm run import:off -- <file> --country=switzerland` | Open Food Facts JSONL export |
| `npm run import:swiss -- <file.xlsx>` | Swiss Food Composition Database workbook |
| `npm run import:dsld -- --query="creatine"` | NIH supplement labels |

All importers upsert by `(source, source_id)` and record a row in `import_runs`; rerunning updates records
instead of duplicating them.

Project layout and rules: [docs/architecture.md](docs/architecture.md). The short version: one Next.js 16 app
(App Router, `src/proxy.ts` instead of middleware) with the UI and a versioned JSON API under `/api/v1`,
PostgreSQL through Drizzle, Zod on every input, thin route handlers over `src/modules/*` services that take
`(db, user, input)`.

## Testing

- `npm test` runs 207 unit and integration tests: passkey sign-up and sign-in against a software
  authenticator with real signatures (wrong origin, replayed challenge, last way in), nutrient scaling and unit conversion, totals with missing
  values, recipes, barcode normalisation and provider failures (timeouts, outages, caching, concurrent scans),
  AI response validation and the photo job, supplement compound/elemental maths, reminders, the offline
  outbox, weight trend, historical snapshots, authorisation and data isolation between users, the openGym
  link, import idempotency, search ranking, CSV export, migrations on existing rows, translations.
- `npm run test:e2e` runs 30 flows on a production build in mobile Chromium: passkey sign-up and sign-in
  through Chromium's virtual authenticator, register and sign in with a password, targets,
  search and log, **scan a real EAN-13 barcode through a fake camera feed**, photograph a meal and confirm,
  supplements, drinks, Foods, swipes with real touch events, logging while offline, totals and charts, the
  tap-count budgets, your own portions, picking several foods and the fixes from the October 2026 review.
  Open Food Facts and the AI are replaced by local mocks; no keys or external services are used. Set
  `PW_CHROMIUM_PATH` to reuse an installed Chromium.

## Deployment

The Docker image runs the Next.js standalone server as a non-root user, applies migrations on start and has a
health check (`/api/v1/health`). Put it behind a TLS reverse proxy (camera access and push need HTTPS) and set
`APP_URL=https://…` and `TRUST_PROXY=true`. Uploaded meal photos (only if users choose to keep them) live in the
`/data` volume. Backups: [docs/backup-restore.md](docs/backup-restore.md).

Before opening it to other people: set `PRIVACY_OPERATOR` and `PRIVACY_CONTACT` so the privacy notice says
who runs the server.

## Documentation

- [Architecture](docs/architecture.md): modules, data model, calculation rules, security
- [Data sources and licensing](docs/data-sources.md)
- [AI setup with Ollama](docs/ai-ollama.md)
- [openGym integration](docs/integration-opengym.md): what is linked today
- [Backup and restore](docs/backup-restore.md)
- [Known limitations and manual setup](docs/limitations.md)

## Licence

Code: AGPL-3.0-or-later. Data keeps its own licences (Open Food Facts: ODbL, images CC BY-SA; USDA: CC0;
Swiss Food Composition Database: free with attribution; NIH DSLD: public domain). Attribution is stored on every
record and shown in the app (About and data sources).
