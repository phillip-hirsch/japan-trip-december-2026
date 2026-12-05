import { defineRule } from 'vite-plus/lint/plugins'

const serverFunctions = '@/trip/trip/trip.functions'

const mockMethods = new Set(['mock', 'doMock'])

// A test builds the module under test for real and substitutes only its
// dependencies. A hook test can't reach the server through a layer, so it
// replaces the server-function transport, and nothing else.
export const noModuleMockExceptServerFunctionsRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description: `Disallow vi.mock of any module but ${serverFunctions}.`,
    },
    messages: {
      moduleMock: `The only module a test mocks is the server-function transport, '${serverFunctions}', in a hook test. Substitute any other dependency through a layer or Effect.provideService.`,
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node

        if (
          callee.type !== 'MemberExpression' ||
          callee.object.type !== 'Identifier' ||
          callee.object.name !== 'vi' ||
          callee.property.type !== 'Identifier' ||
          !mockMethods.has(callee.property.name)
        ) {
          return
        }

        const [module] = node.arguments

        if (module?.type === 'Literal' && module.value === serverFunctions) {
          return
        }

        context.report({ node, messageId: 'moduleMock' })
      },
    }
  },
})

// Bindings and secrets are typed on the Worker's `env`; `process.env` holds
// none of them and has no types.
export const noProcessEnvRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow process.env in app code.',
    },
    messages: {
      processEnv:
        "App code reads the Worker's typed environment: `import { env } from 'cloudflare:workers'`, in a server module. Declare a new binding in cloudflare.config.ts.",
    },
  },
  create(context) {
    return {
      MemberExpression(node) {
        if (
          node.object.type === 'Identifier' &&
          node.object.name === 'process' &&
          node.property.type === 'Identifier' &&
          node.property.name === 'env'
        ) {
          context.report({ node, messageId: 'processEnv' })
        }
      },
    }
  },
})
