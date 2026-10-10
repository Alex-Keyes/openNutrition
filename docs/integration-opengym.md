# Future openGym integration

openNutrition and openGym stay separate applications with separate databases and deployments. Neither reads
the other's database. They may talk later through documented, versioned HTTP APIs with explicit user consent.

## What exists today

- **Stable identifiers**: users and all records use UUIDs that never change.
- **Versioned API**: everything lives under `/api/v1`. Additive changes stay in v1; breaking changes get v2.
- **Scoped personal access tokens**: Settings → Connected apps creates a token with the `summary:read` scope.
  It is shown once, stored as SHA-256, revocable, and refused everywhere except the integration endpoint.
- **Shareable summary** (`GET /api/v1/integration/summary?from=YYYY-MM-DD&to=YYYY-MM-DD`,
  `Authorization: Bearer on_…`):

```json
{
  "schema": "opennutrition.summary.v1",
  "subject": { "id": "uuid" },
  "range": { "from": "2026-10-01", "to": "2026-10-07" },
  "units": { "energy": "kcal", "mass": "g", "weight": "kg" },
  "days": [
    { "date": "2026-10-05", "energy": 2512, "protein": 171, "carbohydrate": 280, "fat": 74,
      "complete": true, "estimatedShare": 0.1, "targets": { "energy": 2600, "protein": 170 } }
  ],
  "bodyWeights": [{ "date": "2026-10-05", "weightKg": 82.1 }]
}
```

Only logged days appear. `complete: false` means at least one entry lacked energy, so the value is a lower
bound. No food names, photos or supplement details are exposed.

## Possible flows

1. **openGym reads nutrition** (first step): the user creates a token in openNutrition and pastes it into
   openGym (or approves an OAuth-style flow later). openGym shows protein and energy next to training load,
   and can use body weight for bodyweight exercises. Revoking the token ends access.
2. **openNutrition reads training summaries**: the mirror image, with openGym exposing a
   `workout.summary.v1` (date, duration, volume, estimated energy) behind its own scoped token. openNutrition
   would display it, never add it to targets automatically.
3. **Body weight in one place**: one app is the writer for a given user (their choice); the other reads.
   No two-way sync of the same field, so there are no merge conflicts.

## Identity

- **Now**: separate accounts. An optional link table (`external_identities`: user_id, provider, external
  subject, scopes, consented_at, revoked_at) would store which openGym account a user connected; it is not
  needed for token-based reads and is not created yet.
- **Later, shared sign-in**: both apps act as OpenID Connect relying parties of one identity provider the
  operator runs (Authelia, Authentik, Keycloak, Zitadel). Users then sign in once; each app still keeps its own
  user table keyed by the OIDC subject. Data sharing still needs the scoped consent above; signing in to both
  apps does not imply sharing.
- Not done on purpose: shared session cookies across apps, one app trusting the other's user ids, or a shared
  database. These couple the apps and widen the blast radius of a bug in either.

## Rules for any new endpoint

- Versioned path, documented schema name (`opennutrition.<thing>.v<N>`), additive evolution.
- Its own scope; least data needed; read-only unless there is a clear reason.
- Consent is per user, visible in Settings, revocable, and logged (`last_used_at`).
- Rate limited and covered by tests for scope enforcement and isolation (see `tests/integration/analytics.test.ts`).


## Body weight from openGym (implemented)

The other direction already works: openNutrition reads weigh-ins from openGym.

1. Settings, Your data, openGym: "Find" probes `OPENGYM_URL`, then `gym.<domain>` and
   `opengym.<domain>` next to `APP_URL`, and accepts a server whose public `/api/health` and
   `/api/config` answer like openGym.
2. The user creates a pairing code in openGym (Settings, Account, "Pair the mobile app") and
   types it in. openNutrition redeems it at `POST /api/pair/redeem` for the same session token a
   paired phone gets, and keeps it server side (`opengym_links`).
3. Sync reads `GET /api/me` (which renews the token once it is past half its life) and
   `GET /api/data`, and copies `state.bodyweight` (`{ d, w }`, converted from lb when
   `state.unit` is `lb`) into `body_weights` with `source = 'opengym'`.

Rules: a weight entered in openNutrition is never overwritten; imported rows follow openGym
(changed values are updated, removed weigh-ins are removed). Sync runs on demand and by itself
when Stats loads and the last sync is older than three hours. openGym's weight goal (`targetW`) comes along and replaces the goal here while linked; clearing it in openGym clears a goal that came from there. Disconnecting can remove the
imported rows. "Sign out everywhere" in openGym ends the link; the next sync then asks to pair
again. openGym is never written to.
