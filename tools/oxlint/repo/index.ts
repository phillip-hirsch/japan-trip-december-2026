import { eslintCompatPlugin } from 'vite-plus/lint/plugins'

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

// Rules for this repository's own conventions. Each message names its fix.
const repoPlugin = eslintCompatPlugin({
  meta: { name: 'repo' },
  rules: {
    'no-error-instance-in-deep-equal': noErrorInstanceInDeepEqualRule,
    'no-loose-trip-module': noLooseTripModuleRule,
    'no-module-mock-except-server-functions':
      noModuleMockExceptServerFunctionsRule,
    'no-process-env': noProcessEnvRule,
    'no-split-module-entry-import': noSplitModuleEntryImportRule,
    'no-split-module-sibling-import': noSplitModuleSiblingImportRule,
    'split-module-entry-re-exports-siblings':
      splitModuleEntryReExportsSiblingsRule,
    'test-file-is-run': testFileIsRunRule,
  },
})

export default repoPlugin
