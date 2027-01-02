import { AppBar, MarketingFooter } from '@/components'
import midiState from '@/features/midi'
import { usePersistedState } from '@/features/persist'
import {
  countKnown,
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
import { useSynth } from '@/features/synth'
import { getKey, getOctave } from '@/features/theory'
import { useEventListener } from '@/hooks'
import type { MidiStateEvent } from '@/types'
import { useEffect, useRef, useState } from 'react'
import { Piano } from './Piano'
import { Staff } from './Staff'

const BUTTON =
  'rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700'

const getKeyName = (key: number) => getKey(key).replace('#', '♯') + getOctave(key)

export default function NotesPage() {
  const { synth } = useSynth('acoustic_grand_piano')
  const [levelId, setLevelId] = usePersistedState('reading/level', READING_LEVELS[0].id)
  const level = READING_LEVELS.find(({ id }) => id === levelId) ?? READING_LEVELS[0]
  const [progress, setProgress] = useState(loadReadingProgress)
  const [round, setRound_] = useState<Round>()
  // Two keys can arrive before the next render.
  const roundRef = useRef<Round>(undefined)
  const setRound = (round: Round | undefined) => {
    roundRef.current = round
    setRound_(round)
  }

  const start = (level: ReadingLevel) => {
    setLevelId(level.id)
    setRound(startRound(loadReadingProgress(), level, Date.now(), Math.random))
  }

  useEffect(() => {
    const handleMidiEvent = ({ type, note, velocity }: MidiStateEvent) => {
      if (type === 'up') {
        synth.stopNote(note)
        return
      }
      synth.playNote(note, velocity)
      if (!roundRef.current) return
      const before = loadReadingProgress()
      const next = playKey(roundRef.current, before, note, Date.now(), Math.random)
      if (next.progress !== before) {
        saveReadingProgress(next.progress)
        setProgress(next.progress)
      }
      setRound(next.round)
    }
    midiState.subscribe(handleMidiEvent)
    return () => midiState.unsubscribe(handleMidiEvent)
  }, [synth])

  const isPlaying = round !== undefined && !round.isFinished
  useEventListener<KeyboardEvent>('keydown', (e) => {
    if (isPlaying) midiState.handleKeyDown(e)
  })
  useEventListener<KeyboardEvent>('keyup', (e) => midiState.handleKeyUp(e))

  return (
    <>
      <title>Read notes</title>
      <div className="flex min-h-screen w-full flex-col bg-gray-50">
        <AppBar />
        <div className="mx-auto w-full max-w-(--breakpoint-lg) flex-1 p-4 sm:p-6">
          <h2 className="text-2xl font-semibold text-gray-900">Read notes</h2>
          {isPlaying ? (
            <RoundView round={round} onStop={() => setRound(undefined)} />
          ) : (
            <>
              {round && <Result round={round} isKnown={isComplete(round.level)} onStart={start} />}
              <p className="mt-1 text-sm text-gray-600">
                A note appears, and you play its key on your keyboard or on the screen. Notes that
                are hard for you come up more often. A round has {ROUND_LENGTH} notes.
              </p>
              <div role="group" aria-label="Level" className="mt-6 grid gap-3 sm:grid-cols-2">
                {READING_LEVELS.map((option) => (
                  <LevelButton
                    key={option.id}
                    level={option}
                    known={countKnown(progress, option)}
                    isSelected={option === level}
                    onClick={() => setLevelId(option.id)}
                  />
                ))}
              </div>
              <button type="button" onClick={() => start(level)} className={`mt-6 ${BUTTON}`}>
                Start
              </button>
              <p className="mt-6 text-sm text-gray-600">
                You know a note once you find it several times in a row without a mistake and within
                a few seconds. Your progress is saved in this browser. The backup on the exercises
                page includes it.
              </p>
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
  const total = level.notes.length
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onClick}
      className="rounded-lg border border-gray-200 bg-white p-4 text-left transition-colors hover:border-violet-400 aria-pressed:border-violet-600 aria-pressed:bg-violet-50"
    >
      <span className="font-medium text-gray-900">{level.title}</span>
      <span className="ml-2 text-sm text-gray-600 tabular-nums">
        {known} of {total} known
      </span>
      <span className="mt-1 block text-sm text-gray-600">{level.description}</span>
      <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-full bg-gray-200">
        <span
          className="block h-full rounded-full bg-violet-600"
          style={{ width: `${(100 * known) / total}%` }}
        />
      </span>
    </button>
  )
}

function RoundView({ round, onStop }: { round: Round; onStop: () => void }) {
  const { level, note, wrongKey, answers } = round
  const isWrong = wrongKey !== undefined
  const last = answers.at(-1)
  return (
    <>
      <div className="mt-2 flex items-center justify-between text-sm text-gray-600">
        <span className="tabular-nums">
          {level.title}: note {answers.length + (isWrong ? 0 : 1)} of {ROUND_LENGTH}
        </span>
        <button type="button" onClick={onStop} className="text-violet-700 underline">
          Stop
        </button>
      </div>
      <div className="mt-4 rounded-lg border border-gray-200 bg-white p-4">
        <Staff round={round} />
        <p
          role="status"
          className={`mt-2 min-h-10 text-center text-sm ${isWrong ? 'text-red-700' : 'text-green-700'}`}
        >
          {isWrong
            ? `You played ${getKeyName(wrongKey)}, but this is ${note.name}. Play it to go on.`
            : last && `✓ ${last.note.name}`}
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
      <p className="mt-4 text-sm text-gray-600">
        On a computer keyboard, play with the letters, and change the octaves with ↑ and ↓.
      </p>
    </>
  )
}

type ResultProps = { round: Round; isKnown: boolean; onStart: (level: ReadingLevel) => void }

function Result({ round, isKnown, onStart }: ResultProps) {
  const { level } = round
  const { right, total, time, missed } = summarizeRound(round)
  const nextLevel = isKnown ? READING_LEVELS[READING_LEVELS.indexOf(level) + 1] : undefined
  return (
    <section className="my-6 rounded-lg bg-violet-50 p-5">
      <h3 className="text-lg font-semibold text-gray-900">
        {right} of {total} right
      </h3>
      {time !== undefined && (
        <p className="text-sm text-gray-700">{(time / 1000).toFixed(1)} seconds per note</p>
      )}
      {missed.length > 0 && (
        <p className="mt-2 text-sm text-gray-700">
          To practice:{' '}
          {missed
            .map(({ name, clef }) => (level.clefs.length > 1 ? `${name} (${clef})` : name))
            .join(', ')}
        </p>
      )}
      {isKnown && (
        <p className="mt-2 text-sm font-medium text-violet-900">
          You know all notes of this level.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => onStart(nextLevel ?? level)} className={BUTTON}>
          {nextLevel ? `Next level: ${nextLevel.title}` : 'Play again'}
        </button>
        {nextLevel && (
          <button
            type="button"
            onClick={() => onStart(level)}
            className="text-sm text-violet-700 underline"
          >
            Play again
          </button>
        )}
      </div>
    </section>
  )
}
