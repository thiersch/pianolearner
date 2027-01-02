import { EAR_KEY, mergeEarProgress, parseEarProgress } from '@/features/ear'
import { HISTORY_KEY, mergeHistory, parseHistory } from '@/features/history'
import {
  getSettingsKey,
  getSongIds,
  mergeSongSettings,
  parseSongSettings,
  type SavedSongSettings,
} from '@/features/persist/song-settings'
import { mergeProgress, parseProgress, PROGRESS_KEY } from '@/features/progress'
import { mergeReadingProgress, parseReadingProgress, READING_KEY } from '@/features/reading'
import { DAYS_KEY, mergeDays, parseDays } from '@/features/session'
import { mergeSightProgress, parseSightProgress, SIGHT_KEY } from '@/features/sight'
import {
  mergeSongsProgress,
  parseSongsProgress,
  SONGS_PROGRESS_KEY,
} from '@/features/song-progress'

const APP = 'pianolearner'
/** Raise it only if older versions of the app would misread the file, not for additional keys. */
const VERSION = 1

type Change = [key: string, value: unknown]
type Section = {
  /** In the file. */
  key: string
  /** What to save, or undefined if there is nothing. */
  read: (store: Store) => unknown
  /** The changes that merge data from a file into the store. Undefined if the data is wrong. */
  restore: (store: Store, value: unknown) => Change[] | undefined
}

/** Data with a single key, which is the same in the file. */
function section<T>(
  key: string,
  /** Checks data from a file. Returns undefined if anything about it is wrong. */
  parse: (value: unknown) => T | undefined,
  merge: (own: T, loaded: T) => T,
): Section {
  return {
    key,
    read: (store) => store.get(key) ?? undefined,
    restore: (store, value) => {
      const loaded = parse(value)
      if (loaded === undefined) return undefined
      const own = store.get(key) as T | null
      return [[key, own == null ? loaded : merge(own, loaded)]]
    },
  }
}

/** By the id of the song, unlike in the store where each song has its own key. */
const songSettings: Section = {
  key: 'songs/settings',
  read: (store) => {
    const entries = getSongIds(store.keys()).flatMap((id) => {
      const settings = parseSongSettings(store.get(getSettingsKey(id)))
      return settings ? [[id, settings] as const] : []
    })
    return entries.length > 0 ? Object.fromEntries(entries) : undefined
  },
  restore: (store, value) => {
    if (!isRecord(value)) return undefined
    const changes: Change[] = []
    for (const [id, settings] of Object.entries(value)) {
      const loaded = parseSongSettings(settings)
      if (!loaded) return undefined
      const key = getSettingsKey(id)
      const own = store.get(key) as SavedSongSettings | null
      changes.push([key, own ? mergeSongSettings(own, loaded) : loaded])
    }
    return changes
  },
}

/** Everything that belongs in a backup. */
const SECTIONS = [
  section(PROGRESS_KEY, parseProgress, mergeProgress),
  section(DAYS_KEY, parseDays, mergeDays),
  songSettings,
  section(SONGS_PROGRESS_KEY, parseSongsProgress, mergeSongsProgress),
  section(READING_KEY, parseReadingProgress, mergeReadingProgress),
  section(SIGHT_KEY, parseSightProgress, mergeSightProgress),
  section(EAR_KEY, parseEarProgress, mergeEarProgress),
  section(HISTORY_KEY, parseHistory, mergeHistory),
]

export type Store = {
  get: (key: string) => unknown
  keys: () => string[]
  set: (key: string, value: unknown) => void
}

export type RestoreResult = 'restored' | 'unchanged' | 'invalid' | 'too-new'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function createBackup(store: Store, now: Date): string {
  const data: Record<string, unknown> = {}
  for (const { key, read } of SECTIONS) {
    const value = read(store)
    if (value !== undefined) data[key] = value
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

  const changes: Change[] = []
  for (const { key, restore } of SECTIONS) {
    // Missing in backups from before this data existed.
    if (backup.data[key] === undefined) continue
    const restored = restore(store, backup.data[key])
    if (!restored) return 'invalid'
    changes.push(
      ...restored.filter(
        ([key, value]) => JSON.stringify(value) !== JSON.stringify(store.get(key)),
      ),
    )
  }
  for (const [key, value] of changes) store.set(key, value)
  return changes.length > 0 ? 'restored' : 'unchanged'
}
