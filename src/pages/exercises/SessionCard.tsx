import { Switch } from '@/components/Switch'
import { useSongManifest } from '@/features/data/library'
import { loadEarProgress } from '@/features/ear'
import { useTexts } from '@/features/i18n'
import { usePersistedState } from '@/features/persist'
import type { Progress } from '@/features/progress'
import { loadReadingProgress } from '@/features/reading'
import {
  countHardMeasures,
  createSession,
  getCurrentPart,
  getPartPath,
  goToNextPart,
  isPartStarted,
  loadStreak,
  pickSong,
  SESSION_MINUTES,
  type Session,
  type SessionMinutes,
  type SessionPart,
} from '@/features/session'
import { PartTitle } from '@/features/session/PartTitle'
import { useHandsFree } from '@/features/session/useHandsFree'
import { loadSightProgress } from '@/features/sight'
import { loadSongsProgress } from '@/features/song-progress'
import type { SongMetadata } from '@/types'
import { getKey } from '@/utils'
import { useEffect } from 'react'
import { Link } from 'react-router'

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
  const texts = useTexts()
  const { session } = props
  const streak = loadStreak()
  const { setStarted } = useHandsFree()
  // Back here, it only goes on after another click.
  useEffect(() => setStarted(false), [setStarted])
  return (
    <section className="mt-6 rounded-lg bg-violet-50 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-lg font-semibold text-gray-900">
          {session?.finishedAt ? texts.session.done : texts.session.title}
        </h3>
        {streak > 0 && (
          <p className="text-sm font-medium text-violet-900">{texts.session.streak(streak)}</p>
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
  const texts = useTexts()
  const songs = useSongManifest()
  const [songKey, setSongKey] = usePersistedState('practice/song', '')
  const [hasReading, setHasReading] = usePersistedState('practice/reading', true)
  const [hasEar, setHasEar] = usePersistedState('practice/ear', true)
  const getSongKey = (song: SongMetadata) => getKey(song.id, song.source)
  // The song may be gone, e.g. if its folder was removed.
  const chosen = songs.find((song) => getSongKey(song) === songKey)
  const { isOn: isHandsFree } = useHandsFree()
  const pick = (now: number) => pickSong(songs, progress, loadSongsProgress(), now)
  const song = chosen ?? pick(Date.now())

  const start = (minutes: SessionMinutes) => {
    const now = Date.now()
    const song = chosen ?? pick(now)
    const reading = hasReading ? loadReadingProgress() : undefined
    const sight = loadSightProgress()
    const ear = hasEar ? loadEarProgress() : undefined
    onChange(
      createSession({
        progress,
        now,
        minutes,
        song,
        reading,
        sight,
        ear,
        hasRandomPart,
        isHandsFree,
      }),
    )
  }

  return (
    <>
      <p className="mt-1 text-sm text-gray-600">{texts.session.intro}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {SESSION_MINUTES.map((minutes) => (
          <button key={minutes} type="button" onClick={() => start(minutes)} className={PRIMARY}>
            {texts.session.minutes(minutes)}
          </button>
        ))}
      </div>
      <Switch className="mt-4" size="md" isSelected={hasReading} onChange={setHasReading}>
        {texts.session.withReading}
      </Switch>
      <Switch className="mt-3" size="md" isSelected={hasEar} onChange={setHasEar}>
        {texts.session.withEar}
      </Switch>
      <HandsFreeSwitch />
      <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-gray-700">
        {texts.session.song}
        <select
          value={chosen ? songKey : ''}
          onChange={(e) => setSongKey(e.target.value)}
          className="max-w-full rounded-md border border-gray-300 bg-white px-2 py-1 text-sm"
        >
          <option value="">{texts.session.anySong}</option>
          {songs.map((song) => (
            <option key={getSongKey(song)} value={getSongKey(song)}>
              {song.title}
            </option>
          ))}
        </select>
      </label>
      {song && (
        <p className="mt-2 text-sm text-gray-600">
          {!chosen && texts.session.today(song.title)}
          <HardMeasures song={song} />
        </p>
      )}
    </>
  )
}

function RunningSession({
  session,
  onChange,
  randomSeed,
}: SessionCardProps & { session: Session }) {
  const texts = useTexts()
  const current = getCurrentPart(session)
  const { setStarted } = useHandsFree()
  const hasStarted = session.index > 0 || (!!current && isPartStarted(current))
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
            {texts.session.kinds[part.kind]}: <PartTitle part={part} />
            {part.kind === 'song' && <HardMeasures song={part} />}
            <span className="ml-2 font-normal text-gray-500">
              {part.runsDone > 0
                ? texts.session.runs(part.runsDone, part.runs)
                : part.loopSeconds
                  ? texts.session.practiced(Math.ceil(part.loopSeconds / 60))
                  : i < session.index
                    ? texts.session.skipped
                    : texts.session.about(part.minutes)}
            </span>
          </li>
        ))}
      </ol>
      <HandsFreeSwitch />
      <div className="mt-4 flex flex-wrap gap-2">
        {current && (
          <Link
            to={getPartPath(current, randomSeed)}
            onClick={() => setStarted(true)}
            className={PRIMARY}
          >
            {hasStarted ? texts.session.continue : texts.session.start}
          </Link>
        )}
        <button
          type="button"
          onClick={() => onChange(goToNextPart(session, Date.now()))}
          className={SECONDARY}
        >
          {isLast ? texts.session.finish : texts.session.nextPart}
        </button>
        <button type="button" onClick={() => onChange(undefined)} className={SECONDARY}>
          {texts.session.cancel}
        </button>
      </div>
    </>
  )
}

/** Going from run to run without touching anything but the piano. */
function HandsFreeSwitch() {
  const texts = useTexts().handsFree
  const { isOn, setWanted, hasKeyboard } = useHandsFree()
  return (
    <>
      <Switch
        className="mt-3"
        size="md"
        isSelected={isOn}
        isDisabled={!hasKeyboard}
        onChange={setWanted}
      >
        <span className="text-gray-800">{texts.title}</span>
      </Switch>
      <p className="mt-1 text-sm text-gray-600">{hasKeyboard ? texts.help : texts.needsKeyboard}</p>
    </>
  )
}

function FinishedSession({ session, onClose }: { session: Session; onClose: () => void }) {
  const texts = useTexts()
  const played = session.parts.filter(isPartStarted)
  const runs = played.reduce((sum, part) => sum + part.runsDone, 0)
  return (
    <>
      {played.length > 0 ? (
        <>
          <p className="mt-1 text-sm text-gray-600">{texts.session.played(runs)}</p>
          <ul className="mt-2 flex flex-col gap-1 text-sm text-gray-700">
            {played.map((part) => (
              <li key={part.id}>
                ✓ <PartTitle part={part} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-sm text-gray-600">{texts.session.allSkipped}</p>
      )}
      <button type="button" onClick={onClose} className={`mt-4 ${SECONDARY}`}>
        {texts.session.new}
      </button>
    </>
  )
}

/** Why the song is a good choice, if measures of it are still hard. */
function HardMeasures({ song }: { song: Pick<SongMetadata, 'id' | 'source'> }) {
  const texts = useTexts()
  const measures = countHardMeasures(loadSongsProgress(), song)
  if (measures === 0) return null
  return (
    <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-900">
      {texts.session.hardMeasures(measures)}
    </span>
  )
}
