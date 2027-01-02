import { getNote } from '@/features/theory'

/** Titles and descriptions are in the texts of the interface. */
export type EarLevelId = 'tones' | 'up' | 'down' | 'chords' | 'melodies'
export type ChordType = 'major' | 'minor'
/** What has to be recognized: a step in semitones, negative if it goes down, or a chord. */
export type EarItem = { id: string; semitones: number } | { id: string; chord: ChordType }

export type EarLevel = { id: EarLevelId; items: EarItem[] }

export type ItemProgress = {
  /** How many times it was asked. */
  answers: number
  lastPlayed: number
  /** From 0 to 1. Each new answer counts as much as all before it. */
  mistakes: number
}
/** By the id of the item. */
export type EarProgress = Record<string, ItemProgress>

export const QUESTIONS = 10
const KNOWN_MISTAKES = 0.2
/** More than for reading notes, because guessing is easier. */
const KNOWN_ANSWERS = 3
/** After so many wrong keys for the same note, the right one is shown. */
export const WRONG_KEYS_UNTIL_HELP = 2

const MIDDLE_C = getNote('C4')
/** All questions fit on the piano on the screen. */
export const EAR_RANGE = { low: MIDDLE_C, high: getNote('C6') }
/** Notes in the middle are easier to hear than very high ones. */
const MAX_START = getNote('B4')
const FIVE_NOTES = [0, 2, 4, 5, 7]
const MELODY_LENGTH = 4
const CHORDS: Record<ChordType, number[]> = { major: [0, 4, 7], minor: [0, 3, 7] }

const steps = (level: EarLevelId, semitones: number[]): EarLevel => ({
  id: level,
  items: semitones.map((semitones) => ({ id: `${level}/${semitones}`, semitones })),
})

const MELODY_STEPS = [
  ...new Set(FIVE_NOTES.flatMap((a) => FIVE_NOTES.map((b) => b - a)).filter((step) => step !== 0)),
].sort((a, b) => a - b)

export const EAR_LEVELS: EarLevel[] = [
  steps('tones', [2, 4, 5, 7]),
  steps('up', [1, 2, 3, 4, 5, 7, 12]),
  steps('down', [-1, -2, -3, -4, -5, -7, -12]),
  {
    id: 'chords',
    items: (['major', 'minor'] as const).map((chord) => ({ id: `chords/${chord}`, chord })),
  },
  steps('melodies', MELODY_STEPS),
]

/** Finds the item of a saved id, also of other levels. */
export const getEarItem = (id: string): EarItem | undefined =>
  EAR_LEVELS.flatMap(({ items }) => items).find((item) => item.id === id)

export function isHeard(progress: EarProgress, { id }: EarItem): boolean {
  const own = progress[id]
  return own !== undefined && own.answers >= KNOWN_ANSWERS && own.mistakes < KNOWN_MISTAKES
}

export const countHeard = (progress: EarProgress, { items }: EarLevel) =>
  items.filter((item) => isHeard(progress, item)).length

const isComplete = (progress: EarProgress, level: EarLevel) =>
  countHeard(progress, level) === level.items.length

/** The first level that isn't complete yet, otherwise the last one. */
export const getSuggestedEarLevel = (progress: EarProgress): EarLevel =>
  EAR_LEVELS.find((level) => !isComplete(progress, level)) ?? EAR_LEVELS[EAR_LEVELS.length - 1]

/** How often an item comes up compared to one that is heard without trouble. */
export function getEarWeight(progress: EarProgress, { id }: EarItem): number {
  const own = progress[id]
  return own ? 1 + 8 * own.mistakes : 3
}

export type Question = {
  /** The first one is shown, because hardly anyone has perfect pitch. */
  notes: number[]
  /** Its notes sound together and can be played in any order. */
  isChord: boolean
  /** What the notes after the first one ask for. A chord is a single item. */
  itemIds: string[]
}

type Random = () => number

function pickItem(progress: EarProgress, items: EarItem[], random: Random): EarItem {
  let rest = random() * items.reduce((sum, item) => sum + getEarWeight(progress, item), 0)
  for (const item of items) {
    rest -= getEarWeight(progress, item)
    if (rest < 0) return item
  }
  return items[items.length - 1]
}

const pickBetween = (low: number, high: number, random: Random) =>
  low + Math.floor(random() * (high - low + 1))

function createMelody(progress: EarProgress, { items }: EarLevel, random: Random): Question {
  const start = pickBetween(MIDDLE_C, MAX_START, random)
  const notes = [0]
  const itemIds: string[] = []
  while (notes.length < MELODY_LENGTH) {
    const last = notes[notes.length - 1]
    // Only notes of the same five-finger position
    const possible = items.filter(
      (item) => 'semitones' in item && FIVE_NOTES.includes(last + item.semitones),
    )
    const item = pickItem(progress, possible, random)
    if (!('semitones' in item)) break
    notes.push(last + item.semitones)
    itemIds.push(item.id)
  }
  return { notes: notes.map((note) => start + note), isChord: false, itemIds }
}

export function createQuestion(
  progress: EarProgress,
  level: EarLevel,
  random: Random,
  previous?: Question,
): Question {
  if (level.id === 'melodies') return createMelody(progress, level, random)
  // With two chords, always changing them would give the answer away.
  const items =
    level.items.length > 2
      ? level.items.filter(({ id }) => id !== previous?.itemIds[0])
      : level.items
  const item = pickItem(progress, items, random)
  if ('chord' in item) {
    const start = pickBetween(MIDDLE_C, MAX_START, random)
    const notes = CHORDS[item.chord].map((offset) => start + offset)
    return { notes, isChord: true, itemIds: [item.id] }
  }
  const { semitones } = item
  const low = MIDDLE_C + Math.max(0, -semitones)
  const start = level.id === 'tones' ? MIDDLE_C : pickBetween(low, Math.max(low, MAX_START), random)
  return { notes: [start, start + semitones], isChord: false, itemIds: [item.id] }
}

export type EarRound = {
  level: EarLevel
  question: Question
  /** The notes that are still to be played. */
  open: number[]
  /** Wrong keys since the last right one. */
  wrongKeys: number[]
  /** Whether anything went wrong in this question. */
  hasMistake: boolean
  /** One for each finished question: whether it was right the first time. */
  results: boolean[]
  /** The finished question before this one. */
  previous?: Question
  /** Items that went wrong, without duplicates. */
  missed: string[]
  isFinished: boolean
}

export function startEarRound(progress: EarProgress, level: EarLevel, random: Random): EarRound {
  const question = createQuestion(progress, level, random)
  return {
    level,
    question,
    open: question.notes,
    wrongKeys: [],
    hasMistake: false,
    results: [],
    missed: [],
    isFinished: false,
  }
}

/** The keys that are right at the moment. */
export const getRightKeys = ({ question, open }: EarRound): number[] =>
  question.isChord ? open : open.slice(0, 1)

const isAtFirstNote = ({ question, open }: EarRound) => open.length === question.notes.length

/** The key to show on the piano: the first one, or the right one after some wrong ones. */
export function getShownKey(round: EarRound): number | undefined {
  const needsHelp = round.wrongKeys.length >= WRONG_KEYS_UNTIL_HELP
  return isAtFirstNote(round) || needsHelp ? getRightKeys(round)[0] : undefined
}

function recordAnswer(
  progress: EarProgress,
  id: string,
  isRight: boolean,
  now: number,
): EarProgress {
  const before = progress[id]
  const mistake = isRight ? 0 : 1
  return {
    ...progress,
    [id]: {
      answers: (before?.answers ?? 0) + 1,
      lastPlayed: now,
      mistakes: before ? (before.mistakes + mistake) / 2 : mistake,
    },
  }
}

/** Only the first key for each item counts, but to go on, the right one is needed. */
export function playEarKey(
  round: EarRound,
  progress: EarProgress,
  key: number,
  now: number,
  random: Random,
): { round: EarRound; progress: EarProgress } {
  if (round.isFinished) return { round, progress }
  const { level, question, open, wrongKeys } = round
  const position = question.notes.length - open.length
  const itemId = question.itemIds[question.isChord ? 0 : position - 1]

  if (!getRightKeys(round).includes(key)) {
    // The first note is shown, so it says nothing. Notes of a chord may be repeated.
    if (isAtFirstNote(round))
      return { round: { ...round, wrongKeys: [...wrongKeys, key] }, progress }
    if (question.isChord && question.notes.includes(key)) return { round, progress }
    const isFirst = question.isChord ? !round.hasMistake : wrongKeys.length === 0
    return {
      round: {
        ...round,
        wrongKeys: [...wrongKeys, key],
        hasMistake: true,
        missed: [...new Set([...round.missed, itemId])],
      },
      progress: isFirst ? recordAnswer(progress, itemId, false, now) : progress,
    }
  }

  const rest = open.filter((note, i) => (question.isChord ? note !== key : i > 0))
  const isItemDone = question.isChord ? rest.length === 0 && !round.hasMistake : position > 0
  if (isItemDone && wrongKeys.length === 0) progress = recordAnswer(progress, itemId, true, now)
  if (rest.length > 0) return { round: { ...round, open: rest, wrongKeys: [] }, progress }

  const results = [...round.results, !round.hasMistake]
  const isFinished = results.length >= QUESTIONS
  const next = isFinished ? question : createQuestion(progress, level, random, question)
  return {
    round: {
      ...round,
      question: next,
      open: next.notes,
      wrongKeys: [],
      hasMistake: false,
      results,
      previous: question,
      isFinished,
    },
    progress,
  }
}

/** Checks progress from a file. Returns undefined if anything about it is wrong. */
export function parseEarProgress(value: unknown): EarProgress | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const entries: [string, ItemProgress][] = []
  for (const [id, own] of Object.entries(value)) {
    if (typeof own !== 'object' || own === null) return undefined
    const { answers, lastPlayed, mistakes } = own
    const numbers = [answers, lastPlayed, mistakes]
    if (!numbers.every((number) => Number.isFinite(number) && number >= 0)) return undefined
    if (mistakes > 1) return undefined
    entries.push([id, { answers, lastPlayed, mistakes }])
  }
  return Object.fromEntries(entries)
}

/** The newer state of every item wins. */
export function mergeEarProgress(own: EarProgress, loaded: EarProgress): EarProgress {
  const merged = { ...own }
  for (const [id, other] of Object.entries(loaded)) {
    if (!own[id] || other.lastPlayed > own[id].lastPlayed) merged[id] = other
  }
  return merged
}
