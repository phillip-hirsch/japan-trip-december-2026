import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { onTestFinished } from '@effect/vitest'

// The environment without Git variables a parent process, such as a hook, may
// have set (GIT_DIR, GIT_INDEX_FILE, GIT_CONFIG_PARAMETERS), which would point
// git at another repository or add config.
const inheritedEnv = { ...process.env }

for (const name of Object.keys(inheritedEnv))
  if (name.toUpperCase().startsWith('GIT_')) delete inheritedEnv[name]

// A throwaway repository that ignores the machine's global and system Git
// config (signing, hooks, line endings), removed when the test finishes. Run
// a checker in it as its own process, with env.
export const throwawayRepo = (prefix: string) => {
  const sandbox = mkdtempSync(join(tmpdir(), prefix))

  onTestFinished(() => rmSync(sandbox, { recursive: true, force: true }))

  const root = join(sandbox, 'repo')

  const globalConfig = join(sandbox, 'gitconfig')

  mkdirSync(root)
  writeFileSync(globalConfig, '')

  const env = {
    ...inheritedEnv,
    GIT_CONFIG_GLOBAL: globalConfig,
    GIT_CONFIG_NOSYSTEM: '1',
  }

  const git = (args: ReadonlyArray<string>, input = '') =>
    execFileSync('git', args, {
      cwd: root,
      env,
      input,
      encoding: 'utf8',
    }).trim()

  git(['init', '-q'])
  git(['config', 'user.email', 'test@example.com'])
  git(['config', 'user.name', 'Test'])

  return { root, env, git }
}
