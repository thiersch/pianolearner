import Storage from '@/features/persist/storage'
import { recordPass, type HandTracks, type Pass, type SongsProgress } from './song-progress'

export { getLessonStep, isLessonStep, isLessonStepDone, type LessonStep } from './lesson'
export {
  getNextStep,
  getPracticeStep,
  getSongStatus,
  getStepRange,
  isStepDone,
  mergeSongsProgress,
  parseSongsProgress,
  type PracticeStep,
  type SongProgress,
  type SongsProgress,
  type SongStatus,
} from './song-progress'

export const SONGS_PROGRESS_KEY = 'songs/progress'

/** By the id from `getSettingsId`. */
export const loadSongsProgress = () => Storage.get<SongsProgress>(SONGS_PROGRESS_KEY) ?? {}

/** Saves a pass in the browser and returns the progress of this song. */
export function savePass(id: string, pass: Pass, tracks: HandTracks) {
  const songs = loadSongsProgress()
  const progress = recordPass(songs[id], pass, tracks, Date.now())
  if (progress && progress !== songs[id]) {
    Storage.set(SONGS_PROGRESS_KEY, { ...songs, [id]: progress })
  }
  return progress
}
