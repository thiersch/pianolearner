import type { Language } from '@/features/i18n/language'
import { getGermanName, getKey, getNote, getOctave, isBlack, type Note } from '@/features/theory'
import type { Clef } from '@/types'

/** A note as it is written: F♯ and G♭ are the same key, but have to be learned separately. */
export type ReadingNote = {
  /** E.g. 'treble/F#4' */
  id: string
  clef: Clef
  midi: number
  /** The note without its accidental, which decides the position on the staff. */
  natural: number
  accidental?: 'sharp' | 'flat'
}

export type NoteProgress = {
  /** How many times it was asked. */
  answers: number
  lastPlayed: number
  /** From 0 to 1. Each new answer counts as much as all before it. */
  mistakes: number
  /** Average milliseconds of right answers, newer ones count more. */
  time: number
}
/** By the id of the note. */
export type ReadingProgress = Record<string, NoteProgress>

export const ROUND_LENGTH = 20
/** Whoever takes longer was probably distracted. */
const MAX_TIME = 10_000
/** Right answers within this time are good enough. */
const KNOWN_TIME = 4_000
const KNOWN_MISTAKES = 0.2
const KNOWN_ANSWERS = 2

/** Up to one ledger line above and below the staff. */
export const CLEF_RANGE: Record<Clef, { low: number; high: number }> = {
  treble: { low: getNote('C4'), high: getNote('A5') },
  bass: { low: getNote('E2'), high: getNote('C4') },
}

const STEPS: Note[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const ACCIDENTALS = [
  { type: undefined, id: '', offset: 0 },
  { type: 'sharp', id: '#', offset: 1 },
  { type: 'flat', id: 'b', offset: -1 },
] as const

function getNotes(clef: Clef, hasAccidentals: boolean): ReadingNote[] {
  const { low, high } = CLEF_RANGE[clef]
  const notes: ReadingNote[] = []
  for (let octave = 2; octave <= 5; octave++) {
    for (const step of STEPS) {
      const natural = getNote(step + octave)
      for (const { type, id, offset } of ACCIDENTALS) {
        const midi = natural + offset
        if (midi < low || midi > high) continue
        // Without E♯, F♭ and the like, which are rare.
        if (type && (!hasAccidentals || !isBlack(midi))) continue
        notes.push({
          id: `${clef}/${step}${id}${octave}`,
          clef,
          midi,
          natural,
          accidental: type,
        })
      }
    }
  }
  return notes
}

/** E.g. 'F♯4', or 'Fis4' in German */
export function getReadingNoteName(
  { natural, accidental }: Pick<ReadingNote, 'natural' | 'accidental'>,
  language: Language,
): string {
  const step = getKey(natural)
  const octave = getOctave(natural)
  if (language === 'de') {
    return getGermanName(step, accidental === 'sharp' ? 1 : accidental === 'flat' ? -1 : 0) + octave
  }
  return step + (accidental === 'sharp' ? '♯' : accidental === 'flat' ? '♭' : '') + octave
}

/** Titles and descriptions are in the texts of the interface. */
export type ReadingLevelId = 'treble' | 'bass' | 'both' | 'accidentals'
export type ReadingLevel = {
  id: ReadingLevelId
  clefs: Clef[]
  notes: ReadingNote[]
}

const createLevel = (id: ReadingLevelId, clefs: Clef[], hasAccidentals = false): ReadingLevel => ({
  id,
  clefs,
  notes: clefs.flatMap((clef) => getNotes(clef, hasAccidentals)),
})

export const READING_LEVELS: ReadingLevel[] = [
  createLevel('treble', ['treble']),
  createLevel('bass', ['bass']),
  createLevel('both', ['treble', 'bass']),
  createLevel('accidentals', ['treble', 'bass'], true),
]

export function isKnown(progress: ReadingProgress, { id }: ReadingNote): boolean {
  const own = progress[id]
  return (
    own !== undefined &&
    own.answers >= KNOWN_ANSWERS &&
    own.mistakes < KNOWN_MISTAKES &&
    own.time <= KNOWN_TIME
  )
}

export const countKnown = (progress: ReadingProgress, { notes }: ReadingLevel) =>
  notes.filter((note) => isKnown(progress, note)).length

/** The first level with notes to learn, or the last one, which contains all others. */
export const getSuggestedLevel = (progress: ReadingProgress): ReadingLevel =>
  READING_LEVELS.find((level) => countKnown(progress, level) < level.notes.length) ??
  READING_LEVELS[READING_LEVELS.length - 1]

/** How often a note comes up compared to one that is read without trouble. */
export function getWeight(progress: ReadingProgress, { id }: ReadingNote): number {
  const own = progress[id]
  if (!own) return 3
  const slowness = Math.min(Math.max(own.time / KNOWN_TIME - 0.5, 0), 1)
  return 1 + 6 * own.mistakes + 2 * slowness
}

export function pickNote(
  progress: ReadingProgress,
  level: ReadingLevel,
  previous: ReadingNote | undefined,
  random: () => number,
): ReadingNote {
  const notes = level.notes.filter(({ id }) => id !== previous?.id)
  const total = notes.reduce((sum, note) => sum + getWeight(progress, note), 0)
  let rest = random() * total
  for (const note of notes) {
    rest -= getWeight(progress, note)
    if (rest < 0) return note
  }
  return notes[notes.length - 1]
}

export type Answer = { note: ReadingNote; isRight: boolean; time: number }

export type Round = {
  level: ReadingLevel
  note: ReadingNote
  /** When the note appeared. */
  shownAt: number
  /** The last wrong key for this note. It stays until the right key is played. */
  wrongKey?: number
  /** The first answer to each note. */
  answers: Answer[]
  isFinished: boolean
}

export const startRound = (
  progress: ReadingProgress,
  level: ReadingLevel,
  now: number,
  random: () => number,
): Round => ({
  level,
  note: pickNote(progress, level, undefined, random),
  shownAt: now,
  answers: [],
  isFinished: false,
})

function recordAnswer(
  progress: ReadingProgress,
  { note, isRight, time }: Answer,
  now: number,
): ReadingProgress {
  const before = progress[note.id]
  const mistake = isRight ? 0 : 1
  // The time of a wrong answer says nothing.
  const oldTime = before?.time ?? MAX_TIME
  const wasEverRight = oldTime < MAX_TIME
  return {
    ...progress,
    [note.id]: {
      answers: (before?.answers ?? 0) + 1,
      lastPlayed: now,
      mistakes: before ? (before.mistakes + mistake) / 2 : mistake,
      time: !isRight ? oldTime : wasEverRight ? Math.round((oldTime + time) / 2) : time,
    },
  }
}

/** Only the first key counts for the progress, but the next note needs the right one. */
export function playKey(
  round: Round,
  progress: ReadingProgress,
  key: number,
  now: number,
  random: () => number,
): { round: Round; progress: ReadingProgress } {
  if (round.isFinished) return { round, progress }
  const { note, level } = round
  const isRight = key === note.midi
  let { answers } = round
  if (round.wrongKey === undefined) {
    const time = Math.min(Math.max(now - round.shownAt, 0), MAX_TIME)
    const answer = { note, isRight, time }
    answers = [...answers, answer]
    progress = recordAnswer(progress, answer, now)
  }
  if (!isRight) return { round: { ...round, answers, wrongKey: key }, progress }
  if (answers.length >= ROUND_LENGTH) {
    return { round: { ...round, answers, wrongKey: undefined, isFinished: true }, progress }
  }
  return {
    round: {
      level,
      note: pickNote(progress, level, note, random),
      shownAt: now,
      answers,
      isFinished: false,
    },
    progress,
  }
}

export type RoundSummary = {
  right: number
  total: number
  /** Average milliseconds of the right answers. */
  time?: number
  /** Notes that went wrong, without duplicates. */
  missed: ReadingNote[]
}

export function summarizeRound({ answers }: Round): RoundSummary {
  const right = answers.filter(({ isRight }) => isRight)
  const missed = new Map(
    answers.filter(({ isRight }) => !isRight).map(({ note }) => [note.id, note]),
  )
  return {
    right: right.length,
    total: answers.length,
    time:
      right.length > 0 ? right.reduce((sum, { time }) => sum + time, 0) / right.length : undefined,
    missed: [...missed.values()],
  }
}

/** Checks progress from a file. Returns undefined if anything about it is wrong. */
export function parseReadingProgress(value: unknown): ReadingProgress | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const entries: [string, NoteProgress][] = []
  for (const [id, own] of Object.entries(value)) {
    if (typeof own !== 'object' || own === null) return undefined
    const { answers, lastPlayed, mistakes, time } = own
    const numbers = [answers, lastPlayed, mistakes, time]
    if (!numbers.every((number) => Number.isFinite(number) && number >= 0)) return undefined
    if (mistakes > 1) return undefined
    entries.push([id, { answers, lastPlayed, mistakes, time }])
  }
  return Object.fromEntries(entries)
}

/** The newer state of every note wins. */
export function mergeReadingProgress(
  own: ReadingProgress,
  loaded: ReadingProgress,
): ReadingProgress {
  const merged = { ...own }
  for (const [id, other] of Object.entries(loaded)) {
    if (!own[id] || other.lastPlayed > own[id].lastPlayed) merged[id] = other
  }
  return merged
}
