import { execFileSync, spawnSync } from 'node:child_process'

// Plain `node` runs this script and can't resolve the '@/' alias, so imports
// are relative.
import { ciRefusal, type CiRun } from './ci-refusal.ts'

// Runs before `vp run deploy` builds, so a Mac deploy ships only a commit CI
// passed. The Mac's pnpm config exempts some packages from the one-day release
// age that CI enforces (docs/deployment.md).

// Exits at once, unlike the other checkers, which set exitCode, so the rest
// of the script can assume each check passed.
const refuse = (reason: string): never => {
  console.error(`\nDeploy refused. ${reason}\n`)

  process.exit(1)
}

const git = (args: ReadonlyArray<string>) =>
  execFileSync('git', args, { encoding: 'utf8' }).trimEnd()

const changes = git(['status', '--porcelain'])

if (changes !== '')
  refuse(
    `The working tree has uncommitted changes, which CI never checked. Commit and push them, or discard them:\n\n${changes}`,
  )

const sha = git(['rev-parse', 'HEAD'])

const gh = (args: ReadonlyArray<string>) => {
  const result = spawnSync('gh', args, { encoding: 'utf8' })

  if (result.status !== 0)
    refuse(
      `Couldn't ask GitHub about CI for ${sha}: ${(result.stderr || String(result.error)).trim()}`,
    )

  return result.stdout
}

// Only pushes to main, since a pull request run builds the merge ref, not the
// commit itself.
const [latest]: ReadonlyArray<Omit<CiRun, 'jobs'> & { databaseId: number }> =
  JSON.parse(
    gh([
      'run',
      'list',
      '--commit',
      sha,
      '--workflow',
      'ci.yml',
      '--event',
      'push',
      '--limit',
      '1',
      '--json',
      'databaseId,url,status,conclusion',
    ]),
  )

const jobs = (id: number): CiRun['jobs'] =>
  JSON.parse(gh(['run', 'view', String(id), '--json', 'jobs'])).jobs

const refusal = ciRefusal(
  sha,
  latest && { ...latest, jobs: jobs(latest.databaseId) },
)

if (refusal !== undefined) refuse(refusal)
