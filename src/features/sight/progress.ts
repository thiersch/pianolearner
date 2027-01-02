import { isKnown, type ReadingProgress } from '@/features/reading'
import { getSightNotes, SIGHT_LEVELS, type SightLevel } from './melody'

export type LevelProgress = {
  /** How many different melodies were played to the end. */
  melodies: number
  lastPlayed: number
  /** The last melody. Playing it again isn't playing at sight. */
  seed: number
  /** Good melodies in a row, up to GOOD_MELODIES. */
  streak: number
  /** Once mastered, a level stays mastered. */
  mastered: boolean
}
/** By the id of the level. */
export type SightProgress = Record<string, LevelProgress>

/** So many melodies in a row have to go well. */
export const GOOD_MELODIES = 3
export const GOOD_ACCURACY = 90

export type SightRun = {
  seed: number
  /** In percent. */
  accuracy: number
  speed: number
  waiting: boolean
}

/** Only the first time through a melody counts. Returns the same progress if nothing changes. */
export function recordMelody(
  progress: SightProgress,
  { id }: SightLevel,
  { seed, accuracy, speed, waiting }: SightRun,
  now: number,
): SightProgress {
  const before = progress[id]
  if (before?.seed === seed) return progress
  const oldStreak = before?.streak ?? 0
  const isInTempo = speed >= 1 && !waiting
  // A good melody at a slower tempo is no step back, but no step forward either.
  const streak =
    accuracy < GOOD_ACCURACY ? 0 : isInTempo ? Math.min(oldStreak + 1, GOOD_MELODIES) : oldStreak
  return {
    ...progress,
    [id]: {
      melodies: (before?.melodies ?? 0) + 1,
      lastPlayed: now,
      seed,
      streak,
      mastered: !!before?.mastered || streak >= GOOD_MELODIES,
    },
  }
}

/** The first level that isn't mastered, or the last one. */
export const getSuggestedSightLevel = (progress: SightProgress): SightLevel =>
  SIGHT_LEVELS.find(({ id }) => !progress[id]?.mastered) ?? SIGHT_LEVELS[SIGHT_LEVELS.length - 1]

/** Notes of the level that the user can't read without trouble yet. */
export const countUnknownNotes = (level: SightLevel, reading: ReadingProgress): number =>
  getSightNotes(level).filter((note) => !isKnown(reading, note)).length

/** The first level to work on whose notes can be read already. If all are mastered, the last one. */
export function getReadySightLevel(
  progress: SightProgress,
  reading: ReadingProgress,
): SightLevel | undefined {
  const open = SIGHT_LEVELS.filter(({ id }) => !progress[id]?.mastered)
  if (open.length === 0) return SIGHT_LEVELS[SIGHT_LEVELS.length - 1]
  return open.find((level) => countUnknownNotes(level, reading) === 0)
}

/** Checks progress from a file. Returns undefined if anything about it is wrong. */
export function parseSightProgress(value: unknown): SightProgress | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const entries: [string, LevelProgress][] = []
  for (const [id, own] of Object.entries(value)) {
    if (typeof own !== 'object' || own === null) return undefined
    const { melodies, lastPlayed, seed, streak, mastered } = own
    const numbers = [melodies, lastPlayed, seed, streak]
    if (!numbers.every((number) => Number.isFinite(number) && number >= 0)) return undefined
    if (streak > GOOD_MELODIES || typeof mastered !== 'boolean') return undefined
    entries.push([id, { melodies, lastPlayed, seed, streak, mastered }])
  }
  return Object.fromEntries(entries)
}

/** The newer state of every level wins, but nothing mastered is lost. */
export function mergeSightProgress(own: SightProgress, loaded: SightProgress): SightProgress {
  const merged = { ...own }
  for (const [id, other] of Object.entries(loaded)) {
    const mine = own[id]
    const newer = !mine || other.lastPlayed > mine.lastPlayed ? other : mine
    merged[id] = { ...newer, mastered: other.mastered || !!mine?.mastered }
  }
  return merged
}
