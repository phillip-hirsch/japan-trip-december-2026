# Durable Object SQLite, not D1, stores the Schedule

All editable data (the Schedule, its Checklist and notes, and archived Schedules) lives in one SQLite-backed Durable Object for Phillip, accessed through `@effect/sql-sqlite-do`, and pinned to Northeast Asia (`locationHint: 'apac-ne'`) when it is first created. We chose it over D1 because it is the only Cloudflare store where Effect v4's `effect/sql` toolkit works unchanged. Choosing an Itinerary and splitting a Stay are multi-row writes that need real transactions, and the D1 driver turns `withTransaction` into a defect. A Durable Object also runs schema migrations in the same deploy as the code and stays behind Cloudflare Access.

## Considered Options

- **D1**: offers managed tooling (a console, `wrangler d1 execute`, exports), but has no Effect transactions, runs migrations as a separate step from deploys, and caps each request at 50 queries on the free plan.
- **Convex**: the endpoint is public, so it would need a second login system alongside Access. It has no Japan region, and Effect v4 support is prerelease only.
- **Workers KV**: eventually consistent and has no transactions.

## Consequences

- The Worker entry is a custom `src/server.ts` that re-exports the TanStack Start handler and the Durable Object class. `cloudflare.config.ts` declares the class under `exports` for `cf dev`, `cf build`, and `cf deploy`, and the Worker reaches it as `exports.TripStore` (ADR 0008). That entry cannot be combined with the legacy `migrations` array. Deploys use `cf deploy`, not `wrangler versions upload` (ADR 0005).
- The object's location is permanent. Planning from outside Asia costs roughly 0.1–0.2 s more per save.
- `@effect/sql-sqlite-do` must stay pinned to exactly the same version as `effect`, bumped together.
- Research: `docs/research/storage.md` (deleted 2026-12-04; see git history).
