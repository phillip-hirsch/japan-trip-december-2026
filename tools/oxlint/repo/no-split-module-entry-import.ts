import path from 'node:path'

import { Predicate } from 'effect'
import { defineRule } from 'vite-plus/lint/plugins'
import type { ESTree } from 'vite-plus/lint/plugins'

import { entryOf, importedPath } from './split-module.ts'

// A split module's entry, such as src/trip/trip/Trip.ts, re-exports its
// siblings, such as Trip.stays.ts. A sibling that imports the entry closes a
// cycle, which fails when the modules load. Tests and *.testing.ts helpers
// are not re-exported, so they may import the entry.
export const noSplitModuleEntryImportRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow a split module sibling (<Module>.<area>.ts) from importing its entry (<Module>.ts).',
    },
    messages: {
      entryImport:
        '{{sibling}} is a sibling of the split module {{entry}}, which re-exports it, so importing {{entry}} here closes a cycle that fails when the modules load. Import from the sibling that defines what you need, or move the shared piece into the area-shared sibling (such as Trip.shared.ts).',
    },
  },
  create(context) {
    const file = path.resolve(context.filename)
    const entry = entryOf(file)

    if (entry === undefined) return {}

    const check = (
      node: ESTree.Node,
      source: ESTree.Node | null | undefined,
    ) => {
      if (source?.type !== 'Literal' || !Predicate.isString(source.value))
        return

      if (importedPath(file, source.value) !== entry) return

      context.report({
        node,
        messageId: 'entryImport',
        data: {
          sibling: path.basename(file),
          entry: path.basename(entry) + path.extname(file),
        },
      })
    }

    return {
      ImportDeclaration(node) {
        if (node.importKind !== 'type') check(node, node.source)
      },
      ExportNamedDeclaration(node) {
        if (node.exportKind !== 'type') check(node, node.source)
      },
      ExportAllDeclaration(node) {
        if (node.exportKind !== 'type') check(node, node.source)
      },
      ImportExpression(node) {
        check(node, node.source)
      },
    }
  },
})
