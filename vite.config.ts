import { recommended as effectRecommended } from '@effect/tsgo/oxlint-presets'
import { devtools } from '@tanstack/devtools-vite'
import { defineConfig, lazyPlugins } from 'vite-plus'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'

import { checkClientBundle } from './scripts/check-client-bundle.ts'
import { checkPrerenderedHtml } from './scripts/prerender.ts'

import { generatedFiles } from './scripts/generated-files.ts'
import { serviceWorker, shellPage } from './scripts/service-worker.ts'

import {
  browserFileExceptions,
  browserFiles,
  browserRestrictedImports,
  restrictedImports,
  sqlTestFiles,
  srcFiles,
  srcRestrictedImports,
  srcTestFiles,
  srcTestRestrictedImports,
} from './tools/oxlint/repo/restricted-imports.ts'
import { testInclude } from './tools/oxlint/repo/test-files.ts'
import effectTsconfig from './tsconfig.effect.json' with { type: 'json' }

// tsconfig.effect.json is the single Effect diagnostics policy. The patched tsc
// reads it directly; Oxlint gets the same severities as effecttsgo/* rules
// (floatingEffect -> effecttsgo/floating-effect, cryptoRandomUUID ->
// effecttsgo/crypto-random-uuid). Warnings and suggestions never fail a gate.
const toKebabCase = (name: string) =>
  name.replace(
    /[A-Z]+(?![a-z])|[A-Z]/g,
    (word, index: number) => (index ? '-' : '') + word.toLowerCase(),
  )

const effectLintRules = Object.fromEntries(
  Object.entries(
    effectTsconfig.compilerOptions.plugins[0].diagnosticSeverity,
  ).map(([diagnostic, severity]) => [
    `effecttsgo/${toKebabCase(diagnostic)}`,
    severity === 'error' || severity === 'off' ? severity : 'warn',
  ]),
)

const agentToolingIgnores = [
  '.agent/**',
  '.agents/**',
  '.claude/**',
  '.codex/**',
  '.continue/**',
  '.cursor/**',
  '.gemini/**',
  '.opencode/**',
  '.pi/**',
  '.roo/**',
  '.windsurf/**',
  'tools/oxlint/anti-slop/**',
]

const config = defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
  fmt: {
    semi: false,
    singleQuote: true,
    trailingComma: 'all',
    printWidth: 80,
    sortPackageJson: false,
    ignorePatterns: [
      ...agentToolingIgnores,
      '.vite-hooks/**',
      ...generatedFiles,
    ],
  },
  lint: {
    extends: [effectRecommended],
    jsPlugins: [
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
      { name: 'anti-slop', specifier: './tools/oxlint/anti-slop/index.ts' },
      {
        name: 'anti-slop-effect',
        specifier: './tools/oxlint/anti-slop/effect/index.ts',
      },
      { name: 'repo', specifier: './tools/oxlint/repo/index.ts' },
    ],
    ignorePatterns: [...agentToolingIgnores, 'worker-configuration.d.ts'],
    rules: {
      ...effectLintRules,
      'vite-plus/prefer-vite-plus-imports': 'error',
      'oxc/no-accumulating-spread': 'error',
      'anti-slop/no-array-filter-map': 'error',
      'anti-slop/no-reduce-accumulator-copy': 'error',
      'anti-slop/no-chained-type-assertions': 'error',
      'anti-slop/no-conditional-empty-object-spread': 'error',
      'anti-slop/no-known-value-widening': 'error',
      'anti-slop/no-module-mocking': 'error',
      'anti-slop/no-object-parameters': 'error',
      'anti-slop/no-reflect-apply': 'error',
      'anti-slop/no-reflect-get': 'error',
      'anti-slop/no-runtime-typeof': 'error',
      'anti-slop/no-shape-in-symbol-names': 'error',
      'anti-slop/no-unknown-parameters': 'error',
      'anti-slop/no-unknown-returns': 'error',
      'anti-slop/no-unknown-type-aliases': 'error',
      'anti-slop/no-unsafe-dictionary-type': 'error',
      'anti-slop/no-widen-then-assert': 'error',
      'anti-slop/require-readable-spacing': 'error',
      'anti-slop/require-safety-comment-for-type-assertion': 'error',
      'anti-slop-effect/no-manual-effect-error-tag': 'error',
      'anti-slop-effect/no-manual-tag-comparison': 'error',
      'anti-slop-effect/no-manual-tagged-construction': 'error',
      'anti-slop-effect/no-service-constructor-imports': 'error',
      'anti-slop-effect/prefer-effect-match': 'error',
      'repo/no-error-instance-in-deep-equal': 'error',
      'repo/no-loose-trip-module': 'error',
      'repo/no-module-mock-except-server-functions': 'error',
      'repo/no-split-module-entry-import': 'error',
      'repo/no-split-module-sibling-import': 'error',
      'repo/split-module-entry-re-exports-siblings': 'error',
      'repo/test-file-is-run': 'error',
      'no-restricted-imports': ['error', restrictedImports],
    },
    // A later override wins, and each replaces the rule's options whole.
    overrides: [
      {
        files: srcFiles,
        rules: {
          'no-restricted-imports': ['error', srcRestrictedImports],
          'repo/no-process-env': 'error',
        },
      },
      {
        files: browserFiles,
        excludeFiles: browserFileExceptions,
        rules: {
          'no-restricted-imports': ['error', browserRestrictedImports],
        },
      },
      {
        files: srcTestFiles,
        excludeFiles: sqlTestFiles,
        rules: {
          'no-restricted-imports': ['error', srcTestRestrictedImports],
        },
      },
    ],
    options: { typeAware: true, typeCheck: true },
  },
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
  // MapLibre's docs ask TanStack Start apps to bundle it, avoiding CJS
  // resolution issues. The map itself never renders on the server.
  ssr: { noExternal: ['maplibre-gl'] },
  // Works around TanStack Router #7740. The Worker answers the shell header
  // only while prerendering, and the prerender runs in workerd, which never
  // sees Start's flag. Defining the flag in the Worker build lets the service
  // worker ask for the shell (ADR 0006). Never define TSS_SHELL, which would
  // turn every page into the shell.
  environments: {
    ssr: { define: { 'process.env.TSS_PRERENDERING': JSON.stringify('true') } },
  },
  test: { include: testInclude },
  // Tests run the Effect services in Node; the Worker and UI plugins are only
  // for dev and build (the Cloudflare plugin cannot start under Vitest).
  plugins: lazyPlugins(() => {
    if (process.env.VITEST) return []

    return [
      devtools(),
      cloudflare({ viteEnvironment: { name: 'ssr' } }),
      tailwindcss(),
      // Prerenders through the local preview, whose Access dev simulation
      // passes the gate as it does for `cf dev`.
      tanstackStart({
        pages: [shellPage],
        prerender: {
          enabled: true,
          crawlLinks: false,
          autoStaticPathsDiscovery: false,
          autoSubfolderIndex: false,
        },
      }),
      viteReact({ compiler: true }),
      checkClientBundle(),
      checkPrerenderedHtml(),
      serviceWorker(),
    ]
  }),
})

export default config
