// The latest CI run for a commit, as `gh run list` and `gh run view` report it.
export type CiRun = {
  readonly url: string
  readonly status: string
  readonly conclusion: string
  readonly jobs: ReadonlyArray<{
    readonly name: string
    readonly status: string
    readonly conclusion: string
  }>
}

// Why `vp run deploy` won't ship this commit, or undefined when it may.
export const ciRefusal = (sha: string, run: CiRun | undefined) => {
  if (run === undefined)
    return `No CI run for ${sha}. Push it to main and wait for CI to pass.`

  const running = `CI is still running for ${sha}. Wait for it to pass: ${run.url}`

  const failed = (conclusion: string) =>
    `CI failed for ${sha} (${conclusion}). Fix it and push again: ${run.url}`

  // Only the check job counts, so a run waiting for deploy approval, or whose
  // deploy failed, still passed. A run that ended without it failed.
  const check = run.jobs.find(({ name }) => name === 'check')

  if (check === undefined)
    return run.status === 'completed' ? failed(run.conclusion) : running

  if (check.status !== 'completed') return running

  if (check.conclusion !== 'success') return failed(check.conclusion)

  return undefined
}
