import { mergeProgress, parseProgress, PROGRESS_KEY } from '@/features/progress'

const APP = 'pianolearner'
/** Raise it only if older versions of the app would misread the file, not for additional keys. */
const VERSION = 1

type Section<T> = {
  /** In the localStorage and in the file. */
  key: string
  /** Checks data from a file. Returns undefined if anything about it is wrong. */
  parse: (value: unknown) => T | undefined
  merge: (own: T, loaded: T) => T
}
const section = <T>(definition: Section<T>) => definition as unknown as Section<unknown>

/** Everything that belongs in a backup. */
const SECTIONS = [section({ key: PROGRESS_KEY, parse: parseProgress, merge: mergeProgress })]

export type Store = {
  get: (key: string) => unknown
  set: (key: string, value: unknown) => void
}

export type RestoreResult = 'restored' | 'unchanged' | 'invalid' | 'too-new'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function createBackup(store: Store, now: Date): string {
  const data: Record<string, unknown> = {}
  for (const { key } of SECTIONS) {
    const value = store.get(key)
    if (value != null) data[key] = value
  }
  return JSON.stringify({ app: APP, version: VERSION, savedAt: now.toISOString(), data }, null, 2)
}

/** Merges a backup into the store. Nothing is changed unless the whole file is valid. */
export function restoreBackup(text: string, store: Store): RestoreResult {
  let backup: unknown
  try {
    backup = JSON.parse(text)
  } catch {
    return 'invalid'
  }
  if (!isRecord(backup) || backup.app !== APP || typeof backup.version !== 'number') {
    return 'invalid'
  }
  if (backup.version > VERSION) return 'too-new'
  if (!isRecord(backup.data)) return 'invalid'

  const changes: [key: string, value: unknown][] = []
  for (const { key, parse, merge } of SECTIONS) {
    // Missing in backups from before this data existed.
    if (backup.data[key] === undefined) continue
    const loaded = parse(backup.data[key])
    if (loaded === undefined) return 'invalid'
    const own = store.get(key)
    const merged = own == null ? loaded : merge(own, loaded)
    if (JSON.stringify(merged) !== JSON.stringify(own)) changes.push([key, merged])
  }
  for (const [key, value] of changes) store.set(key, value)
  return changes.length > 0 ? 'restored' : 'unchanged'
}
