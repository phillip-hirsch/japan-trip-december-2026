import { readdirSync } from 'node:fs'
import path from 'node:path'

// A module over the pre-commit size limit splits into `<Module>.<area>.ts`
// siblings, such as src/trip/trip/Trip.stays.ts. `<Module>.ts` stays the
// entry: it re-exports every sibling, and other modules import only it.

// Suffixes that don't name an area. Tests and *.testing.ts helpers are not
// re-exported, and .server and .functions are TanStack Start's own suffixes.
const notAreas = new Set(['test', 'testing', 'server', 'functions'])

const moduleExtensions = ['.ts', '.tsx']

// Read from the directory rather than with existsSync, which ignores case on
// macOS and would take trip.functions.ts for a sibling of Trip.ts.
const namesIn = (directory: string) => {
  try {
    return readdirSync(directory)
  } catch {
    return []
  }
}

const withoutExtension = (file: string) => file.replace(/\.tsx?$/, '')

/** The area siblings of the split module whose entry is `entry`, a path without extension. */
export const siblingsOf = (entry: string) => {
  const directory = path.dirname(entry)
  const prefix = `${path.basename(entry)}.`

  return namesIn(directory).flatMap((name) => {
    const extension = path.extname(name)
    const stem = path.basename(name, extension)
    const area = stem.slice(prefix.length)

    return moduleExtensions.includes(extension) &&
      stem.startsWith(prefix) &&
      area !== '' &&
      !area.includes('.') &&
      !notAreas.has(area)
      ? [path.join(directory, stem)]
      : []
  })
}

/**
 * The entry, as a path without extension, of the split module that `file`
 * is an area sibling of. Undefined for any other file.
 */
export const entryOf = (file: string) => {
  const module = withoutExtension(file)
  const parts = path.basename(module).split('.')

  if (parts.length < 2 || notAreas.has(parts.at(-1) ?? '')) return undefined

  const directory = path.dirname(module)
  const names = namesIn(directory)

  return moduleExtensions.some((extension) =>
    names.includes(parts[0] + extension),
  )
    ? path.join(directory, parts[0])
    : undefined
}

/** Whether `file` is the split module's entry, one of its siblings or one of its tests. */
export const inModule = (file: string, entry: string) =>
  path.dirname(file) === path.dirname(entry) &&
  (withoutExtension(file) === entry ||
    path.basename(file).startsWith(`${path.basename(entry)}.`))

/** Where an import of `source` from `file` lands, without extension. */
export const importedPath = (file: string, source: string) => {
  const srcRoot = file.slice(0, file.lastIndexOf(`${path.sep}src${path.sep}`))

  const target = source.startsWith('@/')
    ? path.join(srcRoot, 'src', source.slice(2))
    : source.startsWith('.')
      ? path.resolve(path.dirname(file), source)
      : undefined

  return target === undefined ? undefined : withoutExtension(target)
}

/** How a module under src/ is imported: `@/trip/trip/Trip`. */
export const aliasOf = (module: string) => {
  const marker = `${path.sep}src${path.sep}`

  return `@/${module
    .slice(module.lastIndexOf(marker) + marker.length)
    .split(path.sep)
    .join('/')}`
}
