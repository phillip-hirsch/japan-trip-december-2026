# Deployment

## Deploy

Push to `main`. When every check in [CI](../.github/workflows/ci.yml) passes, the deploy job waits for Phillip's approval in the `production` environment, then ships the build those checks produced. A failing check deploys nothing, and pull requests never deploy. To approve, open the run on GitHub and choose **Review deployments**.

CI enforces pnpm's one-day minimum release age on every package. The Mac's pnpm config exempts Cloudflare and Vite+ packages from that rule, so a commit made there can lock a release only hours old. When CI refuses a package as too new, wait and rerun the failed job.

Runs on `main` take turns, so deploys go out in push order and a new push never cancels one. A deploy waiting for approval also holds up the checks of later pushes. Approve or reject it to let them through. An approval can wait up to 30 days.

Rerunning an older run can put its older commit back in production, so approve one only to roll back. GitHub allows reruns for 30 days.

The app's stable address is https://japan-trip-december-2026.phillip-b52.workers.dev, and the Worker name is `japan-trip-december-2026`. The deploy publishes the Build Output in `.cloudflare/output/v1`, including the prerendered shell and the TripStore SQLite export. The `production` environment holds the `CLOUDFLARE_API_TOKEN` secret and the `CLOUDFLARE_ACCOUNT_ID` variable, and only accepts deploys from `main`.

The deployed Worker already has `ACCESS_DEV_SIMULATION` set to `false`, and `cf deploy` keeps it. To change it on the existing Worker, run `vp exec cf workers secrets update ACCESS_DEV_SIMULATION --worker japan-trip-december-2026 --type secret_text --text false`. That command needs the Worker to exist. If the Worker is ever recreated, run `cf build`, then `vp exec cf deploy --prebuilt --mode production --secrets-file <file>` for the first deploy, where `<file>` is an untracked JSON file holding `{"ACCESS_DEV_SIMULATION": "false"}`. Never set it to `true`. A dry run of the deploy command uploads nothing and does not check secrets.

## Emergency deploy

The CI deploy above is the normal path. `vp run deploy` is for emergencies, such as a broken deploy job, when CI passed a commit but can't ship it. It deploys `HEAD` from the Mac without an approval, after two checks. The working tree must be clean, and the `check` job must have passed in the latest CI run for `HEAD` on a push to `main`. If either check fails, it refuses and names the reason: uncommitted changes, no CI run for the commit, CI still running, CI failed, or GitHub unreachable. It then installs the packages in the lockfile before building. CI already enforced the release age on that lockfile, so the Mac's exemptions can't put a newer package into production.

The command needs `gh auth login` to read CI runs. It, and every other `cf` command in this doc, also needs `cf auth login`.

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
