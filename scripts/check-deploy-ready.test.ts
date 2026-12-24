import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { assert, describe, it } from '@effect/vitest'

import { throwawayRepo } from './testing.ts'

const checker = fileURLToPath(
  new URL('./check-deploy-ready.ts', import.meta.url),
)

describe('check-deploy-ready', () => {
  it('refuses uncommitted changes before asking GitHub about CI, and lists them', () => {
    const { root, env, git } = throwawayRepo('deploy-ready-')

    writeFileSync(join(root, 'committed.md'), 'base')
    git(['add', '.'])
    git(['commit', '-q', '-m', 'base'])
    writeFileSync(join(root, 'committed.md'), 'edited')
    writeFileSync(join(root, 'new.md'), 'new')

    // The repository has no remote, so asking GitHub would fail with its own
    // message.
    const run = spawnSync(process.execPath, [checker], {
      cwd: root,
      env,
      encoding: 'utf8',
    })

    assert.strictEqual(run.status, 1)
    assert.include(run.stderr, 'uncommitted changes')
    assert.include(run.stderr, ' M committed.md\n?? new.md')
    assert.notInclude(run.stderr, 'GitHub')
  })
})
