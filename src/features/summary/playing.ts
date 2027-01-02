import type { Finger, FingerMap } from '@/features/fingering'
import type { Attempt } from '@/features/player'

type HandName = 'left' | 'right'

/** What stands out about the timing. All values are in milliseconds. */
export type RhythmFinding =
  /** The notes are irregularly early and late, by `ms` on average. */
  | { type: 'uneven'; ms: number }
  /** One hand plays before the other. */
  | { type: 'hands'; first: HandName; ms: number }
  /** One finger is early or late, compared with the others of the same hand. */
  | { type: 'finger'; hand: HandName; finger: Finger; direction: 'early' | 'late'; ms: number }
  /** Everything is early or late. This can also be the delay of the keyboard. */
  | { type: 'shift'; direction: 'early' | 'late'; ms: number }
  | { type: 'steady' }

/** A finger that is louder or softer than the others of the same hand. */
export type TouchFinding = {
  hand: HandName
  finger: Finger
  direction: 'louder' | 'softer'
  percent: number
}

type Sample = { hand: HandName; finger: Finger; value: number }

const HANDS = ['left', 'right'] as const
const MAX_RHYTHM_FINDINGS = 2
const MIN_NOTES = 16
const MIN_HAND_NOTES = 8
/** In the shortest exercises, most fingers play four times. */
const MIN_FINGER_NOTES = 4
/** How many standard errors a difference needs, so that it's hardly a coincidence. */
const MIN_CONFIDENCE = 3

/** Smaller differences are hard to hear. */
const MIN_TIME_DIFFERENCE = 30
const MIN_SHIFT = 60
const UNEVEN_DEVIATION = 45
const STEADY_DEVIATION = 20

const MIN_TOUCH_PERCENT = 15
/** The computer keyboard, the mouse and some MIDI keyboards only know one or a few velocities. */
const MIN_VELOCITY_LEVELS = 4

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/** How much higher the values of the first group are. Zero if it could be a coincidence. */
function getDifference(a: number[], b: number[]): number {
  const difference = mean(a) - mean(b)
  const getSquares = (values: number[]) => {
    const center = mean(values)
    return values.reduce((sum, value) => sum + (value - center) ** 2, 0)
  }
  const variance = (getSquares(a) + getSquares(b)) / (a.length + b.length - 2)
  const error = Math.sqrt(variance * (1 / a.length + 1 / b.length))
  return Math.abs(difference) >= MIN_CONFIDENCE * error ? difference : 0
}

const getHand = (samples: Sample[], hand: HandName) =>
  samples.filter((sample) => sample.hand === hand)
const getValues = (samples: Sample[]) => samples.map(({ value }) => value)

/** The finger that differs most from the others of the same hand. */
function getOddFinger(samples: Sample[]): { finger: Finger; difference: number } | undefined {
  let best: { finger: Finger; difference: number } | undefined
  for (const finger of new Set(samples.map((sample) => sample.finger))) {
    const own = getValues(samples.filter((sample) => sample.finger === finger))
    const others = getValues(samples.filter((sample) => sample.finger !== finger))
    if (own.length < MIN_FINGER_NOTES || others.length < MIN_FINGER_NOTES) continue
    const difference = getDifference(own, others)
    if (Math.abs(difference) > Math.abs(best?.difference ?? 0)) best = { finger, difference }
  }
  return best
}

export function getRhythm(attempt: Attempt, fingers: FingerMap): RhythmFinding[] {
  const samples: Sample[] = []
  for (const [note, { offset }] of attempt.hits) {
    const assignment = fingers.get(note)
    // After a wrong key, the right one is late for another reason.
    if (offset === undefined || !assignment || attempt.wrong.has(note)) continue
    samples.push({ hand: assignment.hand, finger: assignment.finger, value: offset })
  }
  if (samples.length < MIN_NOTES) return []

  const findings: RhythmFinding[] = []
  const hands = HANDS.map((hand) => getHand(samples, hand))

  const deviation = mean(
    hands.flatMap((hand) => {
      const values = getValues(hand)
      const center = median(values)
      return values.map((value) => Math.abs(value - center))
    }),
  )
  if (deviation >= UNEVEN_DEVIATION) {
    findings.push({ type: 'uneven', ms: Math.round(deviation) })
  }

  const [left, right] = hands.map(getValues)
  if (left.length >= MIN_HAND_NOTES && right.length >= MIN_HAND_NOTES) {
    const difference = getDifference(left, right)
    if (Math.abs(difference) >= MIN_TIME_DIFFERENCE) {
      const first = difference < 0 ? 'left' : 'right'
      findings.push({ type: 'hands', first, ms: Math.round(Math.abs(difference)) })
    }
  }

  const [oddFinger] = HANDS.flatMap((hand, i) => {
    const odd = getOddFinger(hands[i])
    return odd ? [{ hand, ...odd }] : []
  }).sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference))
  if (oddFinger && Math.abs(oddFinger.difference) >= MIN_TIME_DIFFERENCE) {
    const { hand, finger, difference } = oddFinger
    const direction = difference < 0 ? 'early' : 'late'
    findings.push({ type: 'finger', hand, finger, direction, ms: Math.round(Math.abs(difference)) })
  }

  if (findings.length === 0 && deviation <= STEADY_DEVIATION) {
    findings.push({ type: 'steady' })
  }

  const shift = median(getValues(samples))
  if (Math.abs(shift) >= MIN_SHIFT) {
    const direction = shift < 0 ? 'early' : 'late'
    findings.push({ type: 'shift', direction, ms: Math.round(Math.abs(shift)) })
  }
  return findings.slice(0, MAX_RHYTHM_FINDINGS)
}

/** At most one finger per hand. */
export function getTouch(attempt: Attempt, fingers: FingerMap): TouchFinding[] {
  const samples: Sample[] = []
  for (const [note, { velocity }] of attempt.hits) {
    const assignment = fingers.get(note)
    if (velocity === undefined || !assignment) continue
    samples.push({ hand: assignment.hand, finger: assignment.finger, value: velocity })
  }

  return HANDS.flatMap((hand) => {
    const notes = getHand(samples, hand)
    const values = getValues(notes)
    if (values.length < MIN_NOTES || new Set(values).size < MIN_VELOCITY_LEVELS) return []
    const odd = getOddFinger(notes)
    if (!odd) return []
    const others = getValues(notes.filter((note) => note.finger !== odd.finger))
    const percent = Math.round((100 * Math.abs(odd.difference)) / mean(others))
    if (percent < MIN_TOUCH_PERCENT) return []
    const direction = odd.difference < 0 ? 'softer' : 'louder'
    return [{ hand, finger: odd.finger, direction, percent }]
  })
}
