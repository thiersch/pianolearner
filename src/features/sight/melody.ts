import type { ExerciseNote } from '@/features/exercises'
import { createRandom, pick, type Random } from '@/features/exercises/random'
import { CLEF_RANGE, READING_LEVELS, type ReadingNote } from '@/features/reading'
import { getNote, isBlack, type KEY_SIGNATURE } from '@/features/theory'
import type { Clef } from '@/types'

/** Titles and descriptions are in the texts of the interface. */
export type SightLevelId = 'right' | 'left' | 'positions' | 'range' | 'together' | 'keys'
type HandName = 'left' | 'right'
type Meter = 3 | 4
/** Without a finger: finding a good one is part of playing at sight. */
export type MelodyNote = Omit<ExerciseNote, 'finger'>
/** A note of a scale. The degree is counted from 0. */
type Pitch = { midi: number; degree: number }

export type SightLevel = {
  id: SightLevelId
  bpm: number
  meters: Meter[]
  keys: KEY_SIGNATURE[]
  /** The hands that play the first and the second half of the melody. */
  hands: [HandName, HandName]
  /** How many notes of the scale the hand needs: 5 without moving, 8 for an octave. */
  size: 5 | 8
  /** Only the position that starts with the keynote, near the middle of the piano. */
  isFixed: boolean
  /** The biggest step between two notes, counted in notes of the scale. */
  maxLeap: number
  rhythms: Record<Meter, number[][]>
  /** How many notes the left hand adds to each measure. */
  accompaniment: 0 | 1 | 2
}

export type Melody = {
  bpm: number
  beatsPerMeasure: Meter
  keySignature: KEY_SIGNATURE
  right: MelodyNote[]
  left: MelodyNote[]
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const TONICS: Partial<Record<KEY_SIGNATURE, number>> = { C: 0, D: 2, F: 5, G: 7, Bb: 10 }
const CLEFS: Record<HandName, Clef> = { right: 'treble', left: 'bass' }
const FIXED_START: Record<HandName, number> = { right: getNote('C4'), left: getNote('C3') }

const SIMPLE: Record<Meter, number[][]> = {
  4: [
    [1, 1, 1, 1],
    [1, 1, 2],
    [2, 1, 1],
    [2, 2],
  ],
  3: [
    [1, 1, 1],
    [2, 1],
  ],
}
const EIGHTHS: Record<Meter, number[][]> = {
  4: [...SIMPLE[4], [1, 1, 0.5, 0.5, 1], [0.5, 0.5, 1, 1, 1], [0.5, 0.5, 0.5, 0.5, 2]],
  3: [...SIMPLE[3], [1, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]],
}
const DOTTED: Record<Meter, number[][]> = {
  4: [...EIGHTHS[4], [1.5, 0.5, 1, 1], [1.5, 0.5, 2], [3, 1]],
  3: [...EIGHTHS[3], [1.5, 0.5, 1]],
}

export const SIGHT_LEVELS: SightLevel[] = [
  {
    id: 'right',
    bpm: 54,
    meters: [4],
    keys: ['C'],
    hands: ['right', 'right'],
    size: 5,
    isFixed: true,
    maxLeap: 2,
    rhythms: SIMPLE,
    accompaniment: 0,
  },
  {
    id: 'left',
    bpm: 54,
    meters: [4],
    keys: ['C'],
    hands: ['left', 'left'],
    size: 5,
    isFixed: true,
    maxLeap: 2,
    rhythms: SIMPLE,
    accompaniment: 0,
  },
  {
    id: 'positions',
    bpm: 58,
    meters: [4, 3],
    keys: ['C'],
    hands: ['right', 'left'],
    size: 5,
    isFixed: false,
    maxLeap: 2,
    rhythms: EIGHTHS,
    accompaniment: 0,
  },
  {
    id: 'range',
    bpm: 60,
    meters: [4, 3],
    keys: ['C'],
    hands: ['right', 'left'],
    size: 8,
    isFixed: false,
    maxLeap: 3,
    rhythms: DOTTED,
    accompaniment: 0,
  },
  {
    id: 'together',
    bpm: 50,
    meters: [4, 3],
    keys: ['C'],
    hands: ['right', 'right'],
    size: 5,
    isFixed: true,
    maxLeap: 2,
    rhythms: SIMPLE,
    accompaniment: 1,
  },
  {
    id: 'keys',
    bpm: 54,
    meters: [4, 3],
    keys: ['G', 'F', 'D', 'Bb'],
    hands: ['right', 'right'],
    size: 8,
    isFixed: false,
    maxLeap: 3,
    rhythms: DOTTED,
    accompaniment: 2,
  },
]

export const getSightLevel = (id: string | null | undefined): SightLevel | undefined =>
  SIGHT_LEVELS.find((level) => level.id === id)

const PHRASE_MEASURES = 4
/** By the degree of the root. The first phrase ends open, the second one at home. */
const FIRST_CHORDS = [
  [0, 3, 0, 4],
  [0, 5, 3, 4],
  [0, 4, 0, 4],
  [0, 0, 3, 4],
]
const SECOND_CHORDS = [
  [0, 3, 4, 0],
  [0, 5, 4, 0],
  [3, 0, 4, 0],
  [0, 1, 4, 0],
]
const OPEN_ENDS = [1, 4]
const HOME = [0]

const isInChord = ({ degree }: Pitch, root: number) =>
  [0, 2, 4].some((third) => (root + third) % 7 === degree)

/** All notes of a major scale on a staff, at most one ledger line away from it. */
function getScale(key: KEY_SIGNATURE, clef: Clef): Pitch[] {
  const { low, high } = CLEF_RANGE[clef]
  const tonic = TONICS[key]!
  const scale: Pitch[] = []
  for (let midi = low; midi <= high; midi++) {
    const degree = MAJOR.indexOf((midi - tonic + 12) % 12)
    if (degree !== -1) scale.push({ midi, degree })
  }
  return scale
}

/** The groups of neighboring notes that a melody of this level can consist of. */
function getWindows(level: SightLevel, key: KEY_SIGNATURE, hand: HandName): Pitch[][] {
  const scale = getScale(key, CLEFS[hand])
  return scale
    .map((_, i) => scale.slice(i, i + level.size))
    .filter(
      (window) =>
        window.length === level.size &&
        // Melodies end with the keynote.
        window.some(({ degree }) => degree === 0) &&
        (!level.isFixed || window[0].midi === FIXED_START[hand]),
    )
}

/** Five notes from the lowest keynote on the staff. */
function getAccompanimentWindow(key: KEY_SIGNATURE): Pitch[] {
  const scale = getScale(key, 'bass')
  const start = scale.findIndex(({ degree }) => degree === 0)
  return scale.slice(start, start + 5)
}

/** All notes that can occur in the melodies of a level, as they have to be read. */
export function getSightNotes(level: SightLevel): ReadingNote[] {
  const known = READING_LEVELS.flatMap(({ notes }) => notes)
  const result = new Map<string, ReadingNote>()
  for (const key of level.keys) {
    const accidental = key === 'F' || key === 'Bb' ? 'flat' : 'sharp'
    const add = (pitches: Pitch[], clef: Clef) => {
      for (const { midi } of pitches) {
        const note = known.find(
          (note) =>
            note.clef === clef &&
            note.midi === midi &&
            note.accidental === (isBlack(midi) ? accidental : undefined),
        )
        if (!note) throw new Error(`${midi} can't be learned in the ${clef} clef`)
        result.set(note.id, note)
      }
    }
    for (const hand of new Set(level.hands)) add(getWindows(level, key, hand).flat(), CLEFS[hand])
    if (level.accompaniment > 0) add(getAccompanimentWindow(key), 'bass')
  }
  return [...result.values()]
}

function pickWeighted<T>(items: T[], getWeight: (item: T) => number, random: Random): T {
  let rest = random() * items.reduce((sum, item) => sum + getWeight(item), 0)
  for (const item of items) {
    rest -= getWeight(item)
    if (rest < 0) return item
  }
  return items[items.length - 1]
}

/** Mostly steps, some leaps, and now and then the same note again. */
const MOVE_WEIGHTS = [0.6, 4, 2, 1]

type PhraseOptions = {
  window: Pitch[]
  /** The notes of each measure, in beats. */
  rhythm: number[][]
  chords: number[]
  /** The degrees on which it may end. */
  ends: number[]
  maxLeap: number
  /** The last note of the phrase before, if the same hand goes on. */
  previous?: Pitch
}

/** Notes of the chord on the strong beats, and a walk to the last note in between. */
function createPhrase(options: PhraseOptions, random: Random): MelodyNote[] {
  const { window, rhythm, chords, ends, maxLeap, previous } = options
  const middle = (window.length - 1) / 2
  const target = window
    .map((_, i) => i)
    .filter((i) => ends.includes(window[i].degree))
    .reduce((a, b) => (Math.abs(b - middle) < Math.abs(a - middle) ? b : a))
  const beatsPerMeasure = rhythm[0].reduce((a, b) => a + b)
  const slots = rhythm.flatMap((lengths, measure) => {
    let beat = 0
    return lengths.map((beats) => {
      const isStrong = beat === 0 || (beatsPerMeasure === 4 && beat === 2)
      const slot = {
        beat: measure * beatsPerMeasure + beat,
        beats,
        isStrong,
        root: chords[measure],
      }
      beat += beats
      return slot
    })
  })

  const path: number[] = previous ? [window.indexOf(previous)] : []
  return slots.map(({ beat, beats, isStrong, root }, i) => {
    const last = path.at(-1)
    const notesLeft = slots.length - 1 - i
    const reachable = window
      .map((_, index) => index)
      .filter(
        (index) =>
          (last === undefined || Math.abs(index - last) <= maxLeap) &&
          Math.abs(index - target) <= notesLeft * maxLeap,
      )
    const inChord = reachable.filter((index) => isInChord(window[index], root))
    const choices = isStrong && inChord.length > 0 ? inChord : reachable
    const isRepeated = last !== undefined && last === path.at(-2)
    const index = pickWeighted(
      choices,
      (index) => {
        if (last === undefined) return 1
        if (index === last && isRepeated) return 0.01
        return MOVE_WEIGHTS[Math.abs(index - last)]
      },
      random,
    )
    path.push(index)
    return { midiNote: window[index].midi, beat, beats }
  })
}

/** One or two notes of the chord per measure, close to each other. */
function createAccompaniment(
  window: Pitch[],
  chords: number[],
  beatsPerMeasure: Meter,
  maxNotes: 1 | 2,
  random: Random,
): MelodyNote[] {
  let last = 0
  return chords.flatMap((root, measure) => {
    const isLast = measure === chords.length - 1
    const isSplit = maxNotes === 2 && !isLast && random() < 0.5
    const lengths = !isSplit ? [beatsPerMeasure] : beatsPerMeasure === 4 ? [2, 2] : [2, 1]
    const inChord = window.map((_, i) => i).filter((i) => isInChord(window[i], root))
    return lengths.map((beats, i) => {
      const others = inChord.filter((index) => i === 0 || index !== last)
      last =
        measure === 0 && i === 0
          ? 0
          : isLast
            ? 0
            : pickWeighted(others, (index) => 1 / (1 + Math.abs(index - last)), random)
      const beat = measure * beatsPerMeasure + (i === 0 ? 0 : lengths[0])
      return { midiNote: window[last].midi, beat, beats }
    })
  })
}

/** Eight measures. The same seed always gives the same melody. */
export function createMelody(level: SightLevel, seed: number): Melody {
  const random = createRandom(seed)
  const keySignature = pick(level.keys, random)
  const beatsPerMeasure = pick(level.meters, random)
  const { hands, maxLeap } = level

  const pickRhythm = () => pick(level.rhythms[beatsPerMeasure], random)
  const long = [beatsPerMeasure]
  const opening = [pickRhythm(), pickRhythm()]
  // Both phrases begin with the same rhythm, which makes them belong together.
  const rhythms = [
    [...opening, pickRhythm(), long],
    [...opening, pickRhythm(), long],
  ]
  const chords = [pick(FIRST_CHORDS, random), pick(SECOND_CHORDS, random)]
  const firstWindow = pick(getWindows(level, keySignature, hands[0]), random)
  const first = createPhrase(
    { window: firstWindow, rhythm: rhythms[0], chords: chords[0], ends: OPEN_ENDS, maxLeap },
    random,
  )
  const isSameHand = hands[0] === hands[1]
  const second = createPhrase(
    {
      window: isSameHand ? firstWindow : pick(getWindows(level, keySignature, hands[1]), random),
      rhythm: rhythms[1],
      chords: chords[1],
      ends: HOME,
      maxLeap,
      previous: isSameHand
        ? firstWindow.find(({ midi }) => midi === first[first.length - 1].midiNote)
        : undefined,
    },
    random,
  )

  const notes: Record<HandName, MelodyNote[]> = { right: [], left: [] }
  notes[hands[0]].push(...first)
  const start = PHRASE_MEASURES * beatsPerMeasure
  notes[hands[1]].push(...second.map((note) => ({ ...note, beat: note.beat + start })))
  if (level.accompaniment > 0) {
    notes.left.push(
      ...createAccompaniment(
        getAccompanimentWindow(keySignature),
        chords.flat(),
        beatsPerMeasure,
        level.accompaniment as 1 | 2,
        random,
      ),
    )
  }
  return { bpm: level.bpm, beatsPerMeasure, keySignature, ...notes }
}
