import midiState from '@/features/midi'
import Storage from '@/features/persist/storage'
import type { MidiStateEvent } from '@/types'
import { useEffect, useState } from 'react'
import { getSessionMinutes, type Session } from './session'

const CLOCK_KEY = 'practice/session-clock'
/** Without any key for so long, e.g. in wait mode, the user is probably not there. */
const IDLE_MS = 60_000

/** How long the user has practiced in the session that started at this time. */
type Clock = { startedAt: number; seconds: number }

function loadSeconds(session: Session): number {
  const clock = Storage.get<Clock>(CLOCK_KEY)
  return clock?.startedAt === session.startedAt ? clock.seconds : 0
}

/** Zero if the time is up. */
export const loadSecondsLeft = (session: Session) =>
  Math.max(0, getSessionMinutes(session) * 60 - loadSeconds(session))

/** Counts while it's running, and returns how many seconds of the session are left. */
export function useSessionClock(session: Session | undefined, isRunning: boolean): number {
  const [secondsLeft, setSecondsLeft] = useState(() => (session ? loadSecondsLeft(session) : 0))
  const startedAt = session?.startedAt
  useEffect(() => {
    if (!session || !isRunning) return
    let lastKey = Date.now()
    const handleMidiEvent = ({ type }: MidiStateEvent) => {
      if (type === 'down') lastKey = Date.now()
    }
    midiState.subscribe(handleMidiEvent)
    const interval = setInterval(() => {
      if (Date.now() - lastKey > IDLE_MS) return
      const seconds = loadSeconds(session) + 1
      Storage.set<Clock>(CLOCK_KEY, { startedAt: session.startedAt, seconds })
      setSecondsLeft(loadSecondsLeft(session))
    }, 1000)
    return () => {
      clearInterval(interval)
      midiState.unsubscribe(handleMidiEvent)
    }
    // Counting a run changes the session, but not its time.
  }, [startedAt, isRunning])
  return secondsLeft
}
