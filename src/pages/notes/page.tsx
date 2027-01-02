import { AppBar, MarketingFooter } from '@/components'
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
import { useSynth } from '@/features/synth'
import { getNoteNameWithOctave } from '@/features/theory'
import { useEventListener } from '@/hooks'
import type { MidiStateEvent } from '@/types'
import { useEffect, useRef, useState } from 'react'
import { Piano } from './Piano'
import { Staff } from './Staff'

const BUTTON =
  'rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700'

export default function NotesPage() {
  const texts = useTexts().notes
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
      <title>{texts.title}</title>
      <div className="flex min-h-screen w-full flex-col bg-gray-50">
        <AppBar />
        <div className="mx-auto w-full max-w-(--breakpoint-lg) flex-1 p-4 sm:p-6">
          <h2 className="text-2xl font-semibold text-gray-900">{texts.title}</h2>
          {isPlaying ? (
            <RoundView round={round} onStop={() => setRound(undefined)} />
          ) : (
            <>
              {round && <Result round={round} isKnown={isComplete(round.level)} onStart={start} />}
              <p className="mt-1 text-sm text-gray-600">{texts.intro(ROUND_LENGTH)}</p>
              <div role="group" aria-label={texts.level} className="mt-6 grid gap-3 sm:grid-cols-2">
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
                {texts.start}
              </button>
              <p className="mt-6 text-sm text-gray-600">{texts.explanation}</p>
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

function RoundView({ round, onStop }: { round: Round; onStop: () => void }) {
  const texts = useTexts().notes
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

type ResultProps = { round: Round; isKnown: boolean; onStart: (level: ReadingLevel) => void }

function Result({ round, isKnown, onStart }: ResultProps) {
  const texts = useTexts().notes
  const { playAgain } = useTexts().common
  const language = useLanguage()
  const { level } = round
  const { right, total, time, missed } = summarizeRound(round)
  const nextLevel = isKnown ? READING_LEVELS[READING_LEVELS.indexOf(level) + 1] : undefined
  return (
    <section className="my-6 rounded-lg bg-violet-50 p-5">
      <h3 className="text-lg font-semibold text-gray-900">{texts.result(right, total)}</h3>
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
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => onStart(nextLevel ?? level)} className={BUTTON}>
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
