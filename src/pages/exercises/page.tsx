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
import { useExerciseTexts } from '@/features/exercises/texts'
import {
  FINGER_COLORS,
  getFingerTextColor,
  useCountFromZero,
  useFingerNumbers,
} from '@/features/fingering'
import { useTexts } from '@/features/i18n'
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
import { ChartLine, Ear } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { SessionCard } from './SessionCard'

const LEVEL_COLORS: Record<ExerciseLevel, string> = {
  Easy: 'bg-green-100 text-green-800',
  Medium: 'bg-amber-100 text-amber-800',
  Hard: 'bg-red-100 text-red-800',
}

const STATUS_COLORS: Record<Exclude<ExerciseStatus, 'new'>, string> = {
  practicing: 'text-violet-700',
  mastered: 'text-green-700',
  review: 'text-amber-700',
}
const MAX_REVIEWS = 3
const VIEWS = ['paths', 'all'] as const
type View = (typeof VIEWS)[number]
const PILL =
  'rounded-full border border-gray-300 bg-white px-4 py-1.5 text-sm text-gray-700 transition-colors hover:border-violet-400 aria-pressed:border-violet-600 aria-pressed:bg-violet-600 aria-pressed:text-white'

export default function ExercisesPage() {
  const texts = useTexts()
  const [hasRandomPart, setHasRandomPart] = usePersistedState('exercises/random-part', false)
  const [countFromZero, setCountFromZero] = useCountFromZero()
  const [level, setLevel] = usePersistedState<ExerciseLevel | 'All'>('exercises/level', 'All')
  const [view, setView] = usePersistedState<View>('exercises/view', 'paths')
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
      <title>{texts.exercises.title}</title>
      <div className="flex min-h-screen w-full flex-col bg-gray-50">
        <AppBar />
        <div className="mx-auto w-full max-w-(--breakpoint-lg) flex-1 p-6">
          <h2 className="text-2xl font-semibold text-gray-900">{texts.exercises.title}</h2>
          <p className="mt-1 text-sm text-gray-600">{texts.exercises.intro}</p>
          <Link
            to="/history"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-violet-700 hover:underline"
          >
            <ChartLine aria-hidden className="size-4" />
            {texts.history.link}
          </Link>
          <Link
            to="/ear"
            className="mt-3 ml-6 inline-flex items-center gap-1.5 text-sm font-medium text-violet-700 hover:underline"
          >
            <Ear aria-hidden className="size-4" />
            {texts.ear.title}
          </Link>
          <Switch className="mt-4" size="md" isSelected={hasRandomPart} onChange={setHasRandomPart}>
            {texts.exercises.randomPart}
          </Switch>
          <Switch className="mt-3" size="md" isSelected={countFromZero} onChange={setCountFromZero}>
            {texts.exercises.countFromZero}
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
          <div role="group" aria-label={texts.exercises.view} className="mt-8 flex flex-wrap gap-2">
            {VIEWS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={PILL}
              >
                {texts.exercises.views[option]}
              </button>
            ))}
          </div>
          {view === 'paths' && (
            <>
              <p className="mt-4 text-sm text-gray-600">
                {texts.exercises.pathsIntro(CLEAN_RUNS_NEEDED, CLEAN_ACCURACY, REVIEW_AFTER_DAYS)}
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
              <div
                role="group"
                aria-label={texts.exercises.level}
                className="mt-4 flex flex-wrap gap-2"
              >
                {(['All', ...EXERCISE_LEVELS] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={level === option}
                    onClick={() => setLevel(option)}
                    className={PILL}
                  >
                    {texts.exercises.levels[option]}
                  </button>
                ))}
              </div>
              {EXERCISE_GROUPS.filter((group) => visible.some((e) => e.group === group)).map(
                (group) => (
                  <section key={group} className="mt-8">
                    <h3 className="text-lg font-medium text-gray-900">
                      {texts.exercises.groups[group]}
                    </h3>
                    {GROUP_VIDEOS[group] && (
                      <p className="text-sm text-gray-600">
                        {texts.exercises.video((text) => (
                          <a
                            href={GROUP_VIDEOS[group]}
                            target="_blank"
                            rel="noreferrer"
                            className="text-violet-700 underline"
                          >
                            {text}
                          </a>
                        ))}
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
  const texts = useTexts()
  const getText = useExerciseTexts()
  const suggestion = getSuggestion(progress)
  const reviews = getReviews(progress, now).slice(0, MAX_REVIEWS)
  const suggested = suggestion && getText(suggestion.exercise)
  return (
    <section className="mt-6 rounded-lg bg-violet-50 p-5">
      {suggestion && suggested ? (
        <>
          <h3 className="text-sm font-medium text-violet-900">
            {texts.exercises.suggestion[suggestion.kind]}
          </h3>
          <p className="mt-1 text-lg font-semibold text-gray-900">{suggested.title}</p>
          <p className="text-sm text-gray-600">{suggested.description}</p>
          <Link
            to={getExercisePath(suggestion.exercise, randomSeed)}
            className="mt-3 inline-block rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
          >
            {texts.exercises.practice}
          </Link>
        </>
      ) : (
        <p className="font-medium text-violet-900">{texts.exercises.allMastered}</p>
      )}
      {reviews.length > 0 && (
        <p className="mt-4 text-sm text-gray-700">
          {texts.exercises.toRefresh}{' '}
          {reviews.map((exercise, i) => (
            <span key={exercise.id}>
              {i > 0 && ', '}
              <Link
                to={getExercisePath(exercise, randomSeed)}
                className="text-violet-700 underline"
              >
                {getText(exercise).title}
              </Link>
            </span>
          ))}
        </p>
      )}
    </section>
  )
}

function BackupButtons({ onLoaded }: { onLoaded: () => void }) {
  const texts = useTexts()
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
      <h3 className="text-lg font-medium text-gray-900">{texts.backup.title}</h3>
      <p className="mt-1 text-sm text-gray-600">{texts.backup.intro}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={downloadBackup}
          className={`${PILL} inline-flex items-center gap-2`}
        >
          <Download aria-hidden className="size-4" />
          {texts.backup.save}
        </button>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`${PILL} inline-flex items-center gap-2`}
        >
          <Upload aria-hidden className="size-4" />
          {texts.backup.load}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          aria-label={texts.backup.file}
          className="hidden"
          onChange={(e) => handleFile(e.currentTarget)}
        />
      </div>
      <p role="status" className={`mt-3 text-sm ${isError ? 'text-red-700' : 'text-green-700'}`}>
        {result && texts.backup.results[result]}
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
  const texts = useTexts()
  const { title, description } = texts.exercises.paths[path.id]
  const total = path.exercises.length
  const mastered = path.exercises.filter(({ id }) => progress[id]?.mastered).length
  return (
    <details open={isOpen} className="mt-4 rounded-lg border border-gray-200 bg-white p-4">
      <summary className="cursor-pointer">
        <span className="text-lg font-medium text-gray-900">{title}</span>
        <span className="ml-2 text-sm text-gray-600 tabular-nums">
          {texts.exercises.mastered(mastered, total)}
        </span>
        <span className="mt-1 block text-sm text-gray-600">{description}</span>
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
  const texts = useTexts()
  const { getNumber } = useFingerNumbers()
  const { title, description } = useExerciseTexts()(exercise)
  const side = exercise.right.length > 0 ? 'right' : 'left'
  return (
    <Link
      to={getExercisePath(exercise, randomSeed)}
      className="flex flex-col rounded-md border border-gray-200 bg-white p-4 shadow-sm transition-colors hover:border-violet-400"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="font-medium text-gray-900">
          {step && `${step}. `}
          {title}
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${LEVEL_COLORS[exercise.level]}`}
        >
          {texts.exercises.levels[exercise.level]}
        </span>
      </span>
      <span className="mt-1 mb-3 text-sm text-gray-600">{description}</span>
      {status !== 'new' && (
        <span className={`mb-2 text-xs font-medium ${STATUS_COLORS[status]}`}>
          {texts.exercises.status[status]}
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
