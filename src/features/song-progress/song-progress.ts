import type { Song, SongNote } from '@/types'
import { clamp, round } from '@/utils'

type HandName = 'left' | 'right'
export const HANDS = ['left', 'right'] as const

/** How well one hand plays a measure. */
export type Stat = {
  /** The share of notes that went wrong, from 0 to 1. Newer passes count more. */
  mistakes: number
  /** The fastest tempo this is about. 1 = the tempo of the song, 0 = the app waited for the keys. */
  speed: number
}
type Hands = { left?: Stat; right?: Stat }
export type MeasureProgress = {
  /** When playing with both hands. */
  together?: Hands
  /** When playing only this hand. */
  alone?: Hands
}
export type SongProgress = {
  lastPlayed: number
  /** By the number of the measure. */
  measures: Record<string, MeasureProgress>
}
/** By the id of the song in the settings, which is the same on every device. */
export type SongsProgress = Record<string, SongProgress>

/** A run through the song or a pass through a part of it. */
export type Pass = {
  played: Iterable<SongNote>
  missed: { has: (note: SongNote) => boolean }
  wrong: { has: (note: SongNote) => boolean }
  hand: HandName | 'both'
  speed: number
  waiting: boolean
}

/** The tracks of both hands. */
export type HandTracks = { left?: number; right?: number }

/** What to loop next. */
export type PracticeStep = {
  from: number
  to: number
  hand: HandName | 'both'
  /** The tempo to start with. */
  speed: number
  /** The tempo at which the mistakes happened. */
  targetSpeed: number
}

export type SongStatus =
  | { type: 'hard'; measures: number }
  /** No mistakes, but the hands were never played together. */
  | { type: 'hands-alone' }
  /** The speed is the slowest one of all measures. */
  | { type: 'good'; speed: number }

const HARD = 0.2
/** How much the latest pass counts. */
const WEIGHT = 0.5
const MAX_MEASURES = 4
export const SLOWER = 0.2
export const MIN_SPEED = 0.4

export const isHard = (stat: Stat | undefined): boolean => !!stat && stat.mistakes >= HARD

function updateStat(before: Stat | undefined, mistakes: number, speed: number): Stat | undefined {
  // Mistakes while trying it even faster don't matter.
  if (speed > 1 && mistakes > 0) return before
  const now = { mistakes: round(mistakes, 3), speed: Math.min(1, speed) }
  if (!before) return now
  // Doing better at a slower tempo doesn't mean that it works at the faster one.
  if (now.speed < before.speed && now.mistakes <= before.mistakes) return before
  return {
    mistakes: round(before.mistakes + WEIGHT * (now.mistakes - before.mistakes), 3),
    speed: Math.max(before.speed, now.speed),
  }
}

/** The share of mistakes of one hand by measure. */
function getMistakes({ played, missed, wrong }: Pass, track: number): Map<number, number> {
  const notes = [...played].filter((note) => note.track === track)
  // Before the first and after the last key, or without any, the user has only been listening.
  const tried = notes.filter((note) => !missed.has(note) || wrong.has(note))
  const numbers = tried.map((note) => note.measure)
  const first = Math.min(...numbers)
  const last = Math.max(...numbers)
  const counts = new Map<number, { total: number; mistakes: number }>()
  for (const note of notes) {
    if (note.measure < first || note.measure > last || tried.length === 0) continue
    const { total, mistakes } = counts.get(note.measure) ?? { total: 0, mistakes: 0 }
    const isMistake = missed.has(note) || wrong.has(note)
    counts.set(note.measure, { total: total + 1, mistakes: mistakes + (isMistake ? 1 : 0) })
  }
  return new Map([...counts].map(([number, count]) => [number, count.mistakes / count.total]))
}

export function recordPass(
  before: SongProgress | undefined,
  pass: Pass,
  tracks: HandTracks,
  now: number,
): SongProgress | undefined {
  const speed = pass.waiting ? 0 : pass.speed
  const measures = { ...before?.measures }
  let hasChanged = false
  for (const hand of HANDS) {
    const track = tracks[hand]
    if (track === undefined || (pass.hand !== 'both' && pass.hand !== hand)) continue
    for (const [number, mistakes] of getMistakes(pass, track)) {
      hasChanged = true
      const { together, alone } = measures[number] ?? {}
      const update = (hands: Hands | undefined): Hands => {
        const stat = updateStat(hands?.[hand], mistakes, speed)
        return stat ? { ...hands, [hand]: stat } : { ...hands }
      }
      if (pass.hand !== 'both') {
        measures[number] = { ...measures[number], alone: update(alone) }
      } else {
        measures[number] = {
          together: update(together),
          // What works with both hands works with one, too. The opposite says nothing.
          ...(alone && { alone: alone[hand] && mistakes < HARD ? update(alone) : alone }),
        }
      }
    }
  }
  return hasChanged ? { lastPlayed: now, measures } : before
}

/** The mistakes that make this measure hard for one hand, if any. */
function getHardStat(measure: MeasureProgress | undefined, hand: HandName): Stat | undefined {
  return [measure?.together?.[hand], measure?.alone?.[hand]].find(isHard)
}

/** Whether to practice the hand alone before playing with both. */
function needsAlone(measure: MeasureProgress | undefined, hand: HandName): boolean {
  const hard = getHardStat(measure, hand)
  const alone = measure?.alone?.[hand]
  return !!hard && (!alone || isHard(alone) || alone.speed < hard.speed)
}

const getDifficulty = (measure: MeasureProgress | undefined, hand: HandName) =>
  getHardStat(measure, hand)?.mistakes ?? 0

type Passage = { from: number; to: number }

const getNumbers = ({ from, to }: Passage) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i)

/** The neighboring hard measures with the most mistakes. */
function getHardestPassage({ measures }: SongProgress, song: Song): Passage | undefined {
  let best: (Passage & { difficulty: number }) | undefined
  // The file may have been replaced by a shorter one.
  const numbers = new Set(song.measures.map(({ number }) => number))
  for (const from of [...numbers].sort((a, b) => a - b)) {
    let difficulty = 0
    for (let to = from; to < from + MAX_MEASURES && numbers.has(to); to++) {
      const own = getDifficulty(measures[to], 'left') + getDifficulty(measures[to], 'right')
      if (own === 0) break
      difficulty += own
      if (!best || difficulty > best.difficulty) best = { from, to, difficulty }
    }
  }
  return best && { from: best.from, to: best.to }
}

/** First each hand that has trouble, the worse one first, then both together. */
function getStep(
  { measures }: SongProgress,
  passage: Passage,
  song: Song,
  tracks: HandTracks,
): PracticeStep {
  const { from, to } = passage
  const numbers = getNumbers(passage)
  const hasBothHands = HANDS.every((hand) =>
    song.notes.some(
      (note) => note.track === tracks[hand] && note.measure >= from && note.measure <= to,
    ),
  )
  const getSum = (hand: HandName) =>
    numbers.reduce((sum, number) => sum + getDifficulty(measures[number], hand), 0)
  const [hand = 'both'] = HANDS.filter(
    (hand) => hasBothHands && numbers.some((number) => needsAlone(measures[number], hand)),
  ).sort((a, b) => getSum(b) - getSum(a))
  const speeds = numbers.flatMap((number) =>
    HANDS.map((hand) => getHardStat(measures[number], hand)?.speed ?? 0),
  )
  // Without any rhythm so far, the aim is the tempo of the song.
  const targetSpeed = Math.max(...speeds) || 1
  const speed = round(clamp(targetSpeed - SLOWER, { min: MIN_SPEED, max: 1 }), 2)
  return { from, to, hand, speed, targetSpeed }
}

/** What to practice first, or undefined if no measure is hard. */
export function getPracticeStep(
  progress: SongProgress | undefined,
  song: Song,
  tracks: HandTracks,
): PracticeStep | undefined {
  const passage = progress && getHardestPassage(progress, song)
  return passage && getStep(progress, passage, song, tracks)
}

export function isStepDone({ measures }: SongProgress, step: PracticeStep): boolean {
  const { hand } = step
  return getNumbers(step).every((number) =>
    hand === 'both'
      ? HANDS.every((hand) => !getHardStat(measures[number], hand))
      : !needsAlone(measures[number], hand),
  )
}

/** What to practice after a step: the same measures until they work, then others. */
export function getNextStep(
  progress: SongProgress,
  { from, to }: PracticeStep,
  song: Song,
  tracks: HandTracks,
): PracticeStep | undefined {
  return isStepDone(progress, { from, to, hand: 'both', speed: 1, targetSpeed: 1 })
    ? getPracticeStep(progress, song, tracks)
    : getStep(progress, { from, to }, song, tracks)
}

/** The part of the song to loop, in seconds. */
export function getStepRange({ from, to }: PracticeStep, song: Song) {
  const first = song.measures.find(({ number }) => number === from)
  const last = song.measures.find(({ number }) => number === to)
  return first && last && { start: first.time, end: last.time + last.duration }
}

export function getSongStatus({ measures }: SongProgress): SongStatus {
  const all = Object.values(measures)
  const hard = all.filter((measure) => HANDS.some((hand) => getHardStat(measure, hand))).length
  if (hard > 0) return { type: 'hard', measures: hard }
  const speeds = all.flatMap(({ together }) =>
    HANDS.flatMap((hand) => together?.[hand]?.speed ?? []),
  )
  return speeds.length > 0 ? { type: 'good', speed: Math.min(...speeds) } : { type: 'hands-alone' }
}

/** Started, but not everything works at the tempo of the song yet. */
export function isInProgress(progress: SongProgress): boolean {
  const status = getSongStatus(progress)
  return status.type !== 'good' || status.speed < 1
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isShare = (value: unknown): value is number =>
  typeof value === 'number' && value >= 0 && value <= 1

/** Returns null if anything is wrong, and undefined if there is nothing. */
function parseHands(value: unknown): Hands | undefined | null {
  if (value === undefined) return undefined
  if (!isRecord(value)) return null
  const hands: Hands = {}
  for (const hand of HANDS) {
    const stat = value[hand]
    if (stat === undefined) continue
    if (!isRecord(stat) || !isShare(stat.mistakes) || !isShare(stat.speed)) return null
    hands[hand] = { mistakes: stat.mistakes, speed: stat.speed }
  }
  return hands
}

/** Checks progress from a file. Returns undefined if anything about it is wrong. */
export function parseSongsProgress(value: unknown): SongsProgress | undefined {
  if (!isRecord(value)) return undefined
  const songs: [string, SongProgress][] = []
  for (const [id, song] of Object.entries(value)) {
    if (!isRecord(song) || !isRecord(song.measures)) return undefined
    const { lastPlayed } = song
    if (typeof lastPlayed !== 'number' || !(lastPlayed >= 0)) return undefined
    const measures: SongProgress['measures'] = {}
    for (const [number, measure] of Object.entries(song.measures)) {
      if (!/^\d+$/.test(number) || !isRecord(measure)) return undefined
      const together = parseHands(measure.together)
      const alone = parseHands(measure.alone)
      if (together === null || alone === null) return undefined
      measures[number] = { ...(together && { together }), ...(alone && { alone }) }
    }
    songs.push([id, { lastPlayed, measures }])
  }
  return Object.fromEntries(songs)
}

/** The song that was played last wins, but measures that only the other one knows are kept. */
export function mergeSongsProgress(own: SongsProgress, loaded: SongsProgress): SongsProgress {
  const merged = { ...own }
  for (const [id, other] of Object.entries(loaded)) {
    const before = own[id]
    if (!before) {
      merged[id] = other
      continue
    }
    const [older, newer] = other.lastPlayed > before.lastPlayed ? [before, other] : [other, before]
    merged[id] = {
      lastPlayed: newer.lastPlayed,
      measures: { ...older.measures, ...newer.measures },
    }
  }
  return merged
}
