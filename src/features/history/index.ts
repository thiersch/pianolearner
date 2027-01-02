import type { FingerMap } from '@/features/fingering'
import Storage from '@/features/persist/storage'
import type { SongNote } from '@/types'
import { recordRun, recordSeconds, type HistoryRun, type PracticeHistory } from './history'

export {
  combineDevices,
  FINGER_DAYS,
  getFingerTrends,
  getItems,
  getWeeks,
  mergeHistory,
  parseHistory,
  type FingerTrend,
  type ItemHistory,
  type Week,
} from './history'

export const HISTORY_KEY = 'practice/history'
/** Not in the backup, otherwise two devices would count as one. */
const DEVICE_KEY = 'practice/device'

export const loadHistory = () => Storage.get<PracticeHistory>(HISTORY_KEY) ?? {}

function getDevice(): string {
  const saved = Storage.get<string>(DEVICE_KEY)
  if (saved) return saved
  const device = Math.random().toString(36).slice(2, 10)
  Storage.set(DEVICE_KEY, device)
  return device
}

export function saveSeconds(seconds: number) {
  Storage.set(HISTORY_KEY, recordSeconds(loadHistory(), getDevice(), seconds, Date.now()))
}

type PlayedNotes = {
  played: Iterable<SongNote>
  missed: Set<SongNote>
  wrong: Map<SongNote, number>
}

/** Saves a rated run through a song or exercise, or a pass through a loop. */
export function saveHistoryRun(
  id: string,
  { played, missed, wrong }: PlayedNotes,
  fingerMap: FingerMap,
  details: Pick<HistoryRun, 'isComplete' | 'speed' | 'waiting'>,
) {
  const run: HistoryRun = { ...details, played: 0, mistakes: 0, fingers: {} }
  for (const note of played) {
    const mistakes = missed.has(note) || wrong.has(note) ? 1 : 0
    run.played++
    run.mistakes += mistakes
    const assignment = fingerMap.get(note)
    if (!assignment) continue
    const finger = (run.fingers[`${assignment.hand}-${assignment.finger}`] ??= [0, 0])
    finger[0]++
    finger[1] += mistakes
  }
  Storage.set(HISTORY_KEY, recordRun(loadHistory(), getDevice(), id, run, Date.now()))
}
