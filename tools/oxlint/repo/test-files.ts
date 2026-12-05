/** The folders whose *.test.ts files `vp test` runs. */
export const testRoots = ['src', 'scripts', 'tools/oxlint/repo']

/** Vitest's `test.include`. */
export const testInclude = testRoots.map((root) => `${root}/**/*.test.ts`)
