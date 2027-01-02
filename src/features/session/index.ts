import Storage from '@/features/persist/storage'
import { getDay, getStreak, mergeDays, type PracticeDays } from './days'
import { isSessionCurrent, type Session } from './session'

export { mergeDays, parseDays } from './days'
export {
  countHardMeasures,
  countLoop,
  countRun,
  createSession,
  getCurrentPart,
  getPartPath,
  goToNextPart,
  isPartDone,
  isPartStarted,
  pickSong,
  SESSION_MINUTES,
  type PartKind,
  type Session,
  type SessionMinutes,
  type SessionPart,
} from './session'

const SESSION_KEY = 'practice/session'
export const DAYS_KEY = 'practice/days'

export function loadSession(): Session | undefined {
  const session = Storage.get<Session>(SESSION_KEY)
  return session && isSessionCurrent(session, Date.now()) ? session : undefined
}

export function saveSession(session: Session | undefined) {
  if (session) {
    Storage.set(SESSION_KEY, session)
  } else {
    Storage.delete(SESSION_KEY)
  }
}

const loadDays = () => Storage.get<PracticeDays>(DAYS_KEY) ?? []

export const loadStreak = () => getStreak(loadDays(), Date.now())

/** Remembers that the user practiced today. */
export function savePracticeDay() {
  const days = loadDays()
  const today = getDay(Date.now())
  if (!days.includes(today)) Storage.set(DAYS_KEY, mergeDays(days, [today]))
}
