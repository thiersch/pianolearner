import type { Song } from '@/types'
import { clamp, round } from '@/utils'
import {
  HANDS,
  isHard,
  MIN_SPEED,
  SLOWER,
  type HandTracks,
  type MeasureProgress,
  type PracticeStep,
  type SongProgress,
  type Stat,
} from './song-progress'

/**
 * Leads through a new song: each section with the right hand, the left hand and both, then joined
 * with the section before, and finally the whole song.
 *
 * Nothing about it is saved. Each kind of step has a higher tempo than the one before, so the
 * progress of the measures is enough to tell what is done.
 */
export type LessonStep = PracticeStep & {
  lesson: {
    kind: 'section' | 'join' | 'song'
    /** Starting with 1. */
    number: number
    total: number
  }
}

const MEASURES_PER_SECTION = 4

/** Starts at the first tempo and is done without many mistakes at the second one. */
/** The whole song is not looped, so it has to start faster than it went before. */
const SONG_FASTER = 0.1
const TEMPOS = {
  alone: { start: 0.7, goal: 0.8 },
  section: { start: 0.6, goal: 0.8 },
  join: { start: 0.8, goal: 0.9 },
  song: { start: 0.9, goal: 1 },
}

type Section = { from: number; to: number }
type Plan = Section & Pick<PracticeStep, 'hand'> & { kind: LessonStep['lesson']['kind'] }
/** Which hands play in a measure, by its number. */
type Measures = Map<number, Set<'left' | 'right'>>

function getMeasures(song: Song, tracks: HandTracks): Measures {
  const measures: Measures = new Map()
  for (const { track, measure } of song.notes) {
    const hand = HANDS.find((hand) => tracks[hand] === track)
    if (hand) measures.set(measure, (measures.get(measure) ?? new Set()).add(hand))
  }
  return measures
}

/** Sections of about the same length, without empty measures at the start and the end. */
function getSections(song: Song, measures: Measures): Section[] {
  const numbers = song.measures.map(({ number }) => number)
  const first = numbers.findIndex((number) => measures.has(number))
  if (first < 0) return []
  const played = numbers.slice(first, numbers.findLastIndex((number) => measures.has(number)) + 1)
  const count = Math.max(1, Math.round(played.length / MEASURES_PER_SECTION))
  const getStart = (i: number) => Math.floor((i * played.length) / count)
  return Array.from({ length: count }, (_, i) => ({
    from: played[getStart(i)],
    to: played[getStart(i + 1) - 1],
  }))
}

const isIn = (number: number, { from, to }: Section) => number >= from && number <= to

function getPlans(song: Song, measures: Measures): Plan[] {
  const sections = getSections(song, measures)
  if (sections.length === 0) return []
  const plans = sections.flatMap((section, i): Plan[] => {
    const hands = new Set(
      [...measures].flatMap(([number, hands]) => (isIn(number, section) ? [...hands] : [])),
    )
    if (hands.size === 0) return []
    const own: Plan[] = [{ ...section, hand: 'both', kind: 'section' }]
    if (hands.size === 2) {
      own.unshift(
        { ...section, hand: 'right', kind: 'section' },
        { ...section, hand: 'left', kind: 'section' },
      )
    }
    if (i > 0) own.push({ from: sections[i - 1].from, to: section.to, hand: 'both', kind: 'join' })
    return own
  })
  return [
    ...plans,
    { from: sections[0].from, to: sections[sections.length - 1].to, hand: 'both', kind: 'song' },
  ]
}

const getTempo = ({ kind, hand }: Plan) => TEMPOS[hand === 'both' ? kind : 'alone']

const isGood = (stat: Stat | undefined, goal: number) =>
  !!stat && !isHard(stat) && stat.speed >= goal

/** What works with both hands works with one, too. */
function getStat(
  measure: MeasureProgress | undefined,
  hand: 'left' | 'right',
  { hand: planned }: Plan,
): Stat | undefined {
  const together = measure?.together?.[hand]
  if (planned === 'both') return together
  const alone = measure?.alone?.[hand]
  return together && !isHard(together) && together.speed >= (alone?.speed ?? 0) ? together : alone
}

/** How well the measures of a step work, for each hand that plays in them. */
function getStats(progress: SongProgress | undefined, measures: Measures, plan: Plan) {
  return [...measures].flatMap(([number, hands]) =>
    isIn(number, plan)
      ? [...hands]
          .filter((hand) => plan.hand === 'both' || plan.hand === hand)
          .map((hand) => getStat(progress?.measures[number], hand, plan))
      : [],
  )
}

const isDone = (progress: SongProgress | undefined, measures: Measures, plan: Plan) =>
  getStats(progress, measures, plan).every((stat) => isGood(stat, getTempo(plan).goal))

/** The next step, or undefined if the whole song works at its tempo. */
export function getLessonStep(
  progress: SongProgress | undefined,
  song: Song,
  tracks: HandTracks,
): LessonStep | undefined {
  const measures = getMeasures(song, tracks)
  const plans = getPlans(song, measures)
  const index = plans.findIndex((plan) => !isDone(progress, measures, plan))
  const plan = plans[index]
  if (!plan) return undefined
  const { from, to, hand, kind } = plan
  const { start, goal } = getTempo(plan)
  const stats = getStats(progress, measures, plan)
  const hardSpeeds = stats.flatMap((stat) => (stat && isHard(stat) ? stat.speed : []))
  // Mistakes are only forgotten at the tempo where they happened.
  const targetSpeed = Math.max(goal, ...hardSpeeds)
  const reached = Math.min(...stats.map((stat) => stat?.speed ?? 0))
  const speed =
    hardSpeeds.length > 0
      ? clamp(Math.min(...hardSpeeds) - SLOWER, { min: MIN_SPEED, max: goal })
      : // Goes on where it stopped the last time
        clamp(reached + (kind === 'song' ? SONG_FASTER : 0), { min: start, max: goal })
  return {
    from,
    to,
    hand,
    speed: round(speed, 2),
    targetSpeed,
    lesson: { kind, number: index + 1, total: plans.length },
  }
}

export function isLessonStepDone(
  progress: SongProgress | undefined,
  { from, to, hand, lesson }: LessonStep,
  song: Song,
  tracks: HandTracks,
): boolean {
  return isDone(progress, getMeasures(song, tracks), { from, to, hand, kind: lesson.kind })
}

export const isLessonStep = (step: PracticeStep | undefined): step is LessonStep =>
  !!step && 'lesson' in step
