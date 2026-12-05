import path from 'node:path'

import { Predicate } from 'effect'
import { defineRule } from 'vite-plus/lint/plugins'
import type { ESTree } from 'vite-plus/lint/plugins'

import {
  aliasOf,
  entryOf,
  importedPath,
  inModule,
  siblingsOf,
} from './split-module.ts'

const sourceOf = (source: ESTree.Node | null | undefined) =>
  source?.type === 'Literal' && Predicate.isString(source.value)
    ? source.value
    : undefined

// The entry is a split module's whole interface, so code outside the module
// keeps working when a piece moves between siblings.
export const noSplitModuleSiblingImportRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow importing a split module sibling (<Module>.<area>.ts) from outside the module.',
    },
    messages: {
      siblingImport:
        "{{sibling}} is a sibling of the split module {{entry}}, which re-exports it. Import from '{{alias}}' instead.",
    },
  },
  create(context) {
    const file = path.resolve(context.filename)

    const check = (
      node: ESTree.Node,
      source: ESTree.Node | null | undefined,
    ) => {
      const specifier = sourceOf(source)

      if (specifier === undefined) return

      const target = importedPath(file, specifier)

      if (target === undefined) return

      const entry = entryOf(target)

      if (entry === undefined || inModule(file, entry)) return

      context.report({
        node,
        messageId: 'siblingImport',
        data: {
          sibling: path.basename(target),
          entry: path.basename(entry),
          alias: aliasOf(entry),
        },
      })
    }

    return {
      ImportDeclaration(node) {
        check(node, node.source)
      },
      ExportNamedDeclaration(node) {
        check(node, node.source)
      },
      ExportAllDeclaration(node) {
        check(node, node.source)
      },
      ImportExpression(node) {
        check(node, node.source)
      },
    }
  },
})

export const splitModuleEntryReExportsSiblingsRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require a split module entry (<Module>.ts) to re-export every sibling (<Module>.<area>.ts).',
    },
    messages: {
      missingReExport:
        "{{entry}} is the entry of a split module, and other modules import only the entry, so it re-exports every sibling. Add `export * from '{{alias}}'`.",
    },
  },
  create(context) {
    const file = path.resolve(context.filename)
    const entry = file.replace(/\.tsx?$/, '')
    const siblings = siblingsOf(entry)

    if (siblings.length === 0) return {}

    const reExported = new Set<string>()

    const record = (source: ESTree.Node | null | undefined) => {
      const specifier = sourceOf(source)

      const target =
        specifier === undefined ? undefined : importedPath(file, specifier)

      if (target !== undefined) reExported.add(target)
    }

    return {
      ExportNamedDeclaration(node) {
        record(node.source)
      },
      ExportAllDeclaration(node) {
        record(node.source)
      },
      'Program:exit'(node) {
        for (const sibling of siblings) {
          if (reExported.has(sibling)) continue

          context.report({
            node,
            messageId: 'missingReExport',
            data: { entry: path.basename(file), alias: aliasOf(sibling) },
          })
        }
      },
    }
  },
})
