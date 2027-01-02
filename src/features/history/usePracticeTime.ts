import midiState from '@/features/midi'
import type { MidiStateEvent } from '@/types'
import { useEffect } from 'react'
import { saveSeconds } from './index'

/** Without any key for so long, the user is only listening or gone. */
const IDLE_MS = 60_000
/** The whole history is written each time, so not every second. */
const SAVE_AFTER_SECONDS = 15

/** Adds to the practice time of today while it's running and the user plays. */
export function usePracticeTime(isRunning: boolean) {
  useEffect(() => {
    if (!isRunning) return
    let lastKey = -Infinity
    let seconds = 0
    const save = () => {
      if (seconds > 0) saveSeconds(seconds)
      seconds = 0
    }
    const handleMidiEvent = ({ type }: MidiStateEvent) => {
      if (type === 'down') lastKey = Date.now()
    }
    midiState.subscribe(handleMidiEvent)
    const interval = setInterval(() => {
      if (Date.now() - lastKey > IDLE_MS) return
      seconds++
      if (seconds >= SAVE_AFTER_SECONDS) save()
    }, 1000)
    window.addEventListener('pagehide', save)
    return () => {
      clearInterval(interval)
      midiState.unsubscribe(handleMidiEvent)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [isRunning])
}
