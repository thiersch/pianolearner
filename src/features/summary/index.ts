import { exercises, type Exercise } from '@/features/exercises'
import type { FingerMap, HandFinger } from '@/features/fingering'
import type { Attempt } from '@/features/player'
import { isBlack } from '@/features/theory'
import type { SongNote } from '@/types'
import { getRhythm, getTouch, type RhythmFinding, type TouchFinding } from './playing'

export type { RhythmFinding, TouchFinding } from './playing'

type HandName = 'left' | 'right'
type FingeredNote = { time: number; midiNote: number; finger: number }
/** What a finger has to do for a note: the move from the note before, or the chord. */
type Skill = { move?: string; finger: string }

export type PracticeSummary = {
  total: number
  correct: number
  missed: number
  wrongKeys: number
  /** The fingers with the most mistakes, worst first. */
  fingers: { key: HandFinger; mistakes: number }[]
  /** The measures with the most mistakes. */
  passage?: { from: number; to: number }
  /** The exercise that trains best what went wrong. */
  recommendation?: {
    exercise: Exercise
    /** Show it with formatFingerText. */
    reason: string
  }
  /** What stands out about the timing, most important first. */
  rhythm: RhythmFinding[]
  /** Fingers that are louder or softer than the others. */
  touch: TouchFinding[]
}

const MAX_FINGERS = 3
/** The same finger says little. It mostly decides if no exercise has the same move. */
const FINGER_WEIGHT = 0.05
/** Crossing fingers is the hardest move and occurs in few exercises. */
const CROSSING_WEIGHT = 3
/** Notes per second in one hand. Faster exercises are a bad choice for working on mistakes. */
const COMFORTABLE_SPEED = 2

function getSpeed({ left, right, bpm }: Exercise): number {
  const shortest = Math.min(...[...left, ...right].map((note) => note.beats))
  return bpm / 60 / shortest
}

/** In percent. Only 100 if nothing went wrong, so it's rounded down. */
export function getAccuracy({ correct, total }: PracticeSummary): number {
  return Math.floor((100 * correct) / total)
}

export function summarize(attempt: Attempt, fingers: FingerMap): PracticeSummary {
  const played = [...attempt.played]
  const mistakes = played.filter((note) => attempt.missed.has(note) || attempt.wrong.has(note))
  const summary = {
    total: played.length,
    correct: played.length - mistakes.length,
    missed: attempt.missed.size,
    wrongKeys: attempt.wrongKeys,
    rhythm: getRhythm(attempt, fingers),
    touch: getTouch(attempt, fingers),
  }
  if (mistakes.length === 0) {
    return { ...summary, fingers: [] }
  }

  const byFinger = count(
    mistakes.flatMap((note) => {
      const assignment = fingers.get(note)
      return assignment ? [`${assignment.hand}-${assignment.finger}`] : []
    }),
  )
  return {
    ...summary,
    fingers: [...byFinger]
      .map(([key, mistakes]) => ({ key: key as HandFinger, mistakes }))
      .sort((a, b) => b.mistakes - a.mistakes)
      .slice(0, MAX_FINGERS),
    passage: getWorstPassage(mistakes),
    recommendation: recommend(mistakes, fingers),
  }
}

function count(keys: string[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1)
  return counts
}

/** The two neighboring measures with the most mistakes, or one if the other has none. */
function getWorstPassage(mistakes: SongNote[]): { from: number; to: number } {
  const counts = new Map<number, number>()
  for (const { measure } of mistakes) counts.set(measure, (counts.get(measure) ?? 0) + 1)
  let best = { from: 0, to: 0, mistakes: 0 }
  for (const [from, own] of [...counts].sort(([a], [b]) => a - b)) {
    const next = counts.get(from + 1) ?? 0
    if (own + next > best.mistakes) {
      best = { from, to: next > 0 ? from + 1 : from, mistakes: own + next }
    }
  }
  return { from: best.from, to: best.to }
}

/** The skills for all notes of one hand. */
function getSkills<T extends FingeredNote>(hand: HandName, notes: T[]): Map<T, Skill> {
  const steps = new Map<number, T[]>()
  for (const note of notes) {
    const time = Math.round(note.time * 1000)
    steps.set(time, [...(steps.get(time) ?? []), note])
  }
  const skills = new Map<T, Skill>()
  let previous: T[] = []
  for (const [, step] of [...steps].sort(([a], [b]) => a - b)) {
    const move = getMove(hand, previous, step)
    for (const note of step) {
      skills.set(note, { move: move && `${hand}:${move}`, finger: `${hand}:${note.finger}` })
    }
    previous = step
  }
  return skills
}

/**
 * '1+3' = together, '1-3' = one after the other, '1x3' = crossing each other, '1-1' = repeated.
 * '1~3' = one after the other with a stretch, when there are more keys in between than fingers.
 * A '#' at the end means that there is a black key, which feels quite different.
 */
function getMove(hand: HandName, previous: FingeredNote[], step: FingeredNote[]) {
  const sort = (notes: FingeredNote[]) => notes.map((note) => note.finger).sort()
  if (step.length > 1) return sort(step).join('+')
  if (previous.length !== 1) return undefined
  const [a, b] = [previous[0], step[0]]
  const direction = (b.midiNote - a.midiNote) * (hand === 'right' ? 1 : -1)
  const isCrossing = direction * (b.finger - a.finger) < 0
  // One finger per white key is at most two semitones for each finger.
  const isStretched =
    Math.abs(direction) > 2 * Math.abs(b.finger - a.finger) && a.finger !== b.finger
  const hasBlackKey = isBlack(a.midiNote) || isBlack(b.midiNote)
  return sort([a, b]).join(isCrossing ? 'x' : isStretched ? '~' : '-') + (hasBlackKey ? '#' : '')
}

/** How often each skill occurs per note of an exercise. */
function getExerciseShares(exercise: Exercise): Map<string, number> {
  const skills = (['left', 'right'] as const).flatMap((hand) => {
    const notes = exercise[hand].map((note) => ({ ...note, time: note.beat }))
    return [...getSkills(hand, notes).values()]
  })
  const counts = count(skills.flatMap(({ move, finger }) => (move ? [move, finger] : [finger])))
  return new Map([...counts].map(([key, n]) => [key, n / skills.length]))
}

function recommend(mistakes: SongNote[], fingers: FingerMap): PracticeSummary['recommendation'] {
  const wrong = new Set(mistakes)
  const keys = (['left', 'right'] as const).flatMap((hand) => {
    const notes = [...fingers]
      .filter(([, assignment]) => assignment.hand === hand)
      .map(([note, { finger }]) => ({ note, finger, time: note.time, midiNote: note.midiNote }))
    return [...getSkills(hand, notes)].flatMap(([{ note }, { move, finger }]) =>
      wrong.has(note) ? (move ? [move, finger] : [finger]) : [],
    )
  })
  const needed = [...count(keys)].map(([key, n]) => ({
    key,
    weight: n * (key.includes('x') ? CROSSING_WEIGHT : isMove(key) ? 1 : FINGER_WEIGHT),
  }))

  // A crossing explains best why an exercise was chosen, even if other moves are more frequent.
  const getClarity = ({ key, gain }: { key: string; gain: number }) =>
    key.includes('x') ? 3 * gain : gain
  let best = { score: 0, exercise: exercises[0], key: '' }
  for (const exercise of exercises) {
    const shares = getExerciseShares(exercise)
    const gains = needed.map(({ key, weight }) => ({ key, gain: weight * (shares.get(key) ?? 0) }))
    const ease = Math.min(1, COMFORTABLE_SPEED / getSpeed(exercise))
    const score = ease * gains.reduce((sum, { gain }) => sum + gain, 0)
    if (score > best.score) {
      const main = gains.reduce((a, b) => (getClarity(b) > getClarity(a) ? b : a))
      best = { score, exercise, key: main.key }
    }
  }
  return best.score > 0 ? { exercise: best.exercise, reason: describeSkill(best.key) } : undefined
}

const isMove = (key: string) => /[-+x~]/.test(key.split(':')[1])

function describeSkill(key: string): string {
  const [hand, skill] = key.replace('#', '').split(':')
  const fingers = skill.split(/[-+x~]/)
  const numbers = fingers.map((finger) => `{${finger}}`)
  const list = `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`
  const place = `in your ${hand} hand`
  if (fingers.length === 1) return `finger ${numbers[0]} ${place}`
  if (skill.includes('+')) return `pressing fingers ${list} together ${place}`
  if (skill.includes('x')) {
    return fingers[0] === '1'
      ? `passing the thumb under finger ${numbers[1]} ${place}`
      : `crossing fingers ${list} ${place}`
  }
  if (skill.includes('~')) return `stretching between fingers ${list} ${place}`
  if (fingers[0] === fingers[1]) return `moving finger ${numbers[0]} to the next note ${place}`
  return `changing between fingers ${list} ${place}`
}
