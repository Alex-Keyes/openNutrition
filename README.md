# openNutrition

Self-hosted nutrition, supplement and body-weight tracking for people who train. A sibling of
[openGym](https://github.com/DuarteSantos8/openGym): same look, separate app, your data on your server.

- **Food diary**: breakfast, lunch, dinner, snacks (configurable), search, barcode, recents, favourites,
  recipes, saved meals, quick entries, copy a meal or repeat a day.
- **Honest numbers**: unknown values stay unknown (never silently zero), totals that miss data are shown as
  "≥ x", estimates are marked, and every past entry keeps a snapshot of the data it was logged with.
- **Barcode scanner**: real camera scanning (BarcodeDetector or ZXing), local catalogue first, then Open Food
  Facts; missing products can be contributed and moderated.
- **Supplements** as first-class records: label ingredients, compound weight vs elemental amount
  (500 mg magnesium citrate is not 500 mg magnesium), schedules, intake history, no dosing advice.
- **AI meal photos (optional)**: local Ollama or any OpenAI-compatible vision endpoint. The model only suggests
  foods and rough portions; you confirm everything, and nutrients come from the database.
- **Insights**: calories against your targets, macro trends, weekly/monthly averages, micronutrients,
  supplement intake, body weight, consistency. Charts have table views.
- **Private by default**: no ads, no tracking, no telemetry. Export everything, delete your account.
- PWA, dark-first with light mode, English and German, metric/imperial, kcal/kJ.

No paid API key is needed for anything.

## Quick start (Docker)

```bash
cp .env.example .env          # set POSTGRES_PASSWORD, APP_URL, OFF_USER_AGENT
docker compose up -d          # PostgreSQL + app on http://localhost:3000
docker compose --profile tools run --rm tools npm run db:seed   # bundled USDA foods + supplement labels
```

Open the app and create the first account; it becomes the admin (moderates contributed products).
Set `REGISTRATION_OPEN=false` afterwards if the server is just for you.

Optional local AI: `docker compose --profile ai up -d`, then see [docs/ai-ollama.md](docs/ai-ollama.md).

## Development

Requirements: Node.js 20.9+ (22 recommended). PostgreSQL is optional for development: the default
`DATABASE_URL=pglite:./data/pglite` runs Postgres in-process (WASM) and migrates automatically.

```bash
npm install
cp .env.example .env
npm run db:seed               # optional: bundled data
npm run dev                   # http://localhost:3000
```

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm run lint` / `typecheck` | ESLint, TypeScript |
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
instead of duplicating them. See [docs/data-sources.md](docs/data-sources.md).

## Testing

- `npm test` runs 130 unit and integration tests: nutrient scaling and unit conversion, totals with missing
  values, recipes, barcode normalisation and provider failures (timeouts, outages, caching, concurrent scans),
  AI response validation and the photo workflow, supplement compound/elemental maths, historical snapshots,
  authorisation and data isolation between users, import idempotency, translations.
- `npm run test:e2e` drives a production build in mobile Chromium through the critical flows: register and sign
  in, set targets, search and log, **scan a real EAN-13 barcode through a fake camera feed**, photograph a meal
  and confirm, log a supplement, check totals and charts. Open Food Facts and the AI are replaced by local mocks;
  no keys or external services are used. Set `PW_CHROMIUM_PATH` to reuse an installed Chromium.

## Deployment

The Docker image runs the Next.js standalone server as a non-root user, applies migrations on start and has a
health check (`/api/v1/health`). Put it behind a TLS reverse proxy and set `APP_URL=https://…` (session cookies
become `Secure`) and `TRUST_PROXY=true` (rate limits see real client IPs). Uploaded meal photos (only if users
choose to keep them) live in the `/data` volume.

Backups: [docs/backup-restore.md](docs/backup-restore.md).

## Documentation

- [Architecture](docs/architecture.md): modules, data model, calculation rules, security
- [Data sources and licensing](docs/data-sources.md)
- [AI setup with Ollama](docs/ai-ollama.md)
- [Future openGym integration](docs/integration-opengym.md)
- [Backup and restore](docs/backup-restore.md)
- [Known limitations and manual setup](docs/limitations.md)
- Privacy notice template: `/privacy` in the app (`src/app/(public)/privacy/page.tsx`)

## Licence

Code: AGPL-3.0-or-later. Data keeps its own licences (Open Food Facts: ODbL, images CC BY-SA; USDA: CC0;
Swiss Food Composition Database: free with attribution; NIH DSLD: public domain). Attribution is stored on every
record and shown in the app.
