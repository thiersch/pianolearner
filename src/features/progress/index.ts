import Storage from '@/features/persist/storage'
import { getAdvice, recordRun, type Advice, type Progress, type Run } from './progress'

export { getPathOf, PRACTICE_PATHS, type PracticePath } from './paths'
export {
  CLEAN_ACCURACY,
  CLEAN_RUNS_NEEDED,
  getLeastRecentlyPlayed,
  getNextExercise,
  getReviews,
  getStatus,
  getSuggestion,
  mergeProgress,
  parseProgress,
  REVIEW_AFTER_DAYS,
  type Advice,
  type ExerciseProgress,
  type ExerciseStatus,
  type Progress,
} from './progress'

export const PROGRESS_KEY = 'exercises/progress'

export function loadProgress(): Progress {
  return Storage.get<Progress>(PROGRESS_KEY) ?? {}
}

/** Saves a complete run in the browser and returns what to do next. */
export function saveRun(id: string, run: Run): Advice {
  const progress = recordRun(loadProgress(), id, run, Date.now())
  Storage.set(PROGRESS_KEY, progress)
  return getAdvice(progress, id, run)
}
