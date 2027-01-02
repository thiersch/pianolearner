import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = join(process.cwd(), 'src', 'features', 'offline', 'service-worker.js')

/** Everything needed to practice: the app, the score, exercises, songs, piano and metronome. */
const APP = [
  /^index\.html$/,
  /^manifest\.webmanifest$/,
  /^favicon\.ico$/,
  /^icon-\d+\.png$/,
  /^assets\//,
  /^images\//,
  /^music\/(exercises|songs)\//,
  /^soundfonts\/SalC5Light2\/acoustic_grand_piano\.json$/,
  /^soundfonts\/FluidR3_GM\/(woodblock|agogo)\.json$/,
]
/** Hundreds of megabytes, so only what the user plays is stored. */
const ON_DEMAND = [/^soundfonts\/.+\.json$/]

/** Paths with the hash of their content, in the format of subresource integrity. */
export type FileHashes = Record<string, string>

export function findFiles(dir: string): { app: FileHashes; onDemand: FileHashes } {
  const files = { app: {} as FileHashes, onDemand: {} as FileHashes }
  const paths = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(join(dir, '/').length))
    .map((path) => path.replaceAll('\\', '/'))
    .sort()
  const matches = (patterns: RegExp[], path: string) => patterns.some((p) => p.test(path))
  for (const path of paths) {
    const group = matches(APP, path) ? 'app' : matches(ON_DEMAND, path) ? 'onDemand' : null
    if (!group) continue
    const hash = createHash('sha256').update(readFileSync(join(dir, path)))
    files[group][path] = `sha256-${hash.digest('base64')}`
  }
  return files
}

/** Any changed file changes the script, which is how browsers notice a new version. */
export function createServiceWorker(files: ReturnType<typeof findFiles>): string {
  return `const FILES = ${JSON.stringify(files)}\n${readFileSync(SOURCE, 'utf-8')}`
}

/** Call it when the build is complete, including index.html. */
export function writeServiceWorker(dir: string) {
  const files = findFiles(dir)
  if (!files.app['index.html']) throw new Error(`index.html is missing in ${dir}`)
  writeFileSync(join(dir, 'sw.js'), createServiceWorker(files))
}
