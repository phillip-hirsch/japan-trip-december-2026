import { assert, describe, it } from '@effect/vitest'

import { ciRefusal } from './ci-refusal.ts'

const sha = '06a3be1e7a264c9a096724daa15e872943223171'

const url =
  'https://github.com/phillip-hirsch/japan-trip-december-2026/actions/runs/1'

describe('ciRefusal', () => {
  it('allows a commit whose CI check passed, even with the deploy job waiting', () => {
    assert.isUndefined(
      ciRefusal(sha, {
        url,
        status: 'waiting',
        conclusion: '',
        jobs: [
          { name: 'check', status: 'completed', conclusion: 'success' },
          { name: 'deploy', status: 'waiting', conclusion: '' },
        ],
      }),
    )
  })

  it('refuses a commit CI never ran on', () => {
    assert.include(ciRefusal(sha, undefined), `No CI run for ${sha}`)
  })

  it('refuses while the CI check is still running, and links the run', () => {
    const refusal = ciRefusal(sha, {
      url,
      status: 'in_progress',
      conclusion: '',
      jobs: [{ name: 'check', status: 'in_progress', conclusion: '' }],
    })

    assert.include(refusal, 'CI is still running')
    assert.include(refusal, url)
  })

  it('refuses when the CI check failed, and links the run', () => {
    const refusal = ciRefusal(sha, {
      url,
      status: 'completed',
      conclusion: 'failure',
      jobs: [{ name: 'check', status: 'completed', conclusion: 'failure' }],
    })

    assert.include(refusal, 'CI failed')
    assert.include(refusal, url)
  })

  it('refuses a run that ended before its check job ran as failed', () => {
    assert.include(
      ciRefusal(sha, {
        url,
        status: 'completed',
        conclusion: 'startup_failure',
        jobs: [],
      }),
      'CI failed',
    )
  })
})
