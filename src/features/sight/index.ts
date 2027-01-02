import { createExerciseMidi } from '@/features/exercises'
import { parseMidi } from '@/features/parsers'
import Storage from '@/features/persist/storage'
import type { Song } from '@/types'
import { createMelody, getSightLevel, type SightLevel } from './melody'
import { recordMelody, type SightProgress, type SightRun } from './progress'

export {
  getSightLevel,
  getSightNotes,
  SIGHT_LEVELS,
  type SightLevel,
  type SightLevelId,
} from './melody'
export * from './progress'

export const SIGHT_KEY = 'sight/progress'
const ID_PREFIX = 'sight/'

export const loadSightProgress = () => Storage.get<SightProgress>(SIGHT_KEY) ?? {}

/** Saves a melody that was played to the end and returns the progress of all levels. */
export function saveMelody(level: SightLevel, run: SightRun): SightProgress {
  const before = loadSightProgress()
  const progress = recordMelody(before, level, run, Date.now())
  if (progress !== before) Storage.set(SIGHT_KEY, progress)
  return progress
}

/** The level of a generated song with this id. */
export const getLevelOfSong = (id: string): SightLevel | undefined =>
  id.startsWith(ID_PREFIX) ? getSightLevel(id.slice(ID_PREFIX.length)) : undefined

export const getSongIdOfLevel = ({ id }: SightLevel): string => ID_PREFIX + id

/** The page to play a new melody. */
export const getMelodyPath = (level: SightLevel): string =>
  `/play?source=generated&id=${getSongIdOfLevel(level)}&random=${Math.floor(Math.random() * 1_000_000)}`

export function createMelodySong(level: SightLevel, seed: number): Song {
  const melody = createMelody(level, seed)
  // The parser would guess the key if it's C.
  return { ...parseMidi(createExerciseMidi(melody)), keySignature: melody.keySignature }
}
