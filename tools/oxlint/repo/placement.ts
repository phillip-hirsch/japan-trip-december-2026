import path from 'node:path'

import { defineRule } from 'vite-plus/lint/plugins'

import { testRoots } from './test-files.ts'

const repoPath = (cwd: string, filename: string) =>
  path.relative(cwd, path.resolve(cwd, filename)).split(path.sep).join('/')

// src/trip has one folder per service, plus domain, catalogue and client for
// what they share.
export const noLooseTripModuleRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow a module directly in src/trip.',
    },
    messages: {
      loose:
        '{{file}} sits loose in src/trip. Move it into the folder of the service that owns it (such as src/trip/trip or src/trip/schedule-store), or into domain, catalogue or client when several services share it.',
    },
  },
  create(context) {
    const file = repoPath(context.cwd, context.filename)

    if (!/^src\/trip\/[^/]+$/.test(file)) return {}

    return {
      Program(node) {
        context.report({ node, messageId: 'loose', data: { file } })
      },
    }
  },
})

// `vp test` runs only the files `testInclude` matches, so a test named or
// placed any other way would pass by never running.
export const testFileIsRunRule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description: 'Require a test file to be one `vp test` runs.',
    },
    messages: {
      notRun:
        '`vp test` never runs {{file}}: it runs only *.test.ts files under {{roots}}. Rename it to *.test.ts and keep it beside the module it tests.',
    },
  },
  create(context) {
    const file = repoPath(context.cwd, context.filename)

    if (!/\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) return {}

    if (
      file.endsWith('.test.ts') &&
      testRoots.some((root) => file.startsWith(`${root}/`))
    ) {
      return {}
    }

    return {
      Program(node) {
        context.report({
          node,
          messageId: 'notRun',
          data: { file, roots: testRoots.join(', ') },
        })
      },
    }
  },
})
