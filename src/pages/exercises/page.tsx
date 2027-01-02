import { AppBar, MarketingFooter } from '@/components'
import { Switch } from '@/components/Switch'
import { downloadBackup, loadBackup, type RestoreResult } from '@/features/backup'
import {
  EXERCISE_GROUPS,
  EXERCISE_LEVELS,
  exercises,
  getExercisePath,
  GROUP_VIDEOS,
  type Exercise,
  type ExerciseLevel,
} from '@/features/exercises'
import {
  FINGER_COLORS,
  getFingerTextColor,
  useCountFromZero,
  useFingerNumbers,
} from '@/features/fingering'
import { usePersistedState } from '@/features/persist'
import {
  CLEAN_ACCURACY,
  CLEAN_RUNS_NEEDED,
  getPathOf,
  getReviews,
  getStatus,
  getSuggestion,
  loadProgress,
  PRACTICE_PATHS,
  REVIEW_AFTER_DAYS,
  type ExerciseStatus,
  type PracticePath,
  type Progress,
} from '@/features/progress'
import { loadSession, saveSession, type Session } from '@/features/session'
import { Download, Upload } from '@/icons'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { SessionCard } from './SessionCard'

const LEVEL_COLORS: Record<ExerciseLevel, string> = {
  Easy: 'bg-green-100 text-green-800',
  Medium: 'bg-amber-100 text-amber-800',
  Hard: 'bg-red-100 text-red-800',
}

const STATUS: Record<Exclude<ExerciseStatus, 'new'>, { label: string; color: string }> = {
  practicing: { label: 'Practicing', color: 'text-violet-700' },
  mastered: { label: '✓ Mastered', color: 'text-green-700' },
  review: { label: '↻ Refresh', color: 'text-amber-700' },
}
const MAX_REVIEWS = 3
const VIEWS = { paths: 'Practice paths', all: 'All exercises' }
const PILL =
  'rounded-full border border-gray-300 bg-white px-4 py-1.5 text-sm text-gray-700 transition-colors hover:border-violet-400 aria-pressed:border-violet-600 aria-pressed:bg-violet-600 aria-pressed:text-white'

export default function ExercisesPage() {
  const [hasRandomPart, setHasRandomPart] = usePersistedState('exercises/random-part', false)
  const [countFromZero, setCountFromZero] = useCountFromZero()
  const [level, setLevel] = usePersistedState<ExerciseLevel | 'All'>('exercises/level', 'All')
  const [view, setView] = usePersistedState<keyof typeof VIEWS>('exercises/view', 'paths')
  const visible = exercises.filter((exercise) => level === 'All' || exercise.level === level)
  // A new random part with every visit, but the same one after reloading an exercise.
  const [now] = useState(() => Date.now())
  const randomSeed = hasRandomPart ? now % 1_000_000 : undefined
  // Exercises are played on another page, so only loading a backup changes this.
  const [progress, setProgress] = useState(loadProgress)
  const [session, setSession] = useState(loadSession)
  const changeSession = (session: Session | undefined) => {
    saveSession(session)
    setSession(session)
  }
  const suggestion = getSuggestion(progress)
  const currentPath = suggestion && getPathOf(suggestion.exercise.id)
  return (
    <>
      <title>Finger exercises</title>
      <div className="flex min-h-screen w-full flex-col bg-gray-50">
        <AppBar />
        <div className="mx-auto w-full max-w-(--breakpoint-lg) flex-1 p-6">
          <h2 className="text-2xl font-semibold text-gray-900">Finger exercises</h2>
          <p className="mt-1 text-sm text-gray-600">
            Every exercise comes with its proper fingering. Start slowly, change the speed in the
            settings, and take a break if your hand gets tired.
          </p>
          <Switch className="mt-4" size="md" isSelected={hasRandomPart} onChange={setHasRandomPart}>
            Add a random part with the same fingers at the end
          </Switch>
          <Switch className="mt-3" size="md" isSelected={countFromZero} onChange={setCountFromZero}>
            Count the fingers from 0 (thumb) to 4 (little finger)
          </Switch>
          <SessionCard
            session={session}
            onChange={changeSession}
            progress={progress}
            hasRandomPart={hasRandomPart}
            randomSeed={randomSeed}
          />
          {/* One thing to do next is enough. */}
          {(!session || session.finishedAt) && (
            <NextCard progress={progress} now={now} randomSeed={randomSeed} />
          )}
          <div role="group" aria-label="View" className="mt-8 flex flex-wrap gap-2">
            {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={PILL}
              >
                {VIEWS[option]}
              </button>
            ))}
          </div>
          {view === 'paths' && (
            <>
              <p className="mt-4 text-sm text-gray-600">
                An exercise is mastered after {CLEAN_RUNS_NEEDED} runs in a row at full speed with
                at least {CLEAN_ACCURACY}% of the notes right. Refresh it after {REVIEW_AFTER_DAYS}{' '}
                days. Your progress is saved in this browser.
              </p>
              {PRACTICE_PATHS.map((path) => (
                <PathSection
                  key={path.id}
                  path={path}
                  isOpen={path === currentPath}
                  progress={progress}
                  now={now}
                  randomSeed={randomSeed}
                />
              ))}
              <BackupButtons onLoaded={() => setProgress(loadProgress())} />
            </>
          )}
          {view === 'all' && (
            <>
              <div role="group" aria-label="Level" className="mt-4 flex flex-wrap gap-2">
                {(['All', ...EXERCISE_LEVELS] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={level === option}
                    onClick={() => setLevel(option)}
                    className={PILL}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {EXERCISE_GROUPS.filter((group) => visible.some((e) => e.group === group)).map(
                (group) => (
                  <section key={group} className="mt-8">
                    <h3 className="text-lg font-medium text-gray-900">{group}</h3>
                    {GROUP_VIDEOS[group] && (
                      <p className="text-sm text-gray-600">
                        Includes ideas from{' '}
                        <a
                          href={GROUP_VIDEOS[group]}
                          target="_blank"
                          rel="noreferrer"
                          className="text-violet-700 underline"
                        >
                          this video by Zach Evans
                        </a>
                      </p>
                    )}
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {visible
                        .filter((exercise) => exercise.group === group)
                        .map((exercise) => (
                          <ExerciseCard
                            key={exercise.id}
                            exercise={exercise}
                            status={getStatus(progress, exercise.id, now)}
                            randomSeed={randomSeed}
                          />
                        ))}
                    </div>
                  </section>
                ),
              )}
            </>
          )}
        </div>
        <MarketingFooter />
      </div>
    </>
  )
}

type ProgressProps = { progress: Progress; now: number; randomSeed?: number }

/** What to practice now, and what to refresh. */
function NextCard({ progress, now, randomSeed }: ProgressProps) {
  const { formatText } = useFingerNumbers()
  const suggestion = getSuggestion(progress)
  const reviews = getReviews(progress, now).slice(0, MAX_REVIEWS)
  const headline = { start: 'Start here', continue: 'Keep practicing', next: 'Next exercise' }
  return (
    <section className="mt-6 rounded-lg bg-violet-50 p-5">
      {suggestion ? (
        <>
          <h3 className="text-sm font-medium text-violet-900">{headline[suggestion.kind]}</h3>
          <p className="mt-1 text-lg font-semibold text-gray-900">
            {formatText(suggestion.exercise.title)}
          </p>
          <p className="text-sm text-gray-600">{formatText(suggestion.exercise.description)}</p>
          <Link
            to={getExercisePath(suggestion.exercise, randomSeed)}
            className="mt-3 inline-block rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
          >
            Practice
          </Link>
        </>
      ) : (
        <p className="font-medium text-violet-900">
          You have mastered every exercise. Time for a new song!
        </p>
      )}
      {reviews.length > 0 && (
        <p className="mt-4 text-sm text-gray-700">
          To refresh:{' '}
          {reviews.map((exercise, i) => (
            <span key={exercise.id}>
              {i > 0 && ', '}
              <Link
                to={getExercisePath(exercise, randomSeed)}
                className="text-violet-700 underline"
              >
                {formatText(exercise.title)}
              </Link>
            </span>
          ))}
        </p>
      )}
    </section>
  )
}

const BACKUP_MESSAGES: Record<RestoreResult, string> = {
  restored: 'The file was loaded and merged with what was saved in this browser.',
  unchanged: 'Nothing to add: this browser already has everything from this file.',
  invalid: 'This file is damaged or not a backup of this app. Nothing was changed.',
  'too-new':
    'This file comes from a newer version of the app. Reload this page and try again. Nothing was changed.',
}

function BackupButtons({ onLoaded }: { onLoaded: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<RestoreResult>()
  const isError = result === 'invalid' || result === 'too-new'

  async function handleFile(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) return
    setResult(undefined)
    const loaded = await loadBackup(file)
    // Otherwise choosing the same file again does nothing.
    input.value = ''
    setResult(loaded)
    if (loaded === 'restored') onLoaded()
  }

  return (
    <section className="mt-8">
      <h3 className="text-lg font-medium text-gray-900">Back up or move your data</h3>
      <p className="mt-1 text-sm text-gray-600">
        Save your progress and the settings of your songs, including corrected fingers, as a file
        and load it on another device. This includes the hard measures of songs and the notes you
        can read. What is newer wins, and corrected fingers of both are kept. Songs from your own
        folders are recognized by their file name, but the files themselves aren't included.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={downloadBackup}
          className={`${PILL} inline-flex items-center gap-2`}
        >
          <Download aria-hidden className="size-4" />
          Save backup
        </button>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`${PILL} inline-flex items-center gap-2`}
        >
          <Upload aria-hidden className="size-4" />
          Load backup
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Backup file"
          className="hidden"
          onChange={(e) => handleFile(e.currentTarget)}
        />
      </div>
      <p role="status" className={`mt-3 text-sm ${isError ? 'text-red-700' : 'text-green-700'}`}>
        {result && BACKUP_MESSAGES[result]}
      </p>
    </section>
  )
}

function PathSection({
  path,
  isOpen,
  progress,
  now,
  randomSeed,
}: ProgressProps & { path: PracticePath; isOpen: boolean }) {
  const total = path.exercises.length
  const mastered = path.exercises.filter(({ id }) => progress[id]?.mastered).length
  return (
    <details open={isOpen} className="mt-4 rounded-lg border border-gray-200 bg-white p-4">
      <summary className="cursor-pointer">
        <span className="text-lg font-medium text-gray-900">{path.title}</span>
        <span className="ml-2 text-sm text-gray-600 tabular-nums">
          {mastered} of {total}
        </span>
        <span className="mt-1 block text-sm text-gray-600">{path.description}</span>
        <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-full bg-gray-200">
          <span
            className="block h-full rounded-full bg-violet-600"
            style={{ width: `${(100 * mastered) / total}%` }}
          />
        </span>
      </summary>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {path.exercises.map((exercise, i) => (
          <li key={exercise.id} className="grid">
            <ExerciseCard
              exercise={exercise}
              step={i + 1}
              status={getStatus(progress, exercise.id, now)}
              randomSeed={randomSeed}
            />
          </li>
        ))}
      </ol>
    </details>
  )
}

type ExerciseCardProps = {
  exercise: Exercise
  step?: number
  status: ExerciseStatus
  randomSeed?: number
}

function ExerciseCard({ exercise, step, status, randomSeed }: ExerciseCardProps) {
  const { getNumber, formatText } = useFingerNumbers()
  const side = exercise.right.length > 0 ? 'right' : 'left'
  return (
    <Link
      to={getExercisePath(exercise, randomSeed)}
      className="flex flex-col rounded-md border border-gray-200 bg-white p-4 shadow-sm transition-colors hover:border-violet-400"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="font-medium text-gray-900">
          {step && `${step}. `}
          {formatText(exercise.title)}
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${LEVEL_COLORS[exercise.level]}`}
        >
          {exercise.level}
        </span>
      </span>
      <span className="mt-1 mb-3 text-sm text-gray-600">{formatText(exercise.description)}</span>
      {status !== 'new' && (
        <span className={`mb-2 text-xs font-medium ${STATUS[status].color}`}>
          {STATUS[status].label}
        </span>
      )}
      <span aria-hidden className="mt-auto flex gap-1">
        {exercise[side].slice(0, 8).map(({ finger }, i) => (
          <span
            key={i}
            className="flex size-5 items-center justify-center rounded-full text-[11px] font-bold"
            style={{
              backgroundColor: FINGER_COLORS[side][finger],
              color: getFingerTextColor(side),
            }}
          >
            {getNumber(finger)}
          </span>
        ))}
      </span>
    </Link>
  )
}
