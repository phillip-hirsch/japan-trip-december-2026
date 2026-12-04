// Options for Oxlint's no-restricted-imports. An override replaces a rule's
// options instead of merging them, so the browser override repeats the
// imports restricted everywhere.

const everywhere = {
  paths: [
    {
      name: 'sonner',
      message:
        'Use the toast component, src/components/ui/toast.tsx, for notifications.',
    },
    {
      name: 'radix-ui',
      message:
        'src/components/ui/ is shadcn/ui on Base UI. Build components on @base-ui/react, like the ones there, not Radix.',
    },
    {
      name: 'next-themes',
      message:
        'The app is dark-only, with its colours in src/styles.css. It has no theme provider.',
    },
    {
      name: '@tanstack/react-router',
      importNames: ['useMatchRoute'],
      message:
        "Mark the current page with Link's own activeOptions and activeProps, as src/components/app-nav.tsx does.",
    },
  ],
  patterns: [
    {
      group: ['@radix-ui/*'],
      message:
        'src/components/ui/ is shadcn/ui on Base UI. Build components on @base-ui/react, like the ones there, not Radix.',
    },
  ],
}

const browserEffectMessage =
  "Browser code may value-import only Predicate, Data and Match from 'effect'; Schema and the Effect runtime cost about 75 KB gzip (docs/research/effect-v4.md). Use `import type`, or move the code to a server module."

/** Files bundled only for the browser. */
export const browserFiles = [
  'src/components/**',
  'src/routes/**',
  'src/trip/client/**',
  'src/hooks/**',
  'src/lib/**',
  'src/map/**',
  'src/offline/**',
  'src/router.tsx',
  'src/start.ts',
  'src/access/connection-status.ts',
  'src/access/server-fn-fetch.ts',
]

/** Tests and their helpers run in Node, so they may import anything. */
export const browserFileExceptions = ['**/*.test.ts', '**/*testing.ts']

export const restrictedImports = everywhere

/** Everything under src/, which the '@/' alias reaches. */
export const srcFiles = ['src/**']

const inSrc = {
  paths: everywhere.paths,
  patterns: [
    ...everywhere.patterns,
    {
      regex: '^\\.\\.?/',
      message:
        "Import from src/ with the '@/' alias: '@/routes/...' for src/routes/....",
    },
  ],
}

export const srcRestrictedImports = inSrc

/** Tests under src/, which drive behaviour through a public seam. */
export const srcTestFiles = ['src/**/*.test.ts']

/**
 * The tests that write SQL: the migration test writes the older shape, and
 * the offers test stores a result as an earlier version recorded it.
 */
export const sqlTestFiles = [
  'src/trip/schedule-store/migrations.test.ts',
  'src/trip/trip/Trip.stay-edit-offers.test.ts',
]

const seamMessage =
  'A test drives behaviour through a public seam (the Trip service, runTripOperation, the Access gate, store start) and reads state back through it, so tables and queries stay uninspected. Only a migration test writes SQL, for the older shape.'

export const srcTestRestrictedImports = {
  paths: inSrc.paths,
  patterns: [
    ...inSrc.patterns,
    {
      regex: '^(effect/sql|@effect/sql-)',
      allowTypeImports: true,
      message: seamMessage,
    },
    {
      regex: '^@/trip/schedule-store/schedule-store',
      allowTypeImports: true,
      message: seamMessage,
    },
  ],
}

export const browserRestrictedImports = {
  paths: [
    ...inSrc.paths,
    {
      name: 'effect',
      allowImportNames: ['Predicate', 'Data', 'Match'],
      allowTypeImports: true,
      message: browserEffectMessage,
    },
    {
      name: '@/trip/domain/domain',
      allowTypeImports: true,
      message:
        'Use `import type` for @/trip/domain/domain in browser code: its values are Effect Schemas, which stay on the server. Browser-safe helpers live beside it, such as @/trip/domain/checklist-items.',
    },
  ],
  patterns: [
    ...inSrc.patterns,
    {
      regex: '^effect/',
      allowTypeImports: true,
      message: browserEffectMessage,
    },
    {
      regex: '^@/trip/domain/domain\\.',
      allowTypeImports: true,
      message:
        'Use `import type` for the domain modules in browser code: their values are Effect Schemas, which stay on the server.',
    },
  ],
}
