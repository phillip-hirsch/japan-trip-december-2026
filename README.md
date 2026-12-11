# Japan, December 2026

[![CI](https://github.com/phillip-hirsch/japan-trip-december-2026/actions/workflows/ci.yml/badge.svg)](https://github.com/phillip-hirsch/japan-trip-december-2026/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A personal travel companion web app for one trip: Phillip's two weeks in Japan, December 6–20, 2026. It planned the route before the Trip, and during it, it shows each day's plan on his iPhone, even with no signal.

The app runs on Cloudflare Workers behind Cloudflare Access, and one person uses it. The code is public so others can read it, learn from it or fork it.

<table>
  <tr>
    <td><img src="docs/images/today.png" alt="Home on December 11, showing Today: day 6 of 15, the morning visit and its notes" width="260"></td>
    <td><img src="docs/images/schedule.png" alt="The Schedule page with the Trip note and the first Stay, three nights in Tokyo" width="260"></td>
    <td><img src="docs/images/map.png" alt="The map of central Japan, with the Trip's train moves drawn along the real rail lines between Tokyo, Kanazawa and Kyoto" width="260"></td>
  </tr>
  <tr>
    <td align="center">Today</td>
    <td align="center">Schedule</td>
    <td align="center">Map</td>
  </tr>
</table>

## Features

- **Today on Home.** During the Trip, Home opens on the current Day in Tokyo time and moves to the next one at Tokyo midnight. Before the Trip, it counted down the days.
- **One Schedule.** Stays, all 15 Days, and the fixed points of the Trip: arrival, a morning visit, a birthday, and departure. The Schedule started as a copy of the [Itinerary](docs/itinerary.md) and changes as plans do.
- **Day pages.** Each Day has its Activities in Phillip's own order, with optional Tokyo times, notes and Pins.
- **Stay edits.** Split a Stay, merge two, move the date between them, or change a Stay's Base. The Schedule refuses an edit that breaks its rules and says why.
- **Hotel details and Pins.** Each Stay keeps its hotel's name, address and confirmation number. A Pin comes from a pasted Google Maps link or a drop on the map.
- **Notes and a Checklist.** A Trip note, Stay notes and Day notes, plus a Checklist with reminder dates.
- **Map.** Train moves follow the real rail lines, from Japan's national rail data, when the route is known. The full-screen map shows every Stay, Pin and move.
- **Offline.** The app installs to the iPhone Home Screen. With no connection, it opens from a cold start and shows the Schedule, every Day, the Checklist and notes from what the phone kept. The map draws all of Japan offline, with street detail wherever it was viewed online. Editing pauses until the connection returns.
- **Sync.** Every device catches up when the app opens, regains focus or reconnects. A save that can't reach the server keeps its text in the field, marked "not saved", with a Retry button.

[`GLOSSARY.md`](GLOSSARY.md) defines the capitalized terms.

## Status

All four phases are live. The spec is [issue #1](https://github.com/phillip-hirsch/japan-trip-december-2026/issues/1).

| Phase       | What it covers                                                                | Status |
| ----------- | ----------------------------------------------------------------------------- | ------ |
| 1. Plan     | Four candidate Itineraries from gpt-6-astra, compared on a map. Option 1 won. | Done   |
| 2. Schedule | The Schedule, Day pages, notes, the Checklist and sync                        | Live   |
| 3. Bookings | Activities, Hotel details, Stay edits, Pins and the full-screen map           | Live   |
| 4. Offline  | The Home Screen app, offline reading and the offline map                      | Live   |

After the choice in Phase 1, the app dropped comparing and choosing Itineraries and kept one Schedule ([ADR 0007](docs/adr/0007-one-schedule-created-from-option-1.md)).

## Tech stack

- [TanStack Start](https://tanstack.com/start) and [React](https://react.dev/) 19, with file routes in `src/routes`
- [Effect](https://effect.website/) 4 for the Trip service and the Access gate, tested with `@effect/vitest`
- [Cloudflare Workers](https://developers.cloudflare.com/workers/), with the Schedule in a SQLite [Durable Object](https://developers.cloudflare.com/durable-objects/) near Japan ([ADR 0001](docs/adr/0001-durable-object-sqlite-for-schedule-data.md)) and the map's street detail in R2
- [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) for sign-in, with no login code in the app ([ADR 0002](docs/adr/0002-cloudflare-access-instead-of-in-app-login.md))
- Cloudflare's `cf` CLI for dev, build and deploy, configured by `cloudflare.config.ts` ([ADR 0005](docs/adr/0005-use-cf-cli-for-dev-and-build.md), [ADR 0008](docs/adr/0008-drop-wrangler.md))
- [MapLibre GL](https://maplibre.org/) with [Protomaps](https://protomaps.com/) tiles in a dark style
- [Serwist](https://serwist.pages.dev/) for the service worker that keeps the app usable offline ([ADR 0006](docs/adr/0006-offline-cold-start-uses-a-precached-spa-shell.md))
- [Tailwind CSS](https://tailwindcss.com/) 4, dark only, with shadcn/ui on [Base UI](https://base-ui.com/)
- [Vite+](https://viteplus.dev/) (`vp`) and pnpm

## Getting started

You need Node.js 26.15 or later and [Vite+](https://viteplus.dev/). Vite+ downloads the pnpm version the project pins.

```bash
git clone https://github.com/phillip-hirsch/japan-trip-december-2026.git
cd japan-trip-december-2026
vp install
vp run dev
```

Open http://localhost:3000. Locally, a simulation stands in for Cloudflare Access, so you're signed in as the app's one user. The local store creates the Schedule from the Itinerary on first start.

The local map shows street detail only around Tokyo Station, and only after you seed the local tile bucket. [`docs/development.md`](docs/development.md) covers that, the build, and the rest of the local setup.

### Checks

```bash
vp check           # format, lint and typecheck
vp run typecheck   # patched tsc, including Effect diagnostics
vp test            # tests under src/
vp run build       # the production build, which also checks the browser bundle
```

CI runs the same checks on every pull request.

## Project structure

```text
src/
  routes/       /, /schedule, /schedule/$date, /map, /checklist
  trip/         one folder per service, plus what they share
    domain/         types, calendar, limits and Schedule rules shared by browser and server
    catalogue/      places, stations, rail lines and rail geometry
    itinerary/      the Itinerary, Option 1
    trip/           the Trip service, its runtime, server functions and tests
    trip-store/     the Trip store Durable Object and Trip writes
    schedule-store/ SQL queries and migrations
    detail-tiles/   the Detail tiles archive
    location-links/ the Google Maps link resolver
    client/         React Query, Drafts and route params
  access/       the Access gate
  components/   UI, maps, tab bar and sidebar
  server.ts     the Worker entry
scripts/        map tiles, rail geometry, the display font, the app manifest, the prerender and build checks
docs/           ADRs, the Itinerary write-up and guides
```

## Documentation

- [`docs/development.md`](docs/development.md): local setup, map tiles, app icons and the build
- [`docs/deployment.md`](docs/deployment.md): deploying, logs, the R2 tile bucket and Cloudflare Access
- [`docs/pre-trip-routine.md`](docs/pre-trip-routine.md): getting the iPhone and desktop signed in before the Trip
- [`docs/adr`](docs/adr): architecture decisions
- [`docs/itinerary.md`](docs/itinerary.md): gpt-6-astra's write-up of all four Itinerary options
- [`GLOSSARY.md`](GLOSSARY.md): the domain language

## Privacy

The Itinerary and the docs are in git. The Schedule, Checklist, notes and bookings live only in the deployed Durable Object, never in commits ([ADR 0007](docs/adr/0007-one-schedule-created-from-option-1.md)). The build fails if the prerendered page holds an email address or loader data.

## Contributing

This is a personal project, and it doesn't accept outside contributions. Pull requests from outside contributors will be closed without review, and the issue tracker holds only the maintainer's own planning. You're welcome to fork it under the [license](LICENSE) and adapt it for your own trip.

## License

[MIT](LICENSE) © 2026 Phillip Hirsch

## Acknowledgments

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, through [Protomaps](https://protomaps.com/)
- Rail lines from 「国土数値情報（鉄道データ）」（国土交通省）, the national rail data of Japan's Ministry of Land, Infrastructure, Transport and Tourism, edited for this app
- Headings in [Shippori Mincho](https://fonts.google.com/specimen/Shippori+Mincho)
