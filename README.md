# Japan, December 2026

Private web app for Phillip's fourth trip to Japan, December 6–20, 2026 (14 nights).

## Status

Four phases, in order. Spec: [issue #1](https://github.com/phillip-hirsch/japan-trip-december-2026/issues/1).

**Phase 1, plan.** Done. Phillip picked Option 1 of gpt-6-astra's four ([`docs/itinerary.md`](docs/itinerary.md)). It is the Itinerary, and the app's one schedule was created from it ([ADR 0007](docs/adr/0007-one-schedule-created-from-option-1.md)).

**Phase 2, schedule.** Live at https://japan-trip-december-2026.phillip-b52.workers.dev, behind Cloudflare Access. Home counts whole days until midnight on December 6 in Tokyo. The schedule shows its stays, all 15 days, and the anchors: arrival, the Shigeharu visit on the morning of December 11, the birthday on December 15, and departure. It has a page for each day, stay notes, day notes, a trip note, and a checklist. Its map draws train moves along the real rail lines when the route is known, and a move with no route as a straight line between the places it joins. During the trip, Home shows today's page. It's stored in a SQLite Durable Object near Japan ([ADR 0001](docs/adr/0001-durable-object-sqlite-for-schedule-data.md)). Devices catch up when the app opens, regains focus, or reconnects. Before the Trip, follow the [pre-trip routine](docs/pre-trip-routine.md).

**Phase 3, bookings.** Not built. Activities, hotel details, stay edits, pins from map links, and a full-screen map.

**Phase 4, offline.** In progress. The app installs to the iPhone Home Screen with its own name and icon. Pages link `public/manifest.webmanifest` with credentials, so the request carries the Access session. With no connection, the schedule, Today, the checklist and notes open from what the device kept. The map draws all of Japan offline from the Overview map, which ships with the app, with street detail wherever Phillip viewed it online.

## Stack

- [TanStack Start](https://tanstack.com/start) and React 19. Routes in `src/routes`.
- [Tailwind CSS](https://tailwindcss.com/) 4, dark only.
- [Cloudflare Workers](https://developers.cloudflare.com/workers/). `cf dev`, `cf build`, and `cf deploy --prebuilt` read `cloudflare.config.ts`. It's the only Worker config; the project doesn't use Wrangler ([ADR 0005](docs/adr/0005-use-cf-cli-for-dev-and-build.md), [ADR 0008](docs/adr/0008-drop-wrangler.md)). Entry is `src/server.ts`.
- [MapLibre GL](https://maplibre.org/) with [Protomaps](https://protomaps.com/)' dark style. The app ships the Overview map as a static archive. The Worker serves the Detail tiles from R2 behind Access, and the app hosts the glyphs, sprites and MapLibre worker itself.
- [Effect](https://effect.website/) 4 for the Trip service and the Access gate. Tests use `@effect/vitest`.
- [Vite+](https://viteplus.dev/) (`vp`).
- shadcn/ui on Base UI.
- Shippori Mincho subset for headings and a few Japanese strings.

## Local development

```bash
vp install
vp run dev
```

`vp run dev` runs `cf dev` on port 3000. Open http://localhost:3000.

`.dev.vars` is git-ignored. `vp install` creates it from `.dev.vars.example` when it's missing. `cf` loads `ACCESS_DEV_SIMULATION` from that file because `cloudflare.config.ts` declares it as a secret. The local value is `true`. The deployed Worker sets it to `false`, because `cf deploy` refuses to deploy while a declared secret is missing. `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, and `ACCESS_ALLOWED_EMAIL` are text bindings in `cloudflare.config.ts`. `.dev.vars` does not override them.

`vp install` also runs `cf workers types`, which writes the git-ignored `.cloudflare/types/index.d.ts`. It gets `Env` from `cloudflare.config.ts`, so changing a binding needs no regeneration. After changing the compatibility date or flags, or after a workerd update, run `vp run cf-typegen`.

### Map tiles

The map draws zoom 0–8 from the Overview map, `public/overview.pmtiles`, a static file the service worker precaches and the map reads whole. Closer in, the street detail comes from the Detail tiles, one PMTiles archive in the Worker's R2 bucket (`DETAIL_TILES`, object `detail.pmtiles`). The Worker serves it tile by tile at `/tiles/detail/{z}/{x}/{y}.mvt`, after the Access gate. The service worker keeps each Detail tile once viewed, up to 200 MB in IndexedDB, dropping the least recently viewed first. Glyphs and sprites are static files in `public/map`, precached too.

```bash
vp run build-map-tiles    # extracts the Overview map and the Detail tiles (needs Go)
vp run seed-local-tiles   # puts tiles/detail-local.pmtiles in the local bucket
vp run build-map-assets   # refreshes public/map
```

`build-map-tiles` reads the latest Protomaps daily build, or the build date you pass. It writes three extracts and prints their sizes:

- `public/overview.pmtiles`: the Overview map, Japan to zoom 8, about 10 MB. Commit it.
- `tiles/detail.pmtiles`: zoom 0–14, a 24 km box around every place in `src/trip/catalogue/places.ts`.
- `tiles/detail-local.pmtiles`: a 4 km box around Tokyo Station.

Run it again after adding a place. Locally, the map shows street detail only around Tokyo Station.

```bash
vp check           # format, lint, and typecheck
vp run typecheck   # patched tsc, including Effect diagnostics
vp test            # tests under src/
```

`vp run build-app-manifest` writes the web manifest and its icons to `public/` and the Apple touch icon to `src/icons/`. It reads the name and colours from `src/lib/app-identity.ts` and draws 日本 from the display font. It needs `uv`. Run it after changing either, and commit the result. Every page inlines the touch icon, because Safari fetches link icons without cookies and Access would answer a URL with its login page.

`vp run build` runs `cf build`. It builds the Worker and prerenders only the SPA shell the service worker answers with offline ([ADR 0006](docs/adr/0006-offline-cold-start-uses-a-precached-spa-shell.md)), fetching it through the preview's Access simulation. The build fails if the client output holds any other HTML, or if the shell contains an email address or loader data (`scripts/prerender.ts`). `vp preview` serves that build with the same Access simulation.

## Deploy

`vp run deploy` runs `cf build`, then `cf deploy --prebuilt --mode production`, to https://japan-trip-december-2026.phillip-b52.workers.dev, the app's stable address. The Worker name is `japan-trip-december-2026`. That publishes the Build Output in `.cloudflare/output/v0`, including the prerendered shell and the TripStore SQLite export. You need `cf auth login`. The deployed Worker already has `ACCESS_DEV_SIMULATION` set to `false`, and `cf deploy` keeps it. To change it on the existing Worker, run `vp exec cf workers secrets update ACCESS_DEV_SIMULATION --worker japan-trip-december-2026 --type secret_text --text false`. That command needs the Worker to exist. If the Worker is ever recreated, run `cf build`, then `vp exec cf deploy --prebuilt --mode production --secrets-file <file>` for the first deploy, where `<file>` is an untracked JSON file holding `{"ACCESS_DEV_SIMULATION": "false"}`. Never set it to `true`. A dry run of the deploy command uploads nothing and does not check secrets.

Live logs come two ways, both live only, with nothing stored and no need for Workers Logs:

- **Dashboard**: the Worker's live log view in the Cloudflare dashboard. Use this for watching requests yourself.
- **Terminal**: `vp dlx wrangler tail japan-trip-december-2026`, with `--format json` for output a script or agent can read. Wrangler isn't a dependency, so this downloads it and needs its own `wrangler login`. Use this when an agent needs to read the Worker's output.

The map needs the Detail tiles archive in the production R2 bucket. Before the first deploy, create the bucket with `vp exec cf r2 buckets create --name japan-trip-detail-tiles --location-hint apac`, then run `vp run build-map-tiles` and `vp run upload-tiles`. Upload again whenever you rebuild the extracts. Until the archive is in the bucket, every map shows its "can't load" placeholder ([#37](https://github.com/phillip-hirsch/japan-trip-december-2026/issues/37)).

Sign-in is Cloudflare Access, an email one-time PIN for one address. `src/server.ts` checks the assertion. Access is Worker-level: the team is `phillip-hirsch.cloudflareaccess.com`, the policy allows only phillip@350home.com, and the application and global sessions last one month. `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, and `ACCESS_ALLOWED_EMAIL` are text bindings in `cloudflare.config.ts`, not secrets. `ACCESS_AUD` is the Access application's AUD tag. It also appears in `worker.access.dev`. If the application is ever recreated, update both places, or the gate refuses every request ([#14](https://github.com/phillip-hirsch/japan-trip-december-2026/issues/14), [ADR 0002](docs/adr/0002-cloudflare-access-instead-of-in-app-login.md)). Shortening a session also ends existing logins older than the new duration, and lengthening it again doesn't bring them back, so redo the [pre-trip routine](docs/pre-trip-routine.md) after any session change ([#22](https://github.com/phillip-hirsch/japan-trip-december-2026/issues/22)).

The repo is public. The Itinerary and these docs are in git. The schedule, checklist, notes, and bookings live in storage, not in commits ([ADR 0007](docs/adr/0007-one-schedule-created-from-option-1.md)).

## Where to look

- `src/routes`: `/`, `/schedule`, `/schedule/$date`, `/map`, `/checklist`
- `src/trip`: one folder per service, plus what they share
  - `domain`: types, calendar, limits and Schedule rules shared by browser and server
  - `catalogue`: places, stations, rail lines and rail geometry
  - `itinerary`: the Itinerary, Option 1
  - `trip`: the Trip service, its runtime, server functions and tests
  - `trip-store`: the Trip store Durable Object and Trip writes
  - `schedule-store`: SQL queries and migrations
  - `detail-tiles`, `location-links`: the Detail tiles archive and the location link resolver
  - `client`: React Query, Drafts and route params
- `src/access`: Access gate
- `src/components`: UI, maps, tab bar, and sidebar
- [`GLOSSARY.md`](GLOSSARY.md): glossary
- [`docs/adr`](docs/adr): storage, Access, `cf` for dev and build, offline cold start, one schedule from Option 1
- [`docs/itinerary.md`](docs/itinerary.md): gpt-6-astra's write-up of all four Options; Option 1 is the Itinerary
- [`docs/pre-trip-routine.md`](docs/pre-trip-routine.md): get the iPhone and desktop logged in before the Trip
