import type { Exercise } from '@/features/exercises'
import { getPathOf, PRACTICE_PATHS } from './paths'

/** One complete run through an exercise, with all notes of both hands. */
export type Run = {
  /** Percentage of notes that were right the first time. */
  accuracy: number
  /** 1 = the tempo of the exercise */
  speed: number
  /** The app waited for the right keys, so the rhythm is unknown. */
  waiting: boolean
}

export type ExerciseProgress = {
  runs: number
  lastPlayed: number
  lastAccuracy: number
  /** Clean runs in a row at full speed. */
  cleanRuns: number
  /** Runs in a row with many mistakes. */
  failedRuns: number
  mastered: boolean
}
/** By the id of the exercise. */
export type Progress = Record<string, ExerciseProgress>

export type ExerciseStatus = 'new' | 'practicing' | 'mastered' | 'review'

export const CLEAN_ACCURACY = 90
export const CLEAN_RUNS_NEEDED = 2
const FAILED_ACCURACY = 70
const FAILED_RUNS_UNTIL_STUCK = 3
export const REVIEW_AFTER_DAYS = 7
const DAY = 24 * 60 * 60 * 1000

export function recordRun(progress: Progress, id: string, run: Run, now: number): Progress {
  const before = progress[id]
  const isAccurate = run.accuracy >= CLEAN_ACCURACY
  let cleanRuns = before?.cleanRuns ?? 0
  if (isAccurate && run.speed >= 1 && !run.waiting) {
    cleanRuns++
  } else if (!isAccurate && run.speed <= 1) {
    // Mistakes while trying it even faster don't matter.
    cleanRuns = 0
  }
  let failedRuns = before?.failedRuns ?? 0
  if (run.accuracy >= FAILED_ACCURACY) {
    failedRuns = 0
  } else if (run.speed <= 1) {
    failedRuns++
  }
  return {
    ...progress,
    [id]: {
      runs: (before?.runs ?? 0) + 1,
      lastPlayed: now,
      lastAccuracy: run.accuracy,
      cleanRuns,
      failedRuns,
      mastered: (before?.mastered ?? false) || cleanRuns >= CLEAN_RUNS_NEEDED,
    },
  }
}

export function getStatus(progress: Progress, id: string, now: number): ExerciseStatus {
  const own = progress[id]
  if (!own) return 'new'
  if (!own.mastered) return 'practicing'
  const isOld = now - own.lastPlayed >= REVIEW_AFTER_DAYS * DAY
  return isOld || own.cleanRuns === 0 ? 'review' : 'mastered'
}

/** Mastered exercises to play again, the one that wasn't played for the longest time first. */
export function getReviews(progress: Progress, now: number): Exercise[] {
  return PRACTICE_PATHS.flatMap((path) => path.exercises)
    .filter(({ id }) => getStatus(progress, id, now) === 'review')
    .sort((a, b) => progress[a.id].lastPlayed - progress[b.id].lastPlayed)
}

/** All exercises that were ever played, the one that wasn't played for the longest time first. */
export function getLeastRecentlyPlayed(progress: Progress): Exercise[] {
  return PRACTICE_PATHS.flatMap((path) => path.exercises)
    .filter(({ id }) => progress[id])
    .sort((a, b) => progress[a.id].lastPlayed - progress[b.id].lastPlayed)
}

/**
 * What to play after an exercise: first what was started in its path but isn't mastered yet, then the
 * next new one, then those that were skipped, then the other paths.
 */
export function getNextExercise(progress: Progress, id: string): Exercise | undefined {
  const isOpen = (exercise: Exercise) => exercise.id !== id && !progress[exercise.id]?.mastered
  const path = getPathOf(id)
  const steps = path?.exercises ?? []
  const index = steps.findIndex((exercise) => exercise.id === id)
  const pathIndex = path ? PRACTICE_PATHS.indexOf(path) : -1
  const otherPaths = [
    ...PRACTICE_PATHS.slice(pathIndex + 1),
    ...PRACTICE_PATHS.slice(0, Math.max(0, pathIndex)),
  ]
  return (
    steps.slice(0, index).find((exercise) => isOpen(exercise) && progress[exercise.id]) ??
    steps.slice(index + 1).find(isOpen) ??
    steps.find(isOpen) ??
    otherPaths.flatMap(({ exercises }) => exercises).find(isOpen)
  )
}

const isStuck = (own: ExerciseProgress) => own.failedRuns >= FAILED_RUNS_UNTIL_STUCK

export type Suggestion = { exercise: Exercise; kind: 'start' | 'continue' | 'next' }

/** What to practice now, or undefined if every exercise is mastered. */
export function getSuggestion(progress: Progress): Suggestion | undefined {
  const played = PRACTICE_PATHS.flatMap((path) => path.exercises).filter(({ id }) => progress[id])
  if (played.length === 0) return { exercise: PRACTICE_PATHS[0].exercises[0], kind: 'start' }
  const last = played.reduce((a, b) =>
    progress[b.id].lastPlayed > progress[a.id].lastPlayed ? b : a,
  )
  const own = progress[last.id]
  const next = getNextExercise(progress, last.id)
  if (!own.mastered && (!isStuck(own) || !next)) return { exercise: last, kind: 'continue' }
  return next && { exercise: next, kind: progress[next.id] ? 'continue' : 'next' }
}

/** What to do after a run. `next` is missing if every other exercise is mastered. */
export type Advice =
  | { type: 'move-on'; next?: Exercise }
  /** Too many mistakes again and again: something else helps more now. */
  | { type: 'change'; next?: Exercise }
  | { type: 'repeat' }
  | { type: 'stop-waiting' }
  | { type: 'faster' }
  | { type: 'once-more' }

/** Expects the progress after the run was recorded. */
export function getAdvice(progress: Progress, id: string, run: Run): Advice {
  const own = progress[id]
  if (isStuck(own)) return { type: 'change', next: getNextExercise(progress, id) }
  // Trying a mastered exercise faster doesn't have to work.
  const isExperiment = own.mastered && run.speed > 1 && own.cleanRuns > 0
  if (run.accuracy < CLEAN_ACCURACY && !isExperiment) return { type: 'repeat' }
  if (own.mastered && own.cleanRuns > 0) {
    return { type: 'move-on', next: getNextExercise(progress, id) }
  }
  if (run.waiting) return { type: 'stop-waiting' }
  if (run.speed < 1) return { type: 'faster' }
  return { type: 'once-more' }
}

/** Checks progress from a file. Returns undefined if anything about it is wrong. */
export function parseProgress(value: unknown): Progress | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const entries: [string, ExerciseProgress][] = []
  for (const [id, own] of Object.entries(value)) {
    if (typeof own !== 'object' || own === null) return undefined
    const { runs, lastPlayed, lastAccuracy, cleanRuns, failedRuns, mastered } = own
    const numbers = [runs, lastPlayed, lastAccuracy, cleanRuns, failedRuns]
    if (!numbers.every((number) => Number.isFinite(number) && number >= 0)) return undefined
    if (lastAccuracy > 100 || typeof mastered !== 'boolean') return undefined
    entries.push([id, { runs, lastPlayed, lastAccuracy, cleanRuns, failedRuns, mastered }])
  }
  return Object.fromEntries(entries)
}

/** The newer state of every exercise wins, but what was mastered once stays mastered. */
export function mergeProgress(own: Progress, loaded: Progress): Progress {
  const merged = { ...own }
  for (const [id, other] of Object.entries(loaded)) {
    const before = own[id]
    merged[id] = before
      ? {
          ...(other.lastPlayed > before.lastPlayed ? other : before),
          mastered: before.mastered || other.mastered,
        }
      : other
  }
  return merged
}
