# Deployment

## Deploy

`vp run deploy` runs `cf build`, then `cf deploy --prebuilt --mode production`, to https://japan-trip-december-2026.phillip-b52.workers.dev, the app's stable address. The Worker name is `japan-trip-december-2026`. That publishes the Build Output in `.cloudflare/output/v1`, including the prerendered shell and the TripStore SQLite export. You need `cf auth login`.

The deployed Worker already has `ACCESS_DEV_SIMULATION` set to `false`, and `cf deploy` keeps it. To change it on the existing Worker, run `vp exec cf workers secrets update ACCESS_DEV_SIMULATION --worker japan-trip-december-2026 --type secret_text --text false`. That command needs the Worker to exist. If the Worker is ever recreated, run `cf build`, then `vp exec cf deploy --prebuilt --mode production --secrets-file <file>` for the first deploy, where `<file>` is an untracked JSON file holding `{"ACCESS_DEV_SIMULATION": "false"}`. Never set it to `true`. A dry run of the deploy command uploads nothing and does not check secrets.

## Logs

Live logs come two ways, both live only, with nothing stored and no need for Workers Logs:

- **Dashboard**: the Worker's live log view in the Cloudflare dashboard. Use this for watching requests yourself.
- **Terminal**: `vp dlx wrangler tail japan-trip-december-2026`, with `--format json` for output a script or agent can read. Wrangler isn't a dependency, so this downloads it and needs its own `wrangler login`. Use this when an agent needs to read the Worker's output.

## Map tiles

The map needs the Detail tiles archive in the production R2 bucket. Before the first deploy, create the bucket with `vp exec cf r2 buckets create --name japan-trip-detail-tiles --location-hint apac`, then run `vp run build-map-tiles` and `vp run upload-tiles`. Upload again whenever you rebuild the extracts. Until the archive is in the bucket, every map shows its "can't load" placeholder ([#37](https://github.com/phillip-hirsch/japan-trip-december-2026/issues/37)).

## Access

Sign-in is Cloudflare Access, an email one-time PIN for one address. `src/server.ts` checks the assertion. Access is Worker-level: the team is `phillip-hirsch.cloudflareaccess.com`, the policy allows only phillip@350home.com, and the application and global sessions last one month.

`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, and `ACCESS_ALLOWED_EMAIL` are text bindings in `cloudflare.config.ts`, not secrets. `ACCESS_AUD` is the Access application's AUD tag. It also appears in `worker.access.dev`. If the application is ever recreated, update both places, or the gate refuses every request ([#14](https://github.com/phillip-hirsch/japan-trip-december-2026/issues/14), [ADR 0002](adr/0002-cloudflare-access-instead-of-in-app-login.md)).

Shortening a session also ends existing logins older than the new duration, and lengthening it again doesn't bring them back, so redo the [pre-trip routine](pre-trip-routine.md) after any session change ([#22](https://github.com/phillip-hirsch/japan-trip-december-2026/issues/22)).
