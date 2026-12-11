# Drop Wrangler; `cf` covers types and secrets, and live logs need no install

The project no longer depends on Wrangler, and `wrangler.jsonc` is gone. ADR 0005 kept Wrangler for three things, and `cf` 1.1 now covers two of them: `cf workers types` generates the Worker types, and `cf workers secrets update` sets a single secret. The third, live logs, is handled without Wrangler in `package.json`. Phillip uses the dashboard's live view. When an agent needs to read the logs, it runs `vp dlx wrangler tail japan-trip-december-2026`, which takes the Worker name and reads no config file. With `cloudflare.config.ts` as the only config, the two files can't drift apart, so the check that compared them is gone too.

## Considered Options

- **Keep Wrangler for live logs only** (ADR 0005): this keeps `wrangler.jsonc`, a second copy of the config, and a check that compares the two, all for a command that's rarely run.
- **`cf observability tail`**: this streams from Workers Logs, which the deployed Worker has turned off. `cf` 1.1's config has no `observability` field, so `cloudflare.config.ts` can't turn it on, and it isn't known whether a dashboard setting would survive `cf deploy`.

## Consequences

- `cf workers types` writes `.cloudflare/types/index.d.ts`, which is git-ignored. `vp install` generates it, and `tsconfig.json` includes it. It gets `Env` from `cloudflare.config.ts` through TypeScript types, so a binding change shows up without regenerating. After changing the compatibility date or flags, or after a workerd update, run `vp run cf-typegen` to refresh the runtime types.
- `TRIP_STORE` names this Worker by a string, so `cf` types its stub without the class. `src/cloudflare-env.d.ts` adds the `TripStore` type. `cf/config` recommends `ctx.exports` for a Worker's own Durable Objects. Moving to it would make that file unnecessary.
- Setting the deployed `ACCESS_DEV_SIMULATION` is `vp exec cf workers secrets update ACCESS_DEV_SIMULATION --worker japan-trip-december-2026 --type secret_text --text false`. You only need it if the Worker is ever recreated, because `cf deploy` keeps the existing value.
- Both ways of reading live logs open a live session: nothing is stored, and they don't need Workers Logs. `vp dlx` downloads whatever Wrangler version is latest and needs its own `wrangler login`. `cf auth login` doesn't carry over.
- `.wrangler/` stays in `.gitignore`, because older checkouts may still have local state there.
