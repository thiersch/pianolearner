import { useTexts } from '@/features/i18n'
import midiState from '@/features/midi'
import type { MidiStateEvent } from '@/types'
import { useEffect, useRef, useState } from 'react'
import { useSessionClock } from './clock'
import {
  applyStep,
  BREAK_SECONDS,
  getBreakKey,
  getOtherStep,
  type HandsFreeStep,
} from './hands-free'
import { PartTitle } from './PartTitle'
import { getCurrentPart, type Session } from './session'

/** The last notes of a run must not trigger anything. */
const IGNORE_AFTER_RUN_MS = 1500
/** Nor must a key that bounces. */
const IGNORE_AFTER_STOP_MS = 300

type HandsFreeBreakProps = {
  session: Session
  step: HandsFreeStep
  /** Nothing was played, so the user may be gone. Waits for a key instead of counting down. */
  isNothingPlayed?: boolean
  /** More about the step than the title of the song. */
  details?: React.ReactNode
  onStep: (step: HandsFreeStep) => void
}

/** Counts down to the next run. Large, and controlled by the outer keys of the piano. */
export function HandsFreeBreak({
  session,
  step,
  isNothingPlayed = false,
  details,
  onStep,
}: HandsFreeBreakProps) {
  const texts = useTexts().handsFree
  const [isStopped, setStopped] = useState(isNothingPlayed)
  const [seconds, setSeconds] = useState(BREAK_SECONDS)
  const secondsLeft = useSessionClock(session, !isStopped)
  // At sight, the next run is another melody, unless this one wasn't played.
  const isSight = getCurrentPart(session)?.kind === 'sight' && !isNothingPlayed
  const getLabel = (step: HandsFreeStep) =>
    (isSight && texts.sightSteps[step as keyof typeof texts.sightSteps]) || texts.steps[step]
  const otherStep = getOtherStep(session, step)

  const ignoreUntil = useRef(0)
  useEffect(() => {
    ignoreUntil.current = Date.now() + IGNORE_AFTER_RUN_MS
  }, [])

  const isDone = useRef(false)
  const go = (step: HandsFreeStep) => {
    if (isDone.current) return
    isDone.current = true
    onStep(step)
  }
  const stop = () => {
    ignoreUntil.current = Date.now() + IGNORE_AFTER_STOP_MS
    setStopped(true)
  }
  const handleKey = (key: 'lowest' | 'highest') => {
    if (key === 'highest') {
      go(step)
    } else if (isStopped) {
      go(otherStep)
    } else {
      stop()
    }
  }
  // The result may still be evaluated when the break begins, so always use the latest step.
  const latest = useRef({ go, handleKey, step })
  useEffect(() => {
    latest.current = { go, handleKey, step }
  })

  useEffect(() => {
    const timeouts = new Set<ReturnType<typeof setTimeout>>()
    const handleMidiEvent = ({ type, note }: MidiStateEvent) => {
      const key = type === 'down' ? getBreakKey(note) : undefined
      if (!key || Date.now() < ignoreUntil.current) return
      // Afterwards, so that the key doesn't count as the first one of the next run.
      timeouts.add(setTimeout(() => latest.current.handleKey(key)))
    }
    midiState.subscribe(handleMidiEvent)
    return () => {
      timeouts.forEach(clearTimeout)
      midiState.unsubscribe(handleMidiEvent)
    }
  }, [])

  useEffect(() => {
    if (isStopped) return
    const end = Date.now() + BREAK_SECONDS * 1000
    const interval = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setSeconds(left)
      if (left === 0) latest.current.go(latest.current.step)
    }, 200)
    return () => clearInterval(interval)
  }, [isStopped])

  const next = getCurrentPart(applyStep(session, step, 0))
  return (
    <section
      aria-label={texts.title}
      data-testid="hands-free-break"
      className="rounded-xl bg-violet-100 p-5 text-gray-900"
    >
      <div className="flex items-center gap-5">
        <div className="min-w-0 flex-1">
          <p role="status" className="text-lg font-medium text-violet-900">
            {isStopped ? (isNothingPlayed ? texts.nothingPlayed : texts.stopped) : texts.next}
          </p>
          <p className="mt-1 text-3xl font-semibold">{getLabel(step)}</p>
          {next && (
            <p className="mt-1 text-xl">
              <PartTitle part={next} />
            </p>
          )}
          {details && <div className="text-xl">{details}</div>}
        </div>
        {!isStopped && (
          <div
            role="timer"
            className="flex size-24 shrink-0 items-center justify-center rounded-full bg-violet-600 text-5xl font-bold text-white tabular-nums"
          >
            {seconds}
          </div>
        )}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <KeyButton
          keyName={texts.lowestKey}
          action={isStopped ? getLabel(otherStep) : texts.stop}
          onClick={() => handleKey('lowest')}
        />
        <KeyButton
          keyName={texts.highestKey}
          action={isStopped ? getLabel(step) : texts.goOn}
          onClick={() => handleKey('highest')}
        />
      </div>
      <p className="mt-4 text-base text-gray-700">
        {secondsLeft > 0 ? texts.timeLeft(Math.ceil(secondsLeft / 60)) : texts.timeUp}
      </p>
    </section>
  )
}

type KeyButtonProps = { keyName: string; action: string; onClick: () => void }

function KeyButton({ keyName, action, onClick }: KeyButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded-lg border-2 border-violet-300 bg-white p-3 text-center hover:bg-violet-50"
    >
      <span className="block text-base text-gray-600">{keyName}</span>
      <span className="mt-0.5 block text-xl font-semibold">{action}</span>
    </button>
  )
}
