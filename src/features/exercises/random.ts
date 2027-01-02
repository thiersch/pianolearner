import { isBlack } from '@/features/theory'
import type { Exercise, ExerciseNote } from './exercises'

type Hand = 'left' | 'right'
type Hands = Record<Hand, ExerciseNote[]>
export type Random = () => number
/** What is pressed at the same time by one hand, or by both if they move together. */
type Moment = { beat: number; notes: Partial<Hands> }

const HANDS: Hand[] = ['right', 'left']
const MIN_RANDOM_BEATS = 16
const SHUFFLED_MEASURES = 8

/**
 * Appends a random part that uses the same keys and fingers as the exercise, and ends like it.
 * The same seed always gives the same part.
 */
export function withRandomPart(exercise: Exercise, seed: number): Exercise {
  const random = createRandom(seed)
  const part = exercise.shuffleMeasures
    ? shuffleMeasures(exercise, random)
    : randomizeNotes(exercise, random)
  const start = getMeasureCount(exercise) * exercise.beatsPerMeasure
  return {
    ...exercise,
    right: [...exercise.right, ...shift(part.right, start)],
    left: [...exercise.left, ...shift(part.left, start)],
  }
}

/** Mulberry32 */
export function createRandom(seed: number): Random {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export const pick = <T>(items: T[], random: Random): T => items[Math.floor(random() * items.length)]
const shift = (notes: ExerciseNote[], beats: number) =>
  notes.map((note) => ({ ...note, beat: note.beat + beats }))

const getEnd = (notes: ExerciseNote[]) => Math.max(0, ...notes.map((n) => n.beat + n.beats))
const getMeasureCount = ({ left, right, beatsPerMeasure }: Exercise) =>
  Math.ceil(getEnd([...left, ...right]) / beatsPerMeasure)

/** Some measures of the exercise, starting at beat 0. */
function getMeasures(exercise: Exercise, from: number, to: number): Hands {
  const { beatsPerMeasure } = exercise
  const cut = (notes: ExerciseNote[]) =>
    shift(
      notes.filter((n) => n.beat >= from * beatsPerMeasure && n.beat < to * beatsPerMeasure),
      -from * beatsPerMeasure,
    )
  return { right: cut(exercise.right), left: cut(exercise.left) }
}

/** The first of the measures at the end in which all hands of the exercise play. */
function getLastPartStart(exercise: Exercise): number {
  const hands = HANDS.filter((hand) => exercise[hand].length > 0)
  let start = getMeasureCount(exercise) - 1
  while (start > 0) {
    const measure = getMeasures(exercise, start - 1, start)
    if (hands.some((hand) => measure[hand].length === 0)) break
    start--
  }
  return start
}

/** For exercises where the measure matters, such as rhythms and accompaniments. */
function shuffleMeasures(exercise: Exercise, random: Random): Hands {
  const last = getMeasureCount(exercise) - 1
  const first = getLastPartStart(exercise)
  const measures = Array.from({ length: last - first }, (_, i) =>
    getMeasures(exercise, first + i, first + i + 1),
  )
  const chosen: Hands[] = []
  while (chosen.length < SHUFFLED_MEASURES) {
    // The same measure twice in a row is a nice surprise, three times is boring.
    const [a, b] = chosen.slice(-2).map((measure) => JSON.stringify(measure))
    const others = measures.filter((measure) => JSON.stringify(measure) !== b)
    chosen.push(pick(a === b && others.length > 0 ? others : measures, random))
  }
  chosen.push(getMeasures(exercise, last, last + 1))
  const join = (hand: Hand) =>
    chosen.flatMap((measure, i) => shift(measure[hand], i * exercise.beatsPerMeasure))
  return { right: join('right'), left: join('left') }
}

/** Keeps the rhythm of the last measures, but replaces the notes. */
function randomizeNotes(exercise: Exercise, random: Random): Hands {
  const { beatsPerMeasure } = exercise
  const end = getMeasureCount(exercise)
  const wanted = Math.ceil(MIN_RANDOM_BEATS / beatsPerMeasure)
  // One more measure for the long note at the end
  const start = Math.max(getLastPartStart(exercise), end - wanted - 1)
  const template = getMeasures(exercise, start, end)
  const rounds = Math.ceil(wanted / (end - start))
  const repeat = (notes: ExerciseNote[]) =>
    Array.from({ length: rounds }, (_, i) =>
      shift(notes, i * (end - start) * beatsPerMeasure),
    ).flat()
  const rhythm: Hands = { right: repeat(template.right), left: repeat(template.left) }

  const hands = HANDS.filter((hand) => rhythm[hand].length > 0)
  const beats = hands.map((hand) => getMoments(rhythm, [hand]).map((moment) => moment.beat))
  // Hands that move together stay together, e.g. mirrored.
  const areTogether = beats.every((b) => b.join() === beats[0].join())
  const groups = areTogether ? [hands] : hands.map((hand) => [hand])

  const result: Hands = {
    right: rhythm.right.filter((note) => isHeld(note, rhythm.right)),
    left: rhythm.left.filter((note) => isHeld(note, rhythm.left)),
  }
  for (const group of groups) {
    for (const { notes } of walk(exercise, rhythm, group, random)) {
      for (const hand of group) result[hand].push(...notes[hand]!)
    }
  }
  const sort = (notes: ExerciseNote[]) => notes.sort((a, b) => a.beat - b.beat)
  return { right: sort(result.right), left: sort(result.left) }
}

/** Whether the hand plays other notes before it releases this one. */
const isHeld = (note: ExerciseNote, notes: ExerciseNote[]) =>
  notes.some((n) => n.beat > note.beat && n.beat < note.beat + note.beats)

/** All times at which the hands press keys together. Held notes don't count. */
function getMoments(exercise: Hands, hands: Hand[]): Moment[] {
  const moving = hands.map((hand) => {
    const byBeat = new Map<number, ExerciseNote[]>()
    for (const note of exercise[hand]) {
      if (isHeld(note, exercise[hand])) continue
      byBeat.set(note.beat, [...(byBeat.get(note.beat) ?? []), note])
    }
    return byBeat
  })
  return [...moving[0].keys()]
    .filter((beat) => moving.every((byBeat) => byBeat.has(beat)))
    .sort((a, b) => a - b)
    .map((beat) => ({
      beat,
      notes: Object.fromEntries(hands.map((hand, i) => [hand, moving[i].get(beat)!])),
    }))
}

/** Identifies the keys and fingers, no matter when and how long they are played. */
const getKey = (moment: Moment) =>
  HANDS.map((hand) => moment.notes[hand]?.map((n) => `${n.midiNote}:${n.finger}`).join()).join('|')

function walk(exercise: Exercise, rhythm: Hands, hands: Hand[], random: Random): Moment[] {
  const moments = getMoments(exercise, hands)
  const choices = [...new Map(moments.map((moment) => [getKey(moment), moment])).values()]
  const transitions = new Set(
    moments.slice(1).map((moment, i) => `${getKey(moments[i])}>${getKey(moment)}`),
  )
  const canFollow = (a: Moment, b: Moment) =>
    getKey(a) !== getKey(b) &&
    (transitions.has(`${getKey(a)}>${getKey(b)}`) ||
      hands.every((hand) => isWithinReach(hand, a.notes[hand]!, b.notes[hand]!)))

  // From the end to the start, so that the part leads to the last note of the exercise.
  const slots = getMoments(rhythm, hands)
  const held = hands.map((hand) => rhythm[hand].filter((note) => isHeld(note, rhythm[hand])))
  const result = [slots[slots.length - 1]]
  for (const slot of slots.slice(0, -1).reverse()) {
    const next = result[0]
    const possible = choices
      .map((choice) => moveTo(choice, slot))
      .filter((choice) => hands.every((hand, i) => fits(choice.notes[hand]!, held[i])))
    const following = possible.filter((choice) => canFollow(choice, next))
    // Going back once is fine, but not back and forth between the same two.
    const isTrill = result.length > 2 && getKey(next) === getKey(result[2])
    const varied = following.filter((c) => !isTrill || getKey(c) !== getKey(result[1]))
    const different = possible.filter((choice) => getKey(choice) !== getKey(next))
    const candidates = [varied, following, different, possible, [slot]].find(
      (list) => list.length > 0,
    )!
    result.unshift(pick(candidates, random))
  }
  return result
}

/** The notes of a moment in the rhythm of another one. */
function moveTo({ notes }: Moment, { beat, notes: slot }: Moment): Moment {
  const move = (hand: Hand) =>
    notes[hand]?.map((n) => ({ ...n, beat, beats: slot[hand]![0].beats }))
  return { beat, notes: { right: move('right'), left: move('left') } }
}

/** Whether neither the keys nor the fingers are needed for held notes. */
const fits = (notes: ExerciseNote[], held: ExerciseNote[]) =>
  !held.some((h) =>
    notes.some(
      (note) =>
        h.beat < note.beat + note.beats &&
        note.beat < h.beat + h.beats &&
        (h.finger === note.finger || h.midiNote === note.midiNote),
    ),
  )

/**
 * Whether the hand can play both notes without moving, one white key per finger. A black key may be
 * on either side of it. Chords can follow each other in any order, because they leave enough time to
 * move.
 */
function isWithinReach(hand: Hand, a: ExerciseNote[], b: ExerciseNote[]): boolean {
  if (a.length > 1 || b.length > 1) return true
  const fingers = (b[0].finger - a[0].finger) * (hand === 'right' ? 1 : -1)
  const keys = getKeyPosition(b[0].midiNote) - getKeyPosition(a[0].midiNote)
  return fingers !== 0 && Math.abs(keys - fingers) < 1
}

/** Counts white keys. Black keys are halfway in between. */
function getKeyPosition(midiNote: number): number {
  const white = isBlack(midiNote) ? midiNote - 1 : midiNote
  const position = 7 * Math.floor(white / 12) + [0, 2, 4, 5, 7, 9, 11].indexOf(white % 12)
  return isBlack(midiNote) ? position + 0.5 : position
}
