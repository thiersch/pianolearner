import Storage from '@/features/persist/storage'
import { getAdvice, recordRun, type Advice, type Progress, type Run } from './progress'

export { getPathOf, PRACTICE_PATHS, type PracticePath } from './paths'
export {
  CLEAN_ACCURACY,
  CLEAN_RUNS_NEEDED,
  getReviews,
  getStatus,
  getSuggestion,
  REVIEW_AFTER_DAYS,
  type Advice,
  type ExerciseStatus,
  type Progress,
} from './progress'

const STORAGE_KEY = 'exercises/progress'

export function loadProgress(): Progress {
  return Storage.get<Progress>(STORAGE_KEY) ?? {}
}

/** Saves a complete run in the browser and returns what to do next. */
export function saveRun(id: string, run: Run): Advice {
  const progress = recordRun(loadProgress(), id, run, Date.now())
  Storage.set(STORAGE_KEY, progress)
  return getAdvice(progress, id, run)
}
