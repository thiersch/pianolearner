import { AppBar, MarketingFooter } from '@/components'
import {
  countHeard,
  EAR_LEVELS,
  getEarItem,
  getShownKey,
  loadEarProgress,
  playEarKey,
  QUESTIONS,
  saveEarProgress,
  startEarRound,
  type EarLevel,
  type EarRound,
} from '@/features/ear'
import { usePracticeTime } from '@/features/history/usePracticeTime'
import { useTexts } from '@/features/i18n'
import midiState from '@/features/midi'
import { usePersistedState } from '@/features/persist'
import {
  countRun,
  getCurrentPart,
  getPartPath,
  goToNextPart,
  isPartDone,
  loadSession,
  savePracticeDay,
  saveSession,
  type Session,
} from '@/features/session'
import { loadSecondsLeft, useSessionClock } from '@/features/session/clock'
import { applyStep, getBreakKey, planStep, type HandsFreeStep } from '@/features/session/hands-free'
import { HandsFreeBreak } from '@/features/session/HandsFreeBreak'
import { useHandsFree } from '@/features/session/useHandsFree'
import { useKeySound, useSynth } from '@/features/synth'
import { useEventListener, useWakeLock } from '@/hooks'
import type { MidiStateEvent } from '@/types'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Piano } from '../notes/Piano'
import { useQuestionSound } from './useQuestionSound'

const BUTTON =
  'cursor-pointer rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:cursor-default disabled:opacity-50'
const SECONDARY_BUTTON =
  'cursor-pointer rounded-md border border-violet-300 px-4 py-2 text-sm font-medium text-violet-900 hover:bg-violet-100'
/** Between the last key of a question and the next one. */
const PAUSE_MS = 1200

/** The current part of the daily session, if it's about ear training. */
function getEarPart(session: Session | undefined) {
  const part = session && getCurrentPart(session)
  return part?.kind === 'ear' ? part : undefined
}

export default function EarPage() {
  const texts = useTexts().ear
  const { synth, loading, error } = useSynth('acoustic_grand_piano')
  const [levelId, setLevelId] = usePersistedState('ear/level', EAR_LEVELS[0].id)
  const [searchParams] = useSearchParams()
  // The daily session asks for a level, until the user chooses another one.
  const [requestedId, setRequestedId] = useState(searchParams.get('level'))
  const findLevel = (wanted: string | null) => EAR_LEVELS.find(({ id }) => id === wanted)
  const level = findLevel(requestedId) ?? findLevel(levelId) ?? EAR_LEVELS[0]
  const chooseLevel = (level: EarLevel) => {
    setRequestedId(null)
    setLevelId(level.id)
  }
  const navigate = useNavigate()
  const [hasRandomPart] = usePersistedState('exercises/random-part', false)
  const [session, setSession] = useState(loadSession)
  const part = getEarPart(session)
  const [progress, setProgress] = useState(loadEarProgress)
  const [round, setRound_] = useState<EarRound>()
  // Two keys can arrive before the next render.
  const roundRef = useRef<EarRound>(undefined)
  const setRound = (round: EarRound | undefined) => {
    roundRef.current = round
    setRound_(round)
  }
  const keySound = useKeySound(synth)
  // Keys held by the pedal would mix with the question, or cut off its notes when they end.
  const sound = useQuestionSound(synth, () => keySound.stopAll())
  const soundRef = useRef(sound)
  useEffect(() => {
    soundRef.current = sound
  })

  const start = (level: EarLevel) => {
    chooseLevel(level)
    // A click or a key after a click, so sound is allowed from now on.
    setStarted(true)
    const round = startEarRound(loadEarProgress(), level, Math.random)
    setRound(round)
    sound.play(round.question, 300)
  }

  const openSession = (newSession: Session) => {
    const next = getCurrentPart(newSession)
    saveSession(newSession)
    const seed = hasRandomPart ? Date.now() % 1_000_000 : undefined
    navigate(next ? getPartPath(next, seed) : '/exercises')
  }
  const handleNextPart = () => session && openSession(goToNextPart(session, Date.now()))

  // Hands-free: after one click, the whole session runs by itself.
  const { isOn, isStarted, setStarted } = useHandsFree()
  const isHandsFree = !!part && isOn
  const canStart = !loading && !error
  const hasAutoStarted = useRef(false)
  useEffect(() => {
    if (!isHandsFree || !isStarted || !canStart || hasAutoStarted.current) return
    hasAutoStarted.current = true
    if (!roundRef.current) start(level)
  }, [isHandsFree, isStarted, canStart])
  const handleHandsFreeStep = (step: HandsFreeStep) => {
    if (step === 'repeat') {
      start(level)
    } else if (session) {
      openSession(applyStep(session, step, Date.now()))
    }
  }

  const stop = () => {
    sound.stop()
    setRound(undefined)
  }
  const listenAgain = () => {
    const round = roundRef.current
    if (round && !round.isFinished && !sound.isPlayingRef.current) sound.play(round.question)
  }
  const listenAgainRef = useRef(listenAgain)
  useEffect(() => {
    listenAgainRef.current = listenAgain
  })

  useEffect(() => {
    const handleMidiEvent = ({ type, note, velocity }: MidiStateEvent) => {
      const before = roundRef.current
      const isPlaying = before && !before.isFinished
      if (type === 'up') {
        keySound.release(note)
        return
      }
      if (isPlaying && soundRef.current.isPlayingRef.current) return
      if (isPlaying && getBreakKey(note) === 'lowest') {
        listenAgainRef.current()
        return
      }
      keySound.press(note, velocity)
      if (!isPlaying) return
      const oldProgress = loadEarProgress()
      const next = playEarKey(before, oldProgress, note, Date.now(), Math.random)
      if (next.progress !== oldProgress) {
        saveEarProgress(next.progress)
        setProgress(next.progress)
      }
      setRound(next.round)
      if (next.round.isFinished) {
        savePracticeDay()
        const session = loadSession()
        if (session && getEarPart(session)?.id === next.round.level.id) {
          const counted = countRun(session)
          saveSession(counted)
          setSession(counted)
        }
      } else if (next.round.results.length > before.results.length) {
        soundRef.current.play(next.round.question, PAUSE_MS)
      }
    }
    midiState.subscribe(handleMidiEvent)
    return () => midiState.unsubscribe(handleMidiEvent)
  }, [keySound])

  const isPlaying = round !== undefined && !round.isFinished
  useWakeLock()
  usePracticeTime(isPlaying)
  const secondsLeft = useSessionClock(part && session, isPlaying)
  useEventListener<KeyboardEvent>('keydown', (e) => {
    if (!isPlaying) return
    if (e.code === 'Space') {
      e.preventDefault()
      listenAgain()
    } else {
      midiState.handleKeyDown(e)
    }
  })
  useEventListener<KeyboardEvent>('keyup', (e) => midiState.handleKeyUp(e))

  return (
    <>
      <title>{texts.title}</title>
      <div className="flex min-h-screen w-full flex-col bg-gray-50">
        <AppBar />
        <div className="mx-auto w-full max-w-(--breakpoint-lg) flex-1 p-4 sm:p-6">
          <h2 className="text-2xl font-semibold text-gray-900">{texts.title}</h2>
          {isPlaying ? (
            <RoundView
              round={round}
              isListening={sound.isPlaying}
              secondsLeft={isHandsFree ? secondsLeft : undefined}
              onListenAgain={listenAgain}
              onStop={stop}
            />
          ) : (
            <>
              {round && (
                <Result
                  round={round}
                  isKnown={isComplete(round.level)}
                  onStart={start}
                  session={part?.id === round.level.id ? session : undefined}
                  onNextPart={handleNextPart}
                  onHandsFreeStep={isHandsFree ? handleHandsFreeStep : undefined}
                />
              )}
              <p className="mt-1 text-sm text-gray-600">{texts.intro(QUESTIONS)}</p>
              <div role="group" aria-label={texts.level} className="mt-6 grid gap-3 sm:grid-cols-2">
                {EAR_LEVELS.map((option) => (
                  <LevelButton
                    key={option.id}
                    level={option}
                    known={countHeard(progress, option)}
                    isSelected={option === level}
                    onClick={() => chooseLevel(option)}
                  />
                ))}
              </div>
              <button
                type="button"
                disabled={!canStart}
                onClick={() => start(level)}
                className={`mt-6 ${BUTTON}`}
              >
                {loading ? texts.loading : texts.start}
              </button>
              {error && <p className="mt-2 text-sm text-red-700">{texts.noSound}</p>}
              <p className="mt-6 text-sm text-gray-600">{texts.explanation}</p>
            </>
          )}
        </div>
        <MarketingFooter />
      </div>
    </>
  )

  function isComplete(level: EarLevel) {
    return countHeard(progress, level) === level.items.length
  }
}

/** E.g. 'major third up' */
function useItemName() {
  const texts = useTexts().ear
  return (id: string): string => {
    const item = getEarItem(id)
    if (!item) return id
    return 'chord' in item ? texts.chords[item.chord] : texts.interval(item.semitones)
  }
}

type LevelButtonProps = {
  level: EarLevel
  known: number
  isSelected: boolean
  onClick: () => void
}

function LevelButton({ level, known, isSelected, onClick }: LevelButtonProps) {
  const texts = useTexts().ear
  const { title, description } = texts.levels[level.id]
  const total = level.items.length
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onClick}
      className="rounded-lg border border-gray-200 bg-white p-4 text-left transition-colors hover:border-violet-400 aria-pressed:border-violet-600 aria-pressed:bg-violet-50"
    >
      <span className="font-medium text-gray-900">{title}</span>
      <span className="ml-2 text-sm text-gray-600 tabular-nums">{texts.known(known, total)}</span>
      <span className="mt-1 block text-sm text-gray-600">{description}</span>
      <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-full bg-gray-200">
        <span
          className="block h-full rounded-full bg-violet-600"
          style={{ width: `${(100 * known) / total}%` }}
        />
      </span>
    </button>
  )
}

type RoundViewProps = {
  round: EarRound
  isListening: boolean
  /** Of the daily session, only hands-free. */
  secondsLeft?: number
  onListenAgain: () => void
  onStop: () => void
}

function RoundView({ round, isListening, secondsLeft, onListenAgain, onStop }: RoundViewProps) {
  const { ear: texts, handsFree } = useTexts()
  const getName = useItemName()
  const { level, question, open, results, wrongKeys, previous } = round
  const played = question.notes.length - open.length
  const wrongKey = wrongKeys.at(-1)
  const isWrong = wrongKey !== undefined
  // Until the next question is answered, the one before is explained.
  const explained = played === 0 && !isWrong ? previous : undefined
  return (
    <>
      <div className="mt-2 flex items-center justify-between text-sm text-gray-600">
        <span className="tabular-nums">
          {texts.progress(texts.levels[level.id].title, results.length + 1, QUESTIONS)}
        </span>
        {secondsLeft !== undefined && (
          <span>
            {secondsLeft > 0 ? handsFree.timeLeft(Math.ceil(secondsLeft / 60)) : handsFree.timeUp}
          </span>
        )}
        <button type="button" onClick={onStop} className="text-violet-700 underline">
          {texts.stop}
        </button>
      </div>
      <div className="mt-4 rounded-lg border border-gray-200 bg-white p-6 text-center">
        <p className="text-lg font-medium text-gray-900">
          {isListening ? texts.listen : question.isChord ? texts.playChord : texts.playNotes}
        </p>
        <div aria-hidden className="mt-4 flex justify-center gap-3">
          {question.notes.map((_, i) => (
            <span
              key={i}
              className={`size-4 rounded-full ${i < played ? 'bg-green-500' : 'bg-gray-300'}`}
            />
          ))}
        </div>
        <p
          role="status"
          className={`mt-4 min-h-6 text-sm ${isWrong ? 'text-red-700' : 'text-green-700'}`}
        >
          {isWrong
            ? texts.wrong
            : explained &&
              `${results.at(-1) ? '✓ ' : ''}${[...new Set(explained.itemIds)].map(getName).join(', ')}`}
        </p>
        <button
          type="button"
          disabled={isListening}
          onClick={onListenAgain}
          className={`mt-4 ${BUTTON}`}
        >
          {texts.again}
        </button>
      </div>
      <div className="mt-4">
        <Piano
          clefs={['treble']}
          clef="treble"
          rightKey={
            isListening && played === 0 && !isWrong ? question.notes[0] : getShownKey(round)
          }
          wrongKey={wrongKey}
        />
      </div>
      <p className="mt-4 text-sm text-gray-600">{texts.help}</p>
    </>
  )
}

type ResultProps = {
  round: EarRound
  isKnown: boolean
  onStart: (level: EarLevel) => void
  /** Only if this is its current part. */
  session?: Session
  onNextPart: () => void
  /** Only hands-free. */
  onHandsFreeStep?: (step: HandsFreeStep) => void
}

function Result({ round, isKnown, onStart, session, onNextPart, onHandsFreeStep }: ResultProps) {
  const allTexts = useTexts()
  const texts = allTexts.ear
  const getName = useItemName()
  const { level, results, missed } = round
  const part = getEarPart(session)
  const isDone = !!part && isPartDone(part, { isLevelKnown: isKnown })
  // The session already decides what comes next.
  const nextLevel = isKnown && !session ? EAR_LEVELS[EAR_LEVELS.indexOf(level) + 1] : undefined
  return (
    <section className="my-6 rounded-lg bg-violet-50 p-5">
      <h3
        className={`font-semibold text-gray-900 ${onHandsFreeStep ? 'mb-4 text-4xl' : 'text-lg'}`}
      >
        {texts.result(results.filter(Boolean).length, results.length)}
      </h3>
      {session && onHandsFreeStep && (
        <div className="mb-4">
          <HandsFreeBreak
            session={session}
            step={planStep({
              session,
              isLevelKnown: isKnown,
              speed: 1,
              waiting: false,
              canSlowDown: false,
              isTimeUp: loadSecondsLeft(session) === 0,
            })}
            onStep={onHandsFreeStep}
          />
        </div>
      )}
      {missed.length > 0 && (
        <p className="mt-2 text-sm text-gray-700">
          {texts.toPractice} {missed.map(getName).join(', ')}
        </p>
      )}
      {isKnown && <p className="mt-2 text-sm font-medium text-violet-900">{texts.allKnown}</p>}
      {session && part && (
        <p className="mt-2 text-sm text-gray-700">
          <span className="font-medium text-violet-900">
            {allTexts.summary.session(session.index + 1, session.parts.length)}.
          </span>{' '}
          {isDone ? allTexts.summary.partDone : allTexts.summary.run(part.runsDone, part.runs)}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {session && (
          <button
            type="button"
            onClick={onNextPart}
            className={isDone ? BUTTON : `order-1 ${SECONDARY_BUTTON}`}
          >
            {session.index === session.parts.length - 1
              ? allTexts.session.finish
              : allTexts.session.nextPart}
          </button>
        )}
        <button
          type="button"
          onClick={() => onStart(nextLevel ?? level)}
          className={isDone ? SECONDARY_BUTTON : BUTTON}
        >
          {nextLevel
            ? texts.nextLevel(texts.levels[nextLevel.id].title)
            : allTexts.common.playAgain}
        </button>
        {nextLevel && (
          <button
            type="button"
            onClick={() => onStart(level)}
            className="text-sm text-violet-700 underline"
          >
            {allTexts.common.playAgain}
          </button>
        )}
      </div>
    </section>
  )
}
