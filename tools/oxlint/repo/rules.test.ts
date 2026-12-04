import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { RuleTester } from 'vite-plus/lint/plugins-dev'
import { describe, it } from 'vite-plus/test'

import { noErrorInstanceInDeepEqualRule } from './assertions.ts'
import { noSplitModuleEntryImportRule } from './no-split-module-entry-import.ts'
import { noLooseTripModuleRule, testFileIsRunRule } from './placement.ts'
import {
  noModuleMockExceptServerFunctionsRule,
  noProcessEnvRule,
} from './seams.ts'
import {
  noSplitModuleSiblingImportRule,
  splitModuleEntryReExportsSiblingsRule,
} from './split-module-entry.ts'

// The split-module rules read the folder a file is in, so their cases name
// real modules: the Trip service, split into Trip.<area>.ts siblings.
const cwd = process.cwd()

const at = (file: string) => path.join(cwd, file)

RuleTester.describe = describe

RuleTester.it = it

const tester = new RuleTester({ cwd })

tester.run('no-split-module-entry-import', noSplitModuleEntryImportRule, {
  valid: [
    {
      code: "import { scheduleWrite } from '@/trip/trip/Trip.guards'",
      filename: at('src/trip/trip/Trip.notes.ts'),
    },
    {
      code: "import { Trip } from '@/trip/trip/Trip'",
      filename: at('src/trip/trip/Trip.notes.test.ts'),
    },
    // trip.functions.ts is no sibling of Trip.ts: the names differ by case.
    {
      code: "import { Trip } from '@/trip/trip/Trip'",
      filename: at('src/trip/trip/trip.functions.ts'),
    },
  ],
  invalid: [
    {
      code: "import { Trip } from '@/trip/trip/Trip'",
      filename: at('src/trip/trip/Trip.notes.ts'),
      errors: [{ messageId: 'entryImport' }],
    },
  ],
})

tester.run('no-split-module-sibling-import', noSplitModuleSiblingImportRule, {
  valid: [
    {
      code: "import { Trip } from '@/trip/trip/Trip'",
      filename: at('src/trip/trip-store/trip-operations.ts'),
    },
    {
      code: "import { requireStay } from '@/trip/trip/Trip.guards'",
      filename: at('src/trip/trip/Trip.stays.ts'),
    },
    {
      code: "import { addedActivity } from '@/trip/trip/Trip.activities.testing'",
      filename: at('src/components/activities.test.ts'),
    },
    {
      code: "import { getHome } from '@/trip/trip/trip.functions'",
      filename: at('src/trip/client/queries.ts'),
    },
  ],
  invalid: [
    {
      code: "import { scheduleWrite } from '@/trip/trip/Trip.guards'",
      filename: at('src/trip/trip-store/trip-operations.ts'),
      errors: [{ messageId: 'siblingImport' }],
    },
    {
      code: "import type { Stay } from '@/trip/domain/domain.stays'",
      filename: at('src/components/stays.tsx'),
      errors: [{ messageId: 'siblingImport' }],
    },
  ],
})

tester.run(
  'split-module-entry-re-exports-siblings',
  splitModuleEntryReExportsSiblingsRule,
  {
    valid: [
      {
        code: [
          "export * from '@/trip/client/drafts.answers'",
          "export * from '@/trip/client/drafts.save'",
          "export { draftTargets } from '@/trip/client/drafts.targets'",
        ].join('\n'),
        filename: at('src/trip/client/drafts.ts'),
      },
      // A module with no siblings is no entry.
      { code: 'export const a = 1', filename: at('src/trip/trip/testing.ts') },
    ],
    invalid: [
      {
        code: "export * from '@/trip/client/drafts.answers'",
        filename: at('src/trip/client/drafts.ts'),
        errors: [
          { messageId: 'missingReExport' },
          { messageId: 'missingReExport' },
        ],
      },
    ],
  },
)

tester.run('no-loose-trip-module', noLooseTripModuleRule, {
  valid: [
    { code: 'export const a = 1', filename: at('src/trip/trip/pins.ts') },
    { code: 'export const a = 1', filename: at('src/lib/trip.ts') },
  ],
  invalid: [
    {
      code: 'export const a = 1',
      filename: at('src/trip/pins.ts'),
      errors: [{ messageId: 'loose' }],
    },
  ],
})

tester.run('test-file-is-run', testFileIsRunRule, {
  valid: [
    { code: 'export {}', filename: at('src/trip/trip/Trip.test.ts') },
    { code: 'export {}', filename: at('scripts/check-spa-shell.test.ts') },
    { code: 'export {}', filename: at('src/trip/trip/testing.ts') },
  ],
  invalid: [
    {
      code: 'export {}',
      filename: at('src/components/notes.test.tsx'),
      errors: [{ messageId: 'notRun' }],
    },
    {
      code: 'export {}',
      filename: at('tests/trip.test.ts'),
      errors: [{ messageId: 'notRun' }],
    },
    {
      code: 'export {}',
      filename: at('src/trip/trip/Trip.spec.ts'),
      errors: [{ messageId: 'notRun' }],
    },
  ],
})

tester.run(
  'no-module-mock-except-server-functions',
  noModuleMockExceptServerFunctionsRule,
  {
    valid: [
      "vi.mock('@/trip/trip/trip.functions', () => ({ getHome: vi.fn() }))",
      'vi.fn()',
    ],
    invalid: [
      {
        code: "vi.mock('@/trip/client/queries')",
        errors: [{ messageId: 'moduleMock' }],
      },
      {
        code: "vi.doMock('idb-keyval', () => ({}))",
        errors: [{ messageId: 'moduleMock' }],
      },
    ],
  },
)

tester.run('no-process-env', noProcessEnvRule, {
  valid: ["import { env } from 'cloudflare:workers'\nenv.ACCESS_AUD"],
  invalid: [
    {
      code: 'process.env.ACCESS_AUD',
      errors: [{ messageId: 'processEnv' }],
    },
  ],
})

tester.run('no-error-instance-in-deep-equal', noErrorInstanceInDeepEqualRule, {
  valid: [
    "assertFailedWith(error, new StayNotFound({ stayId: 'gone' }))",
    "assert.deepStrictEqual({ ...error }, { _tag: 'StayNotFound', stayId: 'gone' })",
    "assert.deepStrictEqual(ticked, new Set(['a']))",
    // Deep equality compares these by content, so they stay allowed.
    'assert.deepStrictEqual(bytes, new Uint16Array([1]))',
    "assert.deepStrictEqual(pattern, new RegExp('a'))",
    "assert.deepStrictEqual(warned, new Warned({ problem: 'late' }))",
    "assert.strictEqual(error._tag, 'StayNotFound')",
  ],
  invalid: [
    {
      code: "assert.deepStrictEqual(error, new StayNotFound({ stayId: 'gone' }))",
      errors: [{ messageId: 'weak' }],
    },
    {
      code: 'assert.deepStrictEqual({ blank, missing }, { blank: new ChecklistTextInvalid({ maxLength: 500 }), missing: [new ChecklistItemNotFound({ itemId })] })',
      errors: [{ messageId: 'weak' }],
    },
    {
      code: "assert.deepStrictEqual(error, new TypeError('bad input'))",
      errors: [{ messageId: 'weak' }],
    },
    {
      code: "assert.deepStrictEqual(error, new globalThis.Error('bad input'))",
      errors: [{ messageId: 'weak' }],
    },
  ],
})

// With no src/ to read, the rule still runs and knows the built-in errors.
new RuleTester({ cwd: mkdtempSync(path.join(tmpdir(), 'no-src-')) }).run(
  'no-error-instance-in-deep-equal, with no src folder',
  noErrorInstanceInDeepEqualRule,
  {
    valid: [
      "assert.deepStrictEqual(error, new StayNotFound({ stayId: 'gone' }))",
    ],
    invalid: [
      {
        code: "assert.deepStrictEqual(error, new TypeError('bad input'))",
        errors: [{ messageId: 'weak' }],
      },
    ],
  },
)

const declared = mkdtempSync(path.join(tmpdir(), 'declared-'))

mkdirSync(path.join(declared, 'src'))

writeFileSync(
  path.join(declared, 'src/errors.ts'),
  [
    '// class Commented extends Error {}',
    'class Plain {}',
    'class Nested extends namespace.errors.BaseError {}',
    'export abstract class Refused extends Schema.TaggedError<Refused>()() {}',
  ].join('\n'),
)

new RuleTester({ cwd: declared }).run(
  'no-error-instance-in-deep-equal, reading the declarations in src',
  noErrorInstanceInDeepEqualRule,
  {
    valid: [
      'assert.deepStrictEqual(actual, new Commented())',
      'assert.deepStrictEqual(actual, new Plain())',
    ],
    invalid: [
      {
        code: 'assert.deepStrictEqual(actual, new Nested())',
        errors: [{ messageId: 'weak' }],
      },
      {
        code: 'assert.deepStrictEqual(actual, new Refused())',
        errors: [{ messageId: 'weak' }],
      },
    ],
  },
)
