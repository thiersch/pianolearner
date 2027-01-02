import {
  getExercise,
  getExerciseDuration,
  getExercisePath,
  withRandomPart,
  type Exercise,
} from '@/features/exercises'
import {
  getLeastRecentlyPlayed,
  getNextExercise,
  getReviews,
  getSuggestion,
  type Progress,
} from '@/features/progress'
import { getSuggestedLevel, type ReadingProgress } from '@/features/reading'
import type { SongMetadata } from '@/types'
import { getDay } from './days'

export const SESSION_MINUTES = [10, 15, 20] as const
export type SessionMinutes = (typeof SESSION_MINUTES)[number]

export type PartKind = 'review' | 'current' | 'new' | 'reading' | 'song'
/** The id of a part to read notes is the one of the level. */
export type SessionPart = Pick<SongMetadata, 'id' | 'source'> & {
  kind: PartKind
  /** Estimated, for all runs together. */
  minutes: number
  runs: number
  runsDone: number
}
export type Session = {
  startedAt: number
  finishedAt?: number
  parts: SessionPart[]
  /** The current part. */
  index: number
}
export type SessionSong = Pick<SongMetadata, 'id' | 'source' | 'duration'>

/** Roughly from the easiest to the hardest. */
const SONGS = [
  'twinkle-twinkle-little-star.mid',
  'ode-to-joy.mid',
  'la-cucaracha.mid',
  'greensleeves.mid',
  'minuet-in-g-major.mid',
  'swan-lake.mid',
  'march-in-d-major.mid',
  'canon-in-d.mid',
  'gymnopedie-no1.mid',
  'in-the-hall-of-the-mountain-king.mid',
  'fur-elise.mid',
  'the-entertainer.mid',
]
const EASY_SONGS = 3
/** So many mastered exercises make the next song available. */
const EXERCISES_PER_SONG = 6

const REVIEWS: Record<SessionMinutes, number> = { 10: 1, 15: 2, 20: 3 }
const REVIEW_SECONDS = 90
/** Rounds of reading notes. */
const READING_ROUNDS: Record<SessionMinutes, number> = { 10: 1, 15: 2, 20: 2 }
const READING_ROUND_SECONDS = 75
const SONG_SHARE = 0.3
/** For the countdown and the summary of every run. */
const PAUSE_SECONDS = 12
/** More in a row gets boring. */
const MAX_RUNS = 8
/** If everything is mastered, there is more time to refresh. */
const EXTRA_REVIEWS = 2
const MAX_BREAK = 12 * 60 * 60 * 1000

/** Another song every day, out of more and more of them. */
export function pickSong(songs: SessionSong[], progress: Progress, now: number) {
  const mastered = Object.values(progress).filter((own) => own.mastered).length
  const available = SONGS.flatMap((id) =>
    songs.filter((song) => song.source === 'builtin' && song.id === id),
  ).slice(0, EASY_SONGS + Math.floor(mastered / EXERCISES_PER_SONG))
  const [year, month, day] = getDay(now).split('-').map(Number)
  const dayNumber = Date.UTC(year, month - 1, day) / (24 * 60 * 60 * 1000)
  return available.length > 0 ? available[dayNumber % available.length] : undefined
}

type SessionOptions = {
  progress: Progress
  now: number
  minutes: SessionMinutes
  song?: SessionSong
  /** Only to include reading notes. */
  reading?: ReadingProgress
  hasRandomPart: boolean
}

/** First something to refresh, then up to two exercises to learn, notes to read and a song at the end. */
export function createSession({
  progress,
  now,
  minutes,
  song,
  reading,
  hasRandomPart,
}: SessionOptions): Session {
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
  const readingSeconds = reading
    ? READING_ROUNDS[minutes] * (READING_ROUND_SECONDS + PAUSE_SECONDS)
    : 0
  const exerciseSeconds = minutes * 60 - songSeconds - readingSeconds
  const reviewSeconds = learning.length > 0 ? REVIEW_SECONDS : exerciseSeconds / reviews.length
  const learningSeconds = (exerciseSeconds - reviews.length * reviewSeconds) / learning.length

  const createPart = (
    { id, source, duration }: SessionSong,
    kind: PartKind,
    seconds: number,
  ): SessionPart => {
    const runSeconds = duration + PAUSE_SECONDS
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
    index: 0,
    parts: [
      ...reviews.map((exercise) => createExercisePart(exercise, 'review', reviewSeconds)),
      ...learning.map((exercise) =>
        createExercisePart(exercise, progress[exercise.id] ? 'current' : 'new', learningSeconds),
      ),
      ...(reading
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
      ...(song ? [createPart(song, 'song', songSeconds)] : []),
    ],
  }
}

/** Undefined if the session is finished. */
export const getCurrentPart = (session: Session): SessionPart | undefined =>
  session.parts[session.index]

export function countRun(session: Session): Session {
  return {
    ...session,
    parts: session.parts.map((part, i) =>
      i === session.index ? { ...part, runsDone: part.runsDone + 1 } : part,
    ),
  }
}

export function goToNextPart(session: Session, now: number): Session {
  const index = Math.min(session.index + 1, session.parts.length)
  return index === session.parts.length
    ? { ...session, index, finishedAt: now }
    : { ...session, index }
}

/** Whether to offer going on with it, or to show that it's done. Otherwise it's forgotten. */
export function isSessionCurrent({ startedAt, finishedAt }: Session, now: number): boolean {
  return finishedAt === undefined ? now - startedAt < MAX_BREAK : getDay(finishedAt) === getDay(now)
}

export function getPartPath({ id, source, kind }: SessionPart, randomSeed?: number): string {
  if (kind === 'reading') return `/notes?level=${id}`
  const exercise = source === 'builtin' ? getExercise(id) : undefined
  return exercise
    ? getExercisePath(exercise, randomSeed)
    : `/play?source=${source}&id=${encodeURIComponent(id)}`
}
