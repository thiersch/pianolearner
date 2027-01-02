import { useSongManifest } from '@/features/data/library'
import { getExercise } from '@/features/exercises'
import { useFingerNumbers } from '@/features/fingering'
import { usePersistedState } from '@/features/persist'
import type { Progress } from '@/features/progress'
import {
  createSession,
  getCurrentPart,
  getPartPath,
  goToNextPart,
  loadStreak,
  pickSong,
  SESSION_MINUTES,
  type PartKind,
  type Session,
  type SessionMinutes,
  type SessionPart,
} from '@/features/session'
import type { SongMetadata } from '@/types'
import { getKey } from '@/utils'
import { Link } from 'react-router'

const KINDS: Record<PartKind, string> = {
  review: 'Refresh',
  current: 'Practice',
  new: 'Learn',
  song: 'Play',
}
const PRIMARY =
  'cursor-pointer rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700'
const SECONDARY =
  'cursor-pointer rounded-md border border-violet-300 px-4 py-2 text-sm font-medium text-violet-900 hover:bg-violet-100'

type SessionCardProps = {
  session: Session | undefined
  onChange: (session: Session | undefined) => void
  progress: Progress
  hasRandomPart: boolean
  randomSeed?: number
}

/** Puts together what to practice today and leads through it. */
export function SessionCard(props: SessionCardProps) {
  const { session } = props
  const streak = loadStreak()
  return (
    <section className="mt-6 rounded-lg bg-violet-50 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-lg font-semibold text-gray-900">
          {session?.finishedAt ? 'Done for today!' : 'Daily session'}
        </h3>
        {streak > 0 && (
          <p className="text-sm font-medium text-violet-900">
            {streak === 1 ? '1 day of practice' : `${streak} days in a row`}
          </p>
        )}
      </div>
      {!session ? (
        <NewSession {...props} />
      ) : session.finishedAt ? (
        <FinishedSession session={session} onClose={() => props.onChange(undefined)} />
      ) : (
        <RunningSession {...props} session={session} />
      )}
    </section>
  )
}

function NewSession({ onChange, progress, hasRandomPart }: SessionCardProps) {
  const songs = useSongManifest()
  const [songKey, setSongKey] = usePersistedState('practice/song', '')
  const getSongKey = (song: SongMetadata) => getKey(song.id, song.source)
  // The song may be gone, e.g. if its folder was removed.
  const chosen = songs.find((song) => getSongKey(song) === songKey)

  const start = (minutes: SessionMinutes) => {
    const now = Date.now()
    const song = chosen ?? pickSong(songs, progress, now)
    onChange(createSession({ progress, now, minutes, song, hasRandomPart }))
  }

  return (
    <>
      <p className="mt-1 text-sm text-gray-600">
        Refresh what you know, learn something new and finish with a song. How much time do you
        have?
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {SESSION_MINUTES.map((minutes) => (
          <button key={minutes} type="button" onClick={() => start(minutes)} className={PRIMARY}>
            {minutes} minutes
          </button>
        ))}
      </div>
      <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-gray-700">
        Song at the end
        <select
          value={chosen ? songKey : ''}
          onChange={(e) => setSongKey(e.target.value)}
          className="max-w-full rounded-md border border-gray-300 bg-white px-2 py-1 text-sm"
        >
          <option value="">A different one every day</option>
          {songs.map((song) => (
            <option key={getSongKey(song)} value={getSongKey(song)}>
              {song.title}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}

function RunningSession({
  session,
  onChange,
  randomSeed,
}: SessionCardProps & { session: Session }) {
  const current = getCurrentPart(session)
  const hasStarted = session.index > 0 || !!current?.runsDone
  const isLast = session.index === session.parts.length - 1
  return (
    <>
      <ol className="mt-3 flex flex-col gap-1.5 text-sm">
        {session.parts.map((part, i) => (
          <li
            key={part.id}
            aria-current={part === current ? 'step' : undefined}
            className={
              part === current
                ? 'font-semibold text-gray-900'
                : i < session.index
                  ? 'text-gray-500'
                  : 'text-gray-700'
            }
          >
            <span aria-hidden className="inline-block w-5">
              {i < session.index ? '✓' : `${i + 1}.`}
            </span>
            {KINDS[part.kind]}: <PartTitle part={part} />
            <span className="ml-2 font-normal text-gray-500">
              {part.runsDone > 0
                ? `${part.runsDone} of ${part.runs} ${part.runs === 1 ? 'run' : 'runs'}`
                : i < session.index
                  ? 'skipped'
                  : `about ${part.minutes} min`}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2">
        {current && (
          <Link to={getPartPath(current, randomSeed)} className={PRIMARY}>
            {hasStarted ? 'Continue' : 'Start'}
          </Link>
        )}
        <button
          type="button"
          onClick={() => onChange(goToNextPart(session, Date.now()))}
          className={SECONDARY}
        >
          {isLast ? 'Finish session' : 'Next part'}
        </button>
        <button type="button" onClick={() => onChange(undefined)} className={SECONDARY}>
          Cancel session
        </button>
      </div>
    </>
  )
}

function FinishedSession({ session, onClose }: { session: Session; onClose: () => void }) {
  const played = session.parts.filter((part) => part.runsDone > 0)
  const runs = played.reduce((sum, part) => sum + part.runsDone, 0)
  return (
    <>
      {played.length > 0 ? (
        <>
          <p className="mt-1 text-sm text-gray-600">
            You played {runs} {runs === 1 ? 'run' : 'runs'}:
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-sm text-gray-700">
            {played.map((part) => (
              <li key={part.id}>
                ✓ <PartTitle part={part} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-sm text-gray-600">You skipped everything this time.</p>
      )}
      <button type="button" onClick={onClose} className={`mt-4 ${SECONDARY}`}>
        New session
      </button>
    </>
  )
}

function PartTitle({ part }: { part: SessionPart }) {
  const songs = useSongManifest()
  const { formatText } = useFingerNumbers()
  const exercise = part.source === 'builtin' ? getExercise(part.id) : undefined
  const song = songs.find(({ id, source }) => id === part.id && source === part.source)
  return <>{exercise ? formatText(exercise.title) : (song?.title ?? part.id)}</>
}
