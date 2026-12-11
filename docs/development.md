# Development

## Run it locally

```bash
vp install
vp run dev
```

`vp run dev` runs `cf dev` on port 3000. Open http://localhost:3000.

`.dev.vars` is git-ignored. `vp install` creates it from `.dev.vars.example` when it's missing. `cf` loads `ACCESS_DEV_SIMULATION` from that file because `cloudflare.config.ts` declares it as a secret. The local value is `true`. The deployed Worker sets it to `false`, because `cf deploy` refuses to deploy while a declared secret is missing. `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, and `ACCESS_ALLOWED_EMAIL` are text bindings in `cloudflare.config.ts`. `.dev.vars` does not override them.

`vp install` also runs `cf workers types`, which writes the git-ignored `.cloudflare/types/index.d.ts`. It gets `Env` from `cloudflare.config.ts`, so changing a binding needs no regeneration. After changing the compatibility date or flags, or after a workerd update, run `vp run cf-typegen`.

## Checks

```bash
vp check           # format, lint, and typecheck
vp run typecheck   # patched tsc, including Effect diagnostics
vp test            # tests under src/
```

## Map tiles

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

Run it again after adding a place. Locally, the map shows street detail only around Tokyo Station. [Deployment](deployment.md#map-tiles) covers the production bucket.

## App icons

`vp run build-app-manifest` writes the web manifest and its icons to `public/` and the Apple touch icon to `src/icons/`. It reads the name and colors from `src/lib/app-identity.ts` and draws 日本 from the display font. It needs `uv`. Run it after changing either, and commit the result. Every page inlines the touch icon, because Safari fetches link icons without cookies and Access would answer a URL with its login page.

## Build and preview

`vp run build` runs `cf build`. It builds the Worker and prerenders only the SPA shell the service worker answers with offline ([ADR 0006](adr/0006-offline-cold-start-uses-a-precached-spa-shell.md)), fetching it through the preview's Access simulation. The build fails if the client output holds any other HTML, or if the shell contains an email address or loader data (`scripts/prerender.ts`). `vp preview` serves that build with the same Access simulation.
