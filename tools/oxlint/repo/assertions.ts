import { defineRule } from 'vite-plus/lint/plugins'
import type { ESTree } from 'vite-plus/lint/plugins'

const deepEqualMethods = new Set(['deepStrictEqual', 'deepEqual'])

// Values deep equality does compare by content.
const comparedByContent = new Set([
  'Set',
  'Map',
  'Date',
  'URL',
  'Uint8Array',
  'ArrayBuffer',
])

/** A `new Something(...)` in `node`, or in an object or array literal it holds. */
const constructedIn = (node: ESTree.Node): boolean => {
  if (node.type === 'NewExpression') {
    return !(
      node.callee.type === 'Identifier' &&
      comparedByContent.has(node.callee.name)
    )
  }

  if (node.type === 'ArrayExpression') {
    return node.elements.some(
      (element) => element !== null && constructedIn(element),
    )
  }

  if (node.type === 'ObjectExpression') {
    return node.properties.some(
      (property) =>
        property.type === 'Property' && constructedIn(property.value),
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
              argument.type !== 'SpreadElement' && constructedIn(argument),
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
