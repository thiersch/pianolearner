import type { SongConfig, SongSource, TrackSetting } from '@/types'

const SUFFIX = '/settings'
const LOCAL_PREFIX = 'local/'
/** Recordings have no id, they are the id. Their settings aren't worth keeping. */
const MAX_ID_LENGTH = 300
const FOLDER_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\//

export const getSettingsKey = (id: string) => `${id}${SUFFIX}`

/** Folders have a different random id on every device, so local songs are known by their file name. */
export function getSettingsId(id: string, source: SongSource): string {
  return source === 'local' ? LOCAL_PREFIX + id.slice(id.indexOf('/') + 1) : id
}

/** The ids of all songs with settings that are worth keeping. */
export function getSongIds(keys: string[]): string[] {
  return keys
    .filter((key) => key.endsWith(SUFFIX) && key.length > SUFFIX.length)
    .map((key) => key.slice(0, -SUFFIX.length))
    .filter((id) => id.length <= MAX_ID_LENGTH)
}

/** What is saved of a track. The rest comes from the MIDI file. */
type SavedTrack = Pick<TrackSetting, 'hand' | 'sound' | 'instrument'>
/** Settings in the browser or in a file. What is missing gets its default when opening the song. */
export type SavedSongSettings = Partial<Omit<SongConfig, 'tracks'>> & {
  tracks?: Record<string, Partial<SavedTrack>>
}

type Check = (value: unknown) => boolean
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isBoolean: Check = (value) => typeof value === 'boolean'
const isNumber: Check = (value) => Number.isFinite(value)
const isString: Check = (value) => typeof value === 'string'
const isOneOf =
  (...options: unknown[]): Check =>
  (value) =>
    options.includes(value)
const isObjectOf =
  (checks: Record<string, Check>): Check =>
  (value) =>
    isRecord(value) && Object.entries(checks).every(([key, check]) => check(value[key]))

const TRACK_CHECKS: Record<keyof SavedTrack, Check> = {
  hand: isOneOf('left', 'right', 'none'),
  sound: isBoolean,
  instrument: isString,
}
const CHECKS: Record<keyof Omit<SongConfig, 'tracks'>, Check> = {
  left: isBoolean,
  right: isBoolean,
  waiting: isBoolean,
  countdownEnabled: isBoolean,
  transpose: isNumber,
  loop: isObjectOf({ enabled: isBoolean, range: isObjectOf({ start: isNumber, end: isNumber }) }),
  autoTempo: isBoolean,
  metronome: isObjectOf({
    enabled: isBoolean,
    volume: isNumber,
    speed: isNumber,
    emphasizeFirst: isBoolean,
  }),
  visualization: isOneOf('falling-notes', 'sheet', 'score'),
  noteLabels: isString,
  coloredNotes: isBoolean,
  fingering: isOneOf('off', 'numbers', 'colors'),
  handShifts: isBoolean,
  fingerOverrides: (value) => isRecord(value) && Object.values(value).every(isOneOf(1, 2, 3, 4, 5)),
  practiceFingers: (value) =>
    Array.isArray(value) && value.every((key) => /^(left|right)-[1-5]$/.test(key)),
  skipMissedNotes: isBoolean,
  keySignature: isString,
  changedAt: isNumber,
}

/** Only the known fields, or undefined if one of them is wrong. */
function pickValid(value: unknown, checks: Record<string, Check>) {
  if (!isRecord(value)) return undefined
  const entries = Object.keys(checks)
    .filter((key) => value[key] != null)
    .map((key) => [key, value[key]] as const)
  return entries.every(([key, field]) => checks[key](field))
    ? Object.fromEntries(entries)
    : undefined
}

/** Checks the settings of one song. Returns undefined if anything about them is wrong. */
export function parseSongSettings(value: unknown): SavedSongSettings | undefined {
  const settings = pickValid(value, CHECKS)
  if (!settings) return undefined
  const { tracks = {} } = value as Record<string, unknown>
  if (!isRecord(tracks)) return undefined
  const parsed = Object.entries(tracks).map(
    ([id, track]) => [id, pickValid(track, TRACK_CHECKS)] as const,
  )
  if (parsed.some(([, track]) => !track)) return undefined
  return { ...settings, tracks: Object.fromEntries(parsed) as SavedSongSettings['tracks'] }
}

/**
 * The settings that the user changed last win. Without a time, the song was only opened or its
 * settings are from before the time was saved. Corrected fingers of both are kept.
 */
export function mergeSongSettings<T extends SavedSongSettings>(own: T, loaded: T): T {
  const isNewer = (loaded.changedAt ?? 0) > (own.changedAt ?? 0)
  const [older, newer] = isNewer ? [own, loaded] : [loaded, own]
  // Starting with `own` keeps the order of its keys, so that equal settings look equal as JSON.
  const merge = <V extends object>(a?: V, b?: V, c?: V): V => ({ ...a, ...b, ...c }) as V
  const trackIds = Object.keys({ ...own.tracks, ...loaded.tracks })
  return {
    ...merge(own, older, newer),
    fingerOverrides: merge(own.fingerOverrides, older.fingerOverrides, newer.fingerOverrides),
    tracks: Object.fromEntries(
      trackIds.map((id) => [id, merge(own.tracks?.[id], older.tracks?.[id], newer.tracks?.[id])]),
    ),
  }
}

/** Settings of local songs used to be saved per folder. Call it before reading any settings. */
export function migrateLocalSongSettings(storage: Storage) {
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)!)
  for (const id of getSongIds(keys)) {
    if (!FOLDER_ID.test(id)) continue
    const oldKey = getSettingsKey(id)
    const newKey = getSettingsKey(getSettingsId(id, 'local'))
    try {
      const old = JSON.parse(storage.getItem(oldKey)!)
      const current = JSON.parse(storage.getItem(newKey) ?? 'null')
      storage.setItem(newKey, JSON.stringify(current ? mergeSongSettings(current, old) : old))
      storage.removeItem(oldKey)
    } catch (e) {
      console.error(e)
    }
  }
}
