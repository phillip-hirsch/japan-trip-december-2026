import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { defineRule } from 'vite-plus/lint/plugins'
import type { ESTree } from 'vite-plus/lint/plugins'

const deepEqualMethods = new Set(['deepStrictEqual', 'deepEqual'])

// A class declaration at the start of a line, so one in a comment is not
// read, whose superclass ends in Error however it is qualified.
const errorClassDeclaration =
  /^[ \t]*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+(\w+)\s+extends\s+(?:[\w$]+\.)*\w*Error\b/gm

// A folder or file the scan can't read declares nothing, so the rule falls
// back to names ending in Error rather than failing the lint run.
const entriesOf = (directory: string) => {
  try {
    return readdirSync(directory, { withFileTypes: true })
  } catch {
    return []
  }
}

const textOf = (file: string) => {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

const namesDeclaredIn = (directory: string): ReadonlyArray<string> =>
  entriesOf(directory).flatMap((entry) => {
    const file = path.join(directory, entry.name)

    if (entry.isDirectory()) return namesDeclaredIn(file)

    return entry.isFile() && /\.tsx?$/.test(entry.name)
      ? Array.from(
          textOf(file).matchAll(errorClassDeclaration),
          ([, name]) => name,
        )
      : []
  })

const errorClassesBySrc = new Map<string, ReadonlySet<string>>()

/** The names of the error classes src/ declares, read once per lint run. */
const errorClassesOf = (cwd: string) => {
  const src = path.join(cwd, 'src')
  const known = errorClassesBySrc.get(src)

  if (known !== undefined) return known

  const names = new Set(namesDeclaredIn(src))

  errorClassesBySrc.set(src, names)

  return names
}

/** `Error` for both `new Error()` and `new globalThis.Error()`. */
const constructorNameOf = (callee: ESTree.Node) =>
  callee.type === 'Identifier'
    ? callee.name
    : callee.type === 'MemberExpression' &&
        !callee.computed &&
        callee.property.type === 'Identifier'
      ? callee.property.name
      : undefined

/** A constructed error in `node`, or in an object or array literal it holds. */
const errorConstructedIn = (
  node: ESTree.Node,
  isError: (name: string) => boolean,
): boolean => {
  if (node.type === 'NewExpression') {
    const name = constructorNameOf(node.callee)

    return name !== undefined && isError(name)
  }

  if (node.type === 'ArrayExpression') {
    return node.elements.some(
      (element) => element !== null && errorConstructedIn(element, isError),
    )
  }

  if (node.type === 'ObjectExpression') {
    return node.properties.some(
      (property) =>
        property.type === 'Property' &&
        errorConstructedIn(property.value, isError),
    )
  }

  return false
}

// Deep equality compares two errors by name and message alone, and a tagged
// error's message doesn't hold its fields. `assert.deepStrictEqual(error,
// new StayNotFound({ stayId: 'gone' }))` passes whatever stayId the error
// carries.
export const noErrorInstanceInDeepEqualRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow comparing a constructed error with assert.deepStrictEqual.',
    },
    messages: {
      weak: "assert.{{method}} compares errors by name and message alone, so this passes whatever the error carries. Use assertFailedWith(actual, expected) from '@/trip/trip/testing', or compare the fields: `{ ...error }` against a plain object.",
    },
  },
  create(context) {
    // Built-in errors end in Error. The app's own are whatever src/ declares.
    const isError = (name: string) =>
      name.endsWith('Error') || errorClassesOf(context.cwd).has(name)

    return {
      CallExpression(node) {
        const { callee } = node

        if (
          callee.type !== 'MemberExpression' ||
          callee.object.type !== 'Identifier' ||
          callee.object.name !== 'assert' ||
          callee.property.type !== 'Identifier' ||
          !deepEqualMethods.has(callee.property.name)
        ) {
          return
        }

        if (
          !node.arguments.some(
            (argument) =>
              argument.type !== 'SpreadElement' &&
              errorConstructedIn(argument, isError),
          )
        ) {
          return
        }

        context.report({
          node,
          messageId: 'weak',
          data: { method: callee.property.name },
        })
      },
    }
  },
})
