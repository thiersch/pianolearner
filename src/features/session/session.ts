import { getSuggestedEarLevel, type EarProgress } from '@/features/ear'
import {
  getExercise,
  getExerciseDuration,
  getExercisePath,
  withRandomPart,
  type Exercise,
} from '@/features/exercises'
import { getSettingsId } from '@/features/persist/song-settings'
import {
  getLeastRecentlyPlayed,
  getNextExercise,
  getReviews,
  getSuggestion,
  type Advice,
  type Progress,
} from '@/features/progress'
import { countKnown, getSuggestedLevel, type ReadingProgress } from '@/features/reading'
import {
  getLevelOfSong,
  getMelodyPath,
  getReadySightLevel,
  getSongIdOfLevel,
  type SightProgress,
} from '@/features/sight'
import {
  getSongStatus,
  isInProgress,
  type SongsProgress,
} from '@/features/song-progress/song-progress'
import type { SongMetadata } from '@/types'
import { getDay } from './days'

export const SESSION_MINUTES = [10, 15, 20] as const
export type SessionMinutes = (typeof SESSION_MINUTES)[number]

export type PartKind = 'review' | 'current' | 'new' | 'reading' | 'sight' | 'ear' | 'song'
/** The id of a part to read notes or to play by ear is the one of the level. Every run at sight is a new melody. */
export type SessionPart = Pick<SongMetadata, 'id' | 'source'> & {
  kind: PartKind
  /** Estimated, for all runs together. */
  minutes: number
  runs: number
  runsDone: number
  /** How long parts of it were looped, which counts like complete runs. */
  loopSeconds?: number
}
export type Session = {
  startedAt: number
  finishedAt?: number
  /** As chosen by the user. Missing in sessions of older versions. */
  minutes?: number
  parts: SessionPart[]
  /** The current part. */
  index: number
}
export type SessionSong = Pick<SongMetadata, 'id' | 'source' | 'duration'> &
  Partial<Pick<SongMetadata, 'difficulty'>>

/** Roughly from the easiest to the hardest. Without Christmas songs, which are not for every day. */
const SONGS = [
  'kuckuck.mid',
  'twinkle-twinkle-little-star.mid',
  'ode-to-joy.mid',
  'mary-had-a-little-lamb.mid',
  'lightly-row.mid',
  'alle-meine-entchen.mid',
  'largo-new-world.mid',
  'when-the-saints-go-marching-in.mid',
  'frere-jacques.mid',
  'hejo-spann-den-wagen-an.mid',
  'la-cucaracha.mid',
  'oh-susanna.mid',
  'klein-haeschen.mid',
  'glory-glory-hallelujah.mid',
  'coming-round-the-mountain.mid',
  'amazing-grace.mid',
  'brahms-lullaby.mid',
  'auld-lang-syne.mid',
  'bella-ciao.mid',
  'heinrich-der-vogler.mid',
  'aida-triumphal-march.mid',
  'greensleeves.mid',
  'toreador.mid',
  'minuet-in-g-major.mid',
  'swan-lake.mid',
  'march-in-d-major.mid',
  'canon-in-d.mid',
  'gymnopedie-no1.mid',
  'in-the-hall-of-the-mountain-king.mid',
  'fur-elise.mid',
  'the-entertainer.mid',
]
const EASY_SONGS = 4
/** So many mastered exercises make the next song available. */
const EXERCISES_PER_SONG = 3

/** Stays with the songs played last, otherwise none of them would ever be finished. */
const SONGS_IN_PROGRESS = 2
/** If only one song is in progress, every so many days there is another one. */
const DAYS_PER_OTHER_SONG = 3
/** How much harder a song may be than those that are available or already work. */
const MAX_STEP = 1.5

const REVIEWS: Record<SessionMinutes, number> = { 10: 1, 15: 2, 20: 3 }
const REVIEW_SECONDS = 90
/** Rounds of reading notes. */
const READING_ROUNDS: Record<SessionMinutes, number> = { 10: 1, 15: 2, 20: 2 }
const READING_ROUND_SECONDS = 75
/** Melodies to play at sight, once their notes are known. */
const MELODIES: Record<SessionMinutes, number> = { 10: 1, 15: 2, 20: 3 }
const MELODY_BEATS = 32
/** One round of ear training, in a short session only every so many days and instead of reading. */
const EAR_ROUND_SECONDS = 90
const DAYS_PER_EAR_ROUND = 3
const SONG_SHARE = 0.3
/** For the countdown and the summary of every run. */
const PAUSE_SECONDS = 12
/** Without hands, the summary is shown for a fixed time. */
const HANDS_FREE_PAUSE_SECONDS = 14
/** For the countdown of every pass through a loop. */
const LOOP_PAUSE_SECONDS = 3
/** More in a row gets boring. */
const MAX_RUNS = 8
/** If everything is mastered, there is more time to refresh. */
const EXTRA_REVIEWS = 2
const MAX_BREAK = 12 * 60 * 60 * 1000

/** Goes up by one every day. */
function getDayNumber(now: number): number {
  const [year, month, day] = getDay(now).split('-').map(Number)
  return Date.UTC(year, month - 1, day) / (24 * 60 * 60 * 1000)
}

/** How many measures of the song went wrong so far. */
export function countHardMeasures(
  songsProgress: SongsProgress,
  { id, source }: Pick<SessionSong, 'id' | 'source'>,
): number {
  const own = songsProgress[getSettingsId(id, source)]
  const status = own && getSongStatus(own)
  return status?.type === 'hard' ? status.measures : 0
}

/**
 * Another song every day: one that was started but doesn't work yet, whether it's built in or not.
 * Otherwise one out of a list that grows with the progress. Songs that are much too hard have to
 * wait, even if they were tried once.
 */
export function pickSong<T extends SessionSong>(
  songs: T[],
  progress: Progress,
  songsProgress: SongsProgress,
  now: number,
): T | undefined {
  const mastered = Object.values(progress).filter((own) => own.mastered).length
  const available = SONGS.flatMap((id) =>
    songs.filter((song) => song.source === 'builtin' && song.id === id),
  ).slice(0, EASY_SONGS + Math.floor(mastered / EXERCISES_PER_SONG))
  const dayNumber = getDayNumber(now)
  const pick = (from: T[], turn: number): T | undefined => from[turn % from.length]

  const getProgress = ({ id, source }: T) => songsProgress[getSettingsId(id, source)]
  const learned = songs.filter((song) => getProgress(song) && !isInProgress(getProgress(song)))
  const maxDifficulty =
    Math.max(0, ...[...available, ...learned].map(({ difficulty = 0 }) => difficulty)) + MAX_STEP
  const latest = songs
    .filter((song) => getProgress(song) && isInProgress(getProgress(song)))
    .filter(({ difficulty = 0 }) => difficulty <= maxDifficulty)
    .sort((a, b) => getProgress(b).lastPlayed - getProgress(a).lastPlayed)
    .slice(0, SONGS_IN_PROGRESS)
  // In the order of the list, so that playing one doesn't change whose turn it is.
  const started = songs.filter((song) => latest.includes(song))
  if (started.length === 0) return pick(available, dayNumber)
  if (started.length === 1 && dayNumber % DAYS_PER_OTHER_SONG === 0) {
    const others = available.filter((song) => song !== started[0])
    return pick(others, dayNumber / DAYS_PER_OTHER_SONG) ?? started[0]
  }
  return pick(started, dayNumber)
}

type SessionOptions = {
  progress: Progress
  now: number
  minutes: SessionMinutes
  song?: SessionSong
  /** Only to include reading notes. */
  reading?: ReadingProgress
  /** Comes together with reading notes. */
  sight?: SightProgress
  /** Only to include ear training. */
  ear?: EarProgress
  hasRandomPart: boolean
  isHandsFree?: boolean
}

/**
 * Single notes until some of them are known well enough for melodies, then both. A short session
 * only has time for one of them, so they take turns.
 */
function planReading(
  minutes: SessionMinutes,
  now: number,
  sight: SightProgress,
  reading?: ReadingProgress,
) {
  if (!reading) return { rounds: 0, melodies: 0 }
  const rounds = READING_ROUNDS[minutes]
  const sightLevel = getReadySightLevel(sight, reading)
  if (!sightLevel) return { rounds, melodies: 0 }
  const level = getSuggestedLevel(reading)
  const isAllKnown = countKnown(reading, level) === level.notes.length
  const melodies = MELODIES[minutes]
  if (isAllKnown) return { rounds: 0, melodies, sightLevel }
  if (minutes > SESSION_MINUTES[0]) return { rounds: 1, melodies, sightLevel }
  return getDayNumber(now) % 2 === 0
    ? { rounds: 1, melodies: 0 }
    : { rounds: 0, melodies, sightLevel }
}

/** First something to refresh, then up to two exercises to learn, notes to read, ear training and a song at the end. */
export function createSession({
  progress,
  now,
  minutes,
  song,
  reading,
  sight = {},
  ear,
  hasRandomPart,
  isHandsFree = false,
}: SessionOptions): Session {
  const pauseSeconds = isHandsFree ? HANDS_FREE_PAUSE_SECONDS : PAUSE_SECONDS
  const suggestion = getSuggestion(progress)?.exercise
  const learning: Exercise[] = suggestion
    ? [suggestion, getNextExercise(progress, suggestion.id)].filter((exercise) => !!exercise)
    : []
  const reviews =
    learning.length > 0
      ? getReviews(progress, now).slice(0, REVIEWS[minutes])
      : [...new Set([...getReviews(progress, now), ...getLeastRecentlyPlayed(progress)])].slice(
          0,
          REVIEWS[minutes] + EXTRA_REVIEWS,
        )

  const songSeconds = song ? SONG_SHARE * minutes * 60 : 0
  const isShort = minutes === SESSION_MINUTES[0]
  const hasEar = !!ear && (!isShort || getDayNumber(now) % DAYS_PER_EAR_ROUND === 0)
  const { rounds, melodies, sightLevel } = planReading(
    minutes,
    now,
    sight,
    hasEar && isShort ? undefined : reading,
  )
  const earSeconds = hasEar ? EAR_ROUND_SECONDS + pauseSeconds : 0
  const readingSeconds = rounds * (READING_ROUND_SECONDS + pauseSeconds)
  const melodySeconds = sightLevel ? (MELODY_BEATS * 60) / sightLevel.bpm : 0
  const sightSeconds = melodies * (melodySeconds + pauseSeconds)
  const exerciseSeconds = minutes * 60 - songSeconds - readingSeconds - sightSeconds - earSeconds
  const reviewSeconds = learning.length > 0 ? REVIEW_SECONDS : exerciseSeconds / reviews.length
  const learningSeconds = (exerciseSeconds - reviews.length * reviewSeconds) / learning.length

  const createPart = (
    { id, source, duration }: SessionSong,
    kind: PartKind,
    seconds: number,
  ): SessionPart => {
    const runSeconds = duration + pauseSeconds
    const runs = Math.min(MAX_RUNS, Math.max(1, Math.round(seconds / runSeconds)))
    return {
      id,
      source,
      kind,
      minutes: Math.max(1, Math.round((runs * runSeconds) / 60)),
      runs,
      runsDone: 0,
    }
  }
  const createExercisePart = (exercise: Exercise, kind: PartKind, seconds: number) => {
    const played = hasRandomPart ? withRandomPart(exercise, 0) : exercise
    const duration = getExerciseDuration(played)
    return createPart({ id: exercise.id, source: 'builtin', duration }, kind, seconds)
  }
  return {
    startedAt: now,
    minutes,
    index: 0,
    parts: [
      ...reviews.map((exercise) => createExercisePart(exercise, 'review', reviewSeconds)),
      ...learning.map((exercise) =>
        createExercisePart(exercise, progress[exercise.id] ? 'current' : 'new', learningSeconds),
      ),
      ...(reading && rounds > 0
        ? [
            createPart(
              {
                id: getSuggestedLevel(reading).id,
                source: 'builtin',
                duration: READING_ROUND_SECONDS,
              },
              'reading',
              readingSeconds,
            ),
          ]
        : []),
      ...(sightLevel && melodies > 0
        ? [
            createPart(
              {
                id: getSongIdOfLevel(sightLevel),
                source: 'generated',
                duration: melodySeconds,
              },
              'sight',
              sightSeconds,
            ),
          ]
        : []),
      ...(ear && hasEar
        ? [
            createPart(
              {
                id: getSuggestedEarLevel(ear).id,
                source: 'builtin',
                duration: EAR_ROUND_SECONDS,
              },
              'ear',
              earSeconds,
            ),
          ]
        : []),
      ...(song ? [createPart(song, 'song', songSeconds)] : []),
    ],
  }
}

/** Undefined if the session is finished. */
export const getCurrentPart = (session: Session): SessionPart | undefined =>
  session.parts[session.index]

const changeCurrentPart = (
  session: Session,
  change: (part: SessionPart) => Partial<SessionPart>,
): Session => ({
  ...session,
  parts: session.parts.map((part, i) =>
    i === session.index ? { ...part, ...change(part) } : part,
  ),
})

export const countRun = (session: Session): Session =>
  changeCurrentPart(session, ({ runsDone }) => ({ runsDone: runsDone + 1 }))

/** Counts a pass through a loop that took so many seconds. */
export const countLoop = (session: Session, seconds: number): Session =>
  changeCurrentPart(session, ({ loopSeconds = 0 }) => ({
    loopSeconds: loopSeconds + seconds + LOOP_PAUSE_SECONDS,
  }))

export const isPartStarted = ({ runsDone, loopSeconds = 0 }: SessionPart): boolean =>
  runsDone > 0 || loopSeconds > 0

/** Going beyond the last part finishes the session. */
export function goToPart(session: Session, index: number, now: number): Session {
  return index >= session.parts.length
    ? { ...session, index: session.parts.length, finishedAt: now }
    : { ...session, index }
}

export const goToNextPart = (session: Session, now: number): Session =>
  goToPart(session, session.index + 1, now)

/** Done after all runs, or earlier if more of them make no sense. */
export function isPartDone(
  { runs, runsDone, minutes, loopSeconds = 0 }: SessionPart,
  { advice, isLevelKnown = false }: { advice?: Advice; isLevelKnown?: boolean },
): boolean {
  return (
    runsDone / runs + loopSeconds / (minutes * 60) >= 1 ||
    isLevelKnown ||
    advice?.type === 'move-on' ||
    advice?.type === 'change'
  )
}

export const getSessionMinutes = ({ minutes, parts }: Session): number =>
  minutes ?? parts.reduce((sum, part) => sum + part.minutes, 0)

/** Whether to offer going on with it, or to show that it's done. Otherwise it's forgotten. */
export function isSessionCurrent({ startedAt, finishedAt }: Session, now: number): boolean {
  return finishedAt === undefined ? now - startedAt < MAX_BREAK : getDay(finishedAt) === getDay(now)
}

export function getPartPath({ id, source, kind }: SessionPart, randomSeed?: number): string {
  if (kind === 'reading') return `/notes?level=${id}`
  if (kind === 'ear') return `/ear?level=${id}`
  const sightLevel = kind === 'sight' ? getLevelOfSong(id) : undefined
  if (sightLevel) return getMelodyPath(sightLevel)
  const exercise = source === 'builtin' ? getExercise(id) : undefined
  return exercise
    ? getExercisePath(exercise, randomSeed)
    : `/play?source=${source}&id=${encodeURIComponent(id)}`
}
