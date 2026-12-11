import { bindings, defineConfig, exports } from 'cf/config'

// Imported as a module, not a path, so `exports.TripStore` is typed.
import * as entrypoint from './src/server.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'japan-trip-december-2026',
    compatibilityDate: '2025-09-02',
    // enable_ctx_exports gives `exports.TripStore` without a binding; it is
    // on by default only from compatibility date 2025-11-17.
    compatibilityFlags: ['nodejs_compat', 'enable_ctx_exports'],
    entrypoint,
    workersDev: true,
    previewUrls: false,
    access: {
      dev: {
        aud: '4a42be9cb2b73a1d0fec42fcf0e6523227a9e4a988fffd69b689b012cfebdf16',
        identity: {
          email: 'phillip@350home.com',
        },
      },
    },
    env: {
      ACCESS_TEAM_DOMAIN: bindings.text(
        'https://phillip-hirsch.cloudflareaccess.com',
      ),
      ACCESS_AUD: bindings.text(
        '4a42be9cb2b73a1d0fec42fcf0e6523227a9e4a988fffd69b689b012cfebdf16',
      ),
      ACCESS_ALLOWED_EMAIL: bindings.text('phillip@350home.com'),
      // Plugin 2 loads .dev.vars only for declared secrets. A declared secret
      // is required on deploy, so the deployed Worker sets it to `false`.
      ACCESS_DEV_SIMULATION: bindings.secret(),
      // The Detail tiles archive, served tile by tile behind the Access gate.
      // `vp run seed-local-tiles` fills the local bucket.
      DETAIL_TILES: bindings.r2({ name: 'japan-trip-detail-tiles' }),
    },
    exports: {
      TripStore: exports.durableObject({
        storage: 'sqlite',
      }),
    },
  },
})
