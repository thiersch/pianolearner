import { AppBar, MarketingFooter } from '@/components'
import { usePracticeTime } from '@/features/history/usePracticeTime'
import { useLanguage, useTexts } from '@/features/i18n'
import midiState from '@/features/midi'
import { usePersistedState } from '@/features/persist'
import {
  countKnown,
  getReadingNoteName,
  loadReadingProgress,
  playKey,
  READING_LEVELS,
  ROUND_LENGTH,
  saveReadingProgress,
  startRound,
  summarizeRound,
  type ReadingLevel,
  type Round,
} from '@/features/reading'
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
import { applyStep, planStep, type HandsFreeStep } from '@/features/session/hands-free'
import { HandsFreeBreak } from '@/features/session/HandsFreeBreak'
import { useHandsFree } from '@/features/session/useHandsFree'
import { useKeySound, useSynth } from '@/features/synth'
import { getNoteNameWithOctave } from '@/features/theory'
import { useEventListener, useWakeLock } from '@/hooks'
import type { MidiStateEvent } from '@/types'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Piano } from './Piano'
import { SightReading } from './SightReading'
import { Staff } from './Staff'

const BUTTON =
  'rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700'

const SECONDARY_BUTTON =
  'rounded-md border border-violet-300 px-4 py-2 text-sm font-medium text-violet-900 hover:bg-violet-100'

/** The current part of the daily session, if it's about reading notes. */
function getReadingPart(session: Session | undefined) {
  const part = session && getCurrentPart(session)
  return part?.kind === 'reading' ? part : undefined
}

export default function NotesPage() {
  const texts = useTexts().notes
  const { synth } = useSynth('acoustic_grand_piano')
  const keySound = useKeySound(synth)
  const [levelId, setLevelId] = usePersistedState('reading/level', READING_LEVELS[0].id)
  const [searchParams] = useSearchParams()
  // The daily session asks for a level, until the user chooses another one.
  const [requestedId, setRequestedId] = useState(searchParams.get('level'))
  const findLevel = (wanted: string | null) => READING_LEVELS.find(({ id }) => id === wanted)
  const level = findLevel(requestedId) ?? findLevel(levelId) ?? READING_LEVELS[0]
  const chooseLevel = (level: ReadingLevel) => {
    setRequestedId(null)
    setLevelId(level.id)
  }
  const navigate = useNavigate()
  const [hasRandomPart] = usePersistedState('exercises/random-part', false)
  const [session, setSession] = useState(loadSession)
  const part = getReadingPart(session)
  const [progress, setProgress] = useState(loadReadingProgress)
  const [round, setRound_] = useState<Round>()
  // Two keys can arrive before the next render.
  const roundRef = useRef<Round>(undefined)
  const setRound = (round: Round | undefined) => {
    roundRef.current = round
    setRound_(round)
  }

  const start = (level: ReadingLevel) => {
    chooseLevel(level)
    // A click or a key after a click, so sound is allowed from now on.
    setStarted(true)
    setRound(startRound(loadReadingProgress(), level, Date.now(), Math.random))
  }

  const openSession = (newSession: Session) => {
    const next = getCurrentPart(newSession)
    saveSession(newSession)
    const seed = hasRandomPart ? Date.now() % 1_000_000 : undefined
    navigate(next ? getPartPath(next, seed) : '/exercises')
  }
  const handleNextPart = () => session && openSession(goToNextPart(session, Date.now()))

  // Hands-free: after one click, the whole session runs by itself.
  useWakeLock()
  const { isOn, isStarted, setStarted } = useHandsFree()
  const isHandsFree = !!part && isOn
  const hasAutoStarted = useRef(false)
  useEffect(() => {
    if (!isHandsFree || !isStarted || hasAutoStarted.current) return
    hasAutoStarted.current = true
    if (!roundRef.current) start(level)
  }, [isHandsFree, isStarted])
  const handleHandsFreeStep = (step: HandsFreeStep) => {
    if (step === 'repeat') {
      start(level)
    } else if (session) {
      openSession(applyStep(session, step, Date.now()))
    }
  }

  useEffect(() => {
    const handleMidiEvent = ({ type, note, velocity }: MidiStateEvent) => {
      if (type === 'up') {
        keySound.release(note)
        return
      }
      keySound.press(note, velocity)
      if (!roundRef.current || roundRef.current.isFinished) return
      const before = loadReadingProgress()
      const next = playKey(roundRef.current, before, note, Date.now(), Math.random)
      if (next.progress !== before) {
        saveReadingProgress(next.progress)
        setProgress(next.progress)
      }
      setRound(next.round)
      if (!next.round.isFinished) return
      savePracticeDay()
      const session = loadSession()
      if (session && getReadingPart(session)?.id === next.round.level.id) {
        const counted = countRun(session)
        saveSession(counted)
        setSession(counted)
      }
    }
    midiState.subscribe(handleMidiEvent)
    return () => midiState.unsubscribe(handleMidiEvent)
  }, [keySound])

  const isPlaying = round !== undefined && !round.isFinished
  usePracticeTime(isPlaying)
  const secondsLeft = useSessionClock(part && session, isPlaying)
  useEventListener<KeyboardEvent>('keydown', (e) => {
    if (isPlaying) midiState.handleKeyDown(e)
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
              secondsLeft={isHandsFree ? secondsLeft : undefined}
              onStop={() => setRound(undefined)}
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
              <p className="mt-1 text-sm text-gray-600">{texts.intro(ROUND_LENGTH)}</p>
              <div role="group" aria-label={texts.level} className="mt-6 grid gap-3 sm:grid-cols-2">
                {READING_LEVELS.map((option) => (
                  <LevelButton
                    key={option.id}
                    level={option}
                    known={countKnown(progress, option)}
                    isSelected={option === level}
                    onClick={() => chooseLevel(option)}
                  />
                ))}
              </div>
              <button type="button" onClick={() => start(level)} className={`mt-6 ${BUTTON}`}>
                {texts.start}
              </button>
              <p className="mt-6 text-sm text-gray-600">{texts.explanation}</p>
              <SightReading reading={progress} />
            </>
          )}
        </div>
        <MarketingFooter />
      </div>
    </>
  )

  function isComplete(level: ReadingLevel) {
    return countKnown(progress, level) === level.notes.length
  }
}

type LevelButtonProps = {
  level: ReadingLevel
  known: number
  isSelected: boolean
  onClick: () => void
}

function LevelButton({ level, known, isSelected, onClick }: LevelButtonProps) {
  const texts = useTexts().notes
  const { title, description } = texts.levels[level.id]
  const total = level.notes.length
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
  round: Round
  /** Of the daily session, only hands-free. */
  secondsLeft?: number
  onStop: () => void
}

function RoundView({ round, secondsLeft, onStop }: RoundViewProps) {
  const { notes: texts, handsFree } = useTexts()
  const language = useLanguage()
  const { level, note, wrongKey, answers } = round
  const isWrong = wrongKey !== undefined
  const last = answers.at(-1)
  return (
    <>
      <div className="mt-2 flex items-center justify-between text-sm text-gray-600">
        <span className="tabular-nums">
          {texts.progress(
            texts.levels[level.id].title,
            answers.length + (isWrong ? 0 : 1),
            ROUND_LENGTH,
          )}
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
      <div className="mt-4 rounded-lg border border-gray-200 bg-white p-4">
        <Staff round={round} />
        <p
          role="status"
          className={`mt-2 min-h-10 text-center text-sm ${isWrong ? 'text-red-700' : 'text-green-700'}`}
        >
          {isWrong
            ? texts.wrong(
                getNoteNameWithOctave(wrongKey, language),
                getReadingNoteName(note, language),
              )
            : last && `✓ ${getReadingNoteName(last.note, language)}`}
        </p>
      </div>
      <div className="mt-4">
        <Piano
          clefs={level.clefs}
          clef={note.clef}
          rightKey={isWrong ? note.midi : undefined}
          wrongKey={wrongKey}
        />
      </div>
      <p className="mt-4 text-sm text-gray-600">{texts.computerKeyboard}</p>
    </>
  )
}

type ResultProps = {
  round: Round
  isKnown: boolean
  onStart: (level: ReadingLevel) => void
  /** Only if this is its current part. */
  session?: Session
  onNextPart: () => void
  /** Only hands-free. */
  onHandsFreeStep?: (step: HandsFreeStep) => void
}

function Result({ round, isKnown, onStart, session, onNextPart, onHandsFreeStep }: ResultProps) {
  const allTexts = useTexts()
  const texts = allTexts.notes
  const { playAgain } = allTexts.common
  const language = useLanguage()
  const { level } = round
  const { right, total, time, missed } = summarizeRound(round)
  const part = getReadingPart(session)
  const isDone = !!part && isPartDone(part, { isLevelKnown: isKnown })
  // The session already decides what comes next.
  const nextLevel =
    isKnown && !session ? READING_LEVELS[READING_LEVELS.indexOf(level) + 1] : undefined
  return (
    <section className="my-6 rounded-lg bg-violet-50 p-5">
      <h3
        className={`font-semibold text-gray-900 ${onHandsFreeStep ? 'mb-4 text-4xl' : 'text-lg'}`}
      >
        {texts.result(right, total)}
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
      {time !== undefined && <p className="text-sm text-gray-700">{texts.time(time / 1000)}</p>}
      {missed.length > 0 && (
        <p className="mt-2 text-sm text-gray-700">
          {texts.toPractice}{' '}
          {missed
            .map((note) => {
              const name = getReadingNoteName(note, language)
              return level.clefs.length > 1 ? texts.noteInClef(name, note.clef) : name
            })
            .join(', ')}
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
          {nextLevel ? texts.nextLevel(texts.levels[nextLevel.id].title) : playAgain}
        </button>
        {nextLevel && (
          <button
            type="button"
            onClick={() => onStart(level)}
            className="text-sm text-violet-700 underline"
          >
            {playAgain}
          </button>
        )}
      </div>
    </section>
  )
}
