#!/bin/sh
# Fresh database + seed, then the production server. Run `npm run build` first.
set -e
cd "$(dirname "$0")/.."
rm -rf e2e/.tmp/db e2e/.tmp/uploads
export DATABASE_URL="pglite:e2e/.tmp/db"
npx tsx scripts/seed.ts
exec npx next start -p "${E2E_PORT:-3200}"
