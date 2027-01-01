import type { Finger } from '@/features/fingering/types'
import type { KEY_SIGNATURE } from '@/features/theory'

export type ExerciseNote = { midiNote: number; finger: Finger; beat: number; beats: number }
export type Exercise = {
  id: string
  title: string
  description: string
  group: ExerciseGroup
  bpm: number
  beatsPerMeasure: number
  keySignature?: KEY_SIGNATURE
  /** The random part puts whole measures in a new order instead of single notes. */
  shuffleMeasures: boolean
  left: ExerciseNote[]
  right: ExerciseNote[]
}

export const EXERCISE_GROUPS = [
  'First steps',
  'Two hands together',
  'Finger strength',
  'Scales',
  'Chords and arpeggios',
  'Hand independence',
  'Rhythms for two hands',
  'Left-hand patterns',
] as const
export type ExerciseGroup = (typeof EXERCISE_GROUPS)[number]

/** Videos that explain the idea behind the exercises of a group. */
export const GROUP_VIDEOS: Partial<Record<ExerciseGroup, string>> = {
  'Two hands together': 'https://www.youtube.com/watch?v=OL6WjT2eges',
  'Rhythms for two hands': 'https://www.youtube.com/watch?v=G78DQpEDDWE',
  'Left-hand patterns': 'https://www.youtube.com/watch?v=_58gux2JRrM',
}

type Line = ExerciseNote[]
type Step = number | number[]
type Beats = number | number[]

const C3 = 48
const C4 = 60
const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11]

/** Notes or chords one after the other. Fingers are written as digits, e.g. '123' or '135 125'. */
function line(steps: Step[], fingers: string, beats: Beats): Line {
  const hasChords = steps.some((step) => Array.isArray(step))
  const fingerings = hasChords ? fingers.split(' ') : [...fingers]
  if (fingerings.length !== steps.length) {
    throw new Error(`${steps.length} steps, but fingers for ${fingerings.length}: ${fingers}`)
  }
  let beat = 0
  return steps.flatMap((step, i) => {
    const length = Array.isArray(beats) ? beats[i] : beats
    const notes = [step].flat().map((midiNote, j) => ({
      midiNote,
      finger: Number(fingerings[i][j]) as Finger,
      beat,
      beats: length,
    }))
    beat += length
    return notes
  })
}

const shift = (notes: Line, beats: number): Line =>
  notes.map((note) => ({ ...note, beat: note.beat + beats }))
const getEnd = (notes: Line) => Math.max(0, ...notes.map((note) => note.beat + note.beats))

/** Appends lines. */
function join(...lines: Line[]): Line {
  return lines.reduce((all, next) => [...all, ...shift(next, getEnd(all))], [])
}

/** First the right hand, then the left hand, then both. */
function inTurn(right: Line, left: Line): { right: Line; left: Line } {
  const length = Math.max(getEnd(right), getEnd(left))
  return {
    right: [...right, ...shift(right, 2 * length)],
    left: [...shift(left, length), ...shift(left, 2 * length)],
  }
}

/** The note of a scale, counted from 0. Works for any number of octaves and for negative steps. */
function degree(root: number, step: number, scale = MAJOR): number {
  const octave = Math.floor(step / scale.length)
  return root + 12 * octave + scale[step - octave * scale.length]
}

/**
 * Notes in a five-finger position on the white keys, by finger. The lowest key is C, moved by
 * `start` keys. The left hand can play them mirrored.
 */
function fiveFingers(hand: 'left' | 'right', fingers: string, beats: Beats, start = 0): Line {
  const notes = [...fingers].map((finger) =>
    hand === 'right'
      ? degree(C4, start + Number(finger) - 1)
      : degree(C3, start + 5 - Number(finger)),
  )
  return line(notes, fingers, beats)
}

/** Both hands use the same fingers at the same time and move in opposite directions. */
function mirrored(fingers: string, beats: Beats) {
  return { right: fiveFingers('right', fingers, beats), left: fiveFingers('left', fingers, beats) }
}

const reverse = (text: string) => [...text].reverse().join('')
/** Swaps the fingers of the right and the left hand for parallel motion. */
const swapHands = (fingers: string) => fingers.replace(/\d/g, (finger) => String(6 - +finger))

const FIVE_NOTES = '12345432' + '13243542' + '1'
const FIVE_NOTES_BEATS = [...Array(16).fill(1), 4]

/** Up and down a scale in eighth notes. The fingers are given for the way up. */
function scale(root: number, fingers: string, steps = MAJOR): Line {
  const top = fingers.length - 1
  const up = Array.from(fingers, (_, i) => degree(root, i, steps))
  const length = 2 * top * 0.5
  const last = Math.ceil((length + 0.5) / 4) * 4 - length
  return line([...up, ...up.slice(0, -1).reverse()], fingers + reverse(fingers).slice(1), [
    ...Array(2 * top).fill(0.5),
    last,
  ])
}

type ScaleOptions = {
  name: string
  id: string
  root: number
  right?: string
  minor?: boolean
  keySignature: KEY_SIGNATURE
  hint: string
}
function scaleExercise({ name, id, root, minor, keySignature, hint, ...fingers }: ScaleOptions) {
  const steps = minor ? HARMONIC_MINOR : MAJOR
  const right = fingers.right ?? '12312345'
  return {
    id: `scale-${id}`,
    title: `${name} scale`,
    description: `One octave: right hand, left hand, then both. ${hint}`,
    group: 'Scales' as const,
    bpm: 60,
    keySignature,
    ...inTurn(scale(root + 12, right, steps), scale(root, '54321321', steps)),
  }
}

/** Keeps one finger down while the others play. */
function heldFingers(hand: 'left' | 'right'): Line {
  return join(
    ...[1, 2, 3, 4, 5].map((held) => {
      const others = '12345'.replace(String(held), '')
      return [...fiveFingers(hand, String(held), 4), ...fiveFingers(hand, others, 1)] satisfies Line
    }),
  )
}

/** The well-known pattern of Hanon's first exercise, over two octaves. */
function hanon(root: number, up: string, down: string): Line {
  const pattern = [0, 2, 3, 4, 5, 4, 3, 2]
  const ascending = Array.from({ length: 14 }, (_, start) =>
    line(
      pattern.map((step) => degree(root, start + step)),
      up,
      0.25,
    ),
  )
  const descending = Array.from({ length: 14 }, (_, i) =>
    line(
      pattern.map((step) => degree(root, 18 - i - step)),
      down,
      0.25,
    ),
  )
  return join(...ascending, ...descending, line([root], up[0], 2))
}

function pairExercise(fingerPairs: string[]) {
  const sequence = fingerPairs.map((pair) => pair.repeat(8)).join('') + '1'
  return mirrored(sequence, [...Array(fingerPairs.length * 16).fill(0.5), 4])
}

function chromatic(root: number, fingers: string): Line {
  const up = Array.from(fingers, (_, i) => root + i)
  return line([...up, ...up.slice(0, -1).reverse()], fingers + reverse(fingers).slice(1), [
    ...Array(24).fill(0.5),
    4,
  ])
}

const CHORD_ROOTS = [0, 5, 7, 0] // C F G C

const THIRDS = '13 24 35 24 13 35 24 13'
const thirds = (hand: 'left' | 'right') => {
  const chords = THIRDS.split(' ').map((fingers) =>
    fiveFingers(hand, fingers, 1).map((note) => note.midiNote),
  )
  return line(chords, THIRDS, 1)
}

const inversions = (root: number) => [
  [root, root + 4, root + 7],
  [root + 4, root + 7, root + 12],
  [root + 7, root + 12, root + 16],
  [root + 12, root + 16, root + 19],
]
const INVERSION_ORDER = [0, 1, 2, 3, 2, 1, 0]
const inversionLine = (root: number, fingers: string[]) =>
  line(
    INVERSION_ORDER.map((i) => inversions(root)[i]),
    INVERSION_ORDER.map((i) => fingers[i]).join(' '),
    [2, 2, 2, 2, 2, 2, 4],
  )

const ON_A = -2
/** Both hands on A, in the same rhythm or with one hand faster. */
function handsOnA(right: string, left: string, perBeat = { right: 1, left: 1 }) {
  const play = (hand: 'left' | 'right', fingers: string) =>
    join(
      fiveFingers(hand, fingers.repeat(2 * perBeat[hand]), 1 / perBeat[hand], ON_A),
      fiveFingers(hand, fingers[0], 4, ON_A),
    )
  return { right: play('right', right), left: play('left', left) }
}
const UP_AND_DOWN = '12345432'

/** Holds one finger of each hand while the others move, mirrored. */
function heldOnA(held: string, others: string) {
  const play = (hand: 'left' | 'right') => [
    ...fiveFingers(hand, held.repeat(5), 4, ON_A),
    ...fiveFingers(hand, others.repeat(2), 1, ON_A),
  ]
  return { right: play('right'), left: play('left') }
}

const EVERY_BEAT = [1, 2, 3, 4]
/** All ways to play on beat 1 and some, but not all, of the other beats. */
const RHYTHMS = [[1], [1, 3], [1, 2, 3], [1, 2], [1, 4], [1, 2, 4], [1, 3, 4]]

/** One measure for each list of beats, then a long note. */
function rhythm(measures: number[][], play: (measure: number, beats: number) => Line): Line {
  return [
    ...measures.flatMap((measure, i) =>
      measure.flatMap((beat) => shift(play(i, 1), 4 * i + beat - 1)),
    ),
    ...shift(play(measures.length, 4), 4 * measures.length),
  ]
}
const rightFifth = (_: number, beats: number) => line([[C4, C4 + 7]], '15', beats)
const leftThumb = (_: number, beats: number) => line([C3], '1', beats)
/** The left hand changes its note with every measure: C, A, F, G. */
const leftChanging = (measure: number, beats: number) =>
  fiveFingers('left', '1354'[measure % 4], beats, -4)

const repeat = <T>(count: number, ...items: T[]): T[] => Array(count).fill(items).flat()

function rhythmExercise(beats: number[], index: number): ExerciseDefinition {
  const names = beats.join(', ').replace(/, (\d)$/, ' and $1')
  return {
    id: `rhythm-${index + 1}`,
    title: `Rhythm ${index + 1}: on ${names}`,
    description: `One hand plays every beat, the other only on ${names}. Then they swap. Count aloud.`,
    group: 'Rhythms for two hands',
    bpm: 60,
    right: rhythm([...repeat(4, beats), ...repeat(4, EVERY_BEAT)], rightFifth),
    left: rhythm([...repeat(4, EVERY_BEAT), ...repeat(4, beats)], leftThumb),
  }
}

type LeftPattern = (root: number) => Line
/** Steps are counted on the white keys, so that the same pattern fits every chord. */
const leftPattern =
  (steps: Step[], fingers: string): LeftPattern =>
  (root) =>
    line(
      steps.map((step) =>
        Array.isArray(step) ? step.map((s) => degree(C3, root + s)) : degree(C3, root + step),
      ),
      fingers,
      0.5,
    )
const WAVE = leftPattern([0, 2, 4, 2, 0, 2, 4, 2], '53135313')
const WIDE = leftPattern([0, 4, 7, 4, 9, 4, 7, 4], '52121212')
const DRIVING = leftPattern([[0, 7], 4, [0, 7], 4, [0, 7], 4, [0, 7], 4], '51 2 51 2 51 2 51 2')

const SONG_ROOTS = [0, -3, -2, -4] // C G Am F
/** The chords C, G, Am and F once for each pattern. The right hand joins in later. */
function leftPatternExercise(patterns: LeftPattern[], rightFrom: number) {
  const chords = line(
    [
      [72, 76, 79],
      [71, 74, 79],
      [72, 76, 81],
      [72, 77, 81],
    ],
    '135 125 125 135',
    4,
  )
  const rounds = patterns.length - rightFrom
  return {
    left: join(...patterns.flatMap((pattern) => SONG_ROOTS.map(pattern)), line([C3], '5', 4)),
    right: shift(join(...repeat(rounds, chords), line([[72, 76, 79]], '135', 4)), rightFrom * 16),
  }
}

type OptionalField = 'beatsPerMeasure' | 'shuffleMeasures' | 'left' | 'right'
type ExerciseDefinition = Omit<Exercise, OptionalField> & Partial<Pick<Exercise, OptionalField>>

const SHUFFLED_GROUPS: ExerciseGroup[] = ['Rhythms for two hands', 'Left-hand patterns']

const definitions: ExerciseDefinition[] = [
  {
    id: 'five-fingers-right',
    title: 'Five fingers, right hand',
    description: 'One finger per key from C to G. Keep the hand still.',
    group: 'First steps',
    bpm: 60,
    right: fiveFingers('right', FIVE_NOTES, FIVE_NOTES_BEATS),
  },
  {
    id: 'five-fingers-left',
    title: 'Five fingers, left hand',
    description: 'The same notes with the left hand, which starts with the little finger.',
    group: 'First steps',
    bpm: 60,
    left: fiveFingers('left', swapHands(FIVE_NOTES), FIVE_NOTES_BEATS),
  },
  {
    id: 'five-fingers-mirrored',
    title: 'Both hands mirrored',
    description:
      'Both hands use the same finger at the same time. The easiest way to play together.',
    group: 'First steps',
    bpm: 60,
    ...mirrored(FIVE_NOTES, FIVE_NOTES_BEATS),
  },
  {
    id: 'five-fingers-parallel',
    title: 'Both hands parallel',
    description: 'Both hands play the same notes, but with different fingers.',
    group: 'First steps',
    bpm: 60,
    right: fiveFingers('right', FIVE_NOTES, FIVE_NOTES_BEATS),
    left: fiveFingers('left', swapHands(FIVE_NOTES), FIVE_NOTES_BEATS),
  },
  {
    id: 'hands-held-thumbs',
    title: 'Thumbs stay down',
    description: 'Hold both thumbs. The other fingers move mirrored and rest on their keys.',
    group: 'Two hands together',
    bpm: 60,
    ...heldOnA('1', '23454323'),
  },
  {
    id: 'hands-held-pinkies',
    title: 'Little fingers stay down',
    description: 'Hold both little fingers while the other fingers move mirrored.',
    group: 'Two hands together',
    bpm: 60,
    ...heldOnA('5', '12343212'),
  },
  {
    id: 'hands-right-double',
    title: 'Right hand twice as fast',
    description: 'Two notes in the right hand for every note in the left.',
    group: 'Two hands together',
    bpm: 60,
    ...handsOnA(UP_AND_DOWN, swapHands(UP_AND_DOWN), { right: 2, left: 1 }),
  },
  {
    id: 'hands-left-double',
    title: 'Left hand twice as fast',
    description: 'Two notes in the left hand for every note in the right.',
    group: 'Two hands together',
    bpm: 60,
    ...handsOnA(UP_AND_DOWN, swapHands(UP_AND_DOWN), { right: 1, left: 2 }),
  },
  {
    id: 'hands-right-four',
    title: 'Right hand four times as fast',
    description: 'Four notes in the right hand for every note in the left. Start very slowly.',
    group: 'Two hands together',
    bpm: 45,
    ...handsOnA(UP_AND_DOWN, swapHands(UP_AND_DOWN), { right: 4, left: 1 }),
  },
  {
    id: 'hands-left-four',
    title: 'Left hand four times as fast',
    description: 'Four notes in the left hand for every note in the right. Start very slowly.',
    group: 'Two hands together',
    bpm: 45,
    ...handsOnA(UP_AND_DOWN, swapHands(UP_AND_DOWN), { right: 1, left: 4 }),
  },
  {
    id: 'hands-right-skips',
    title: 'Right hand skips, left hand steps',
    description: 'The right hand plays 1-3-5-3 while the left hand walks up and down.',
    group: 'Two hands together',
    bpm: 60,
    ...handsOnA('13531353', swapHands(UP_AND_DOWN)),
  },
  {
    id: 'hands-left-skips',
    title: 'Left hand skips, right hand steps',
    description: 'The left hand plays 5-3-1-3 while the right hand walks up and down.',
    group: 'Two hands together',
    bpm: 60,
    ...handsOnA(UP_AND_DOWN, '53135313'),
  },
  {
    id: 'finger-pairs',
    title: 'Neighboring fingers',
    description: '1-2, 2-3, 3-4 and 4-5 in turn. Make every note equally loud.',
    group: 'Finger strength',
    bpm: 60,
    ...pairExercise(['12', '23', '34', '45']),
  },
  {
    id: 'finger-pairs-wide',
    title: 'Fingers further apart',
    description: '1-3, 2-4, 3-5, 1-4, 2-5 and 1-5. Lift each finger cleanly.',
    group: 'Finger strength',
    bpm: 60,
    ...pairExercise(['13', '24', '35', '14', '25', '15']),
  },
  {
    id: 'weak-fingers',
    title: 'Fingers 3, 4 and 5',
    description: 'For the weaker side of the hand. Stop if it hurts.',
    group: 'Finger strength',
    bpm: 60,
    ...mirrored('34543545' + '43534543' + '34353454' + '54345435' + '3', [
      ...Array(32).fill(0.5),
      4,
    ]),
  },
  {
    id: 'held-finger',
    title: 'One finger stays down',
    description: 'Hold one key while the other fingers play. Right hand, left hand, then both.',
    group: 'Finger strength',
    bpm: 60,
    ...inTurn(heldFingers('right'), heldFingers('left')),
  },
  {
    id: 'repeated-notes',
    title: 'Changing fingers on one key',
    description: 'Play each key four times with 4-3-2-1. Right hand, left hand, then both.',
    group: 'Finger strength',
    bpm: 60,
    shuffleMeasures: true,
    ...inTurn(
      ...([C4, C3].map((root) =>
        line(
          [0, 1, 2, 3, 4, 3, 2, 1].flatMap((step) => Array(4).fill(degree(root, step))),
          '4321'.repeat(8),
          0.5,
        ),
      ) as [Line, Line]),
    ),
  },
  {
    id: 'hanon-1',
    title: 'Hanon No. 1',
    description: 'The classic for even fingers, over two octaves. Start slowly.',
    group: 'Finger strength',
    bpm: 60,
    beatsPerMeasure: 2,
    right: hanon(C4, '12345432', '54321234'),
    left: hanon(C3, '54321234', '12345432'),
  },
  {
    id: 'thumb-under',
    title: 'Passing the thumb under',
    description: 'The key to every scale: the thumb passes under finger 3, then under finger 4.',
    group: 'Scales',
    bpm: 50,
    ...inTurn(
      ...([1, -1].map((direction) =>
        line(
          [0, 1, 2, 3, 2, 1, 0, 0, 1, 2, 3, 4, 3, 2, 1, 0].map((step) =>
            degree(direction === 1 ? C4 : C3, step * direction),
          ),
          '1231321' + '123414321',
          [...Array(6).fill(0.5), 1, ...Array(8).fill(0.5), 4],
        ),
      ) as [Line, Line]),
    ),
  },
  scaleExercise({
    name: 'C major',
    id: 'c-major',
    root: C3,
    keySignature: 'C',
    hint: 'White keys only.',
  }),
  {
    id: 'scale-c-major-contrary',
    title: 'C major in contrary motion',
    description: 'The hands move apart and back with the same fingers.',
    group: 'Scales',
    bpm: 60,
    right: scale(C4, '12312345'),
    left: scale(C4, '12312345').map((note) => ({
      ...note,
      // Mirror the scale steps, not the semitones, to stay on the white keys.
      midiNote: degree(C3, -MAJOR.concat(12).indexOf(note.midiNote - C4)),
    })),
  },
  {
    id: 'scale-c-major-two-octaves',
    title: 'C major over two octaves',
    description: 'Both hands. The thumbs pass under at different times.',
    group: 'Scales',
    bpm: 60,
    right: scale(C4, '123123412312345'),
    left: scale(C3, '543213214321321'),
  },
  scaleExercise({
    name: 'G major',
    id: 'g-major',
    root: C3 - 5,
    keySignature: 'G',
    hint: 'One black key: F♯.',
  }),
  scaleExercise({
    name: 'D major',
    id: 'd-major',
    root: C3 + 2,
    keySignature: 'D',
    hint: 'Two black keys: F♯ and C♯.',
  }),
  scaleExercise({
    name: 'F major',
    id: 'f-major',
    root: C3 + 5,
    right: '12341234',
    keySignature: 'F',
    hint: 'One black key: B♭. The right thumb passes under finger 4.',
  }),
  scaleExercise({
    name: 'A minor',
    id: 'a-minor',
    root: C3 - 3,
    minor: true,
    keySignature: 'C',
    hint: 'Harmonic minor, with G♯.',
  }),
  scaleExercise({
    name: 'E minor',
    id: 'e-minor',
    root: C3 + 4,
    minor: true,
    keySignature: 'G',
    hint: 'Harmonic minor, with F♯ and D♯.',
  }),
  scaleExercise({
    name: 'D minor',
    id: 'd-minor',
    root: C3 + 2,
    minor: true,
    keySignature: 'F',
    hint: 'Harmonic minor, with B♭ and C♯.',
  }),
  {
    id: 'scale-chromatic',
    title: 'Chromatic scale',
    description: 'Finger 3 plays the black keys. Right hand, left hand, then both.',
    group: 'Scales',
    bpm: 60,
    ...inTurn(chromatic(C4, '1313123131312'), chromatic(C3, '1313213131321')),
  },
  {
    id: 'broken-chords',
    title: 'Broken chords',
    description: 'C, F, G and C with 1-3-5, both hands together.',
    group: 'Chords and arpeggios',
    bpm: 60,
    ...brokenChords(),
  },
  {
    id: 'arpeggios',
    title: 'Arpeggios over one octave',
    description: 'C, F, G and C. Let the wrist follow the hand.',
    group: 'Chords and arpeggios',
    bpm: 60,
    beatsPerMeasure: 3,
    ...arpeggios(),
  },
  {
    id: 'chord-inversions',
    title: 'Chord inversions',
    description: 'C major in all positions. Right hand, left hand, then both.',
    group: 'Chords and arpeggios',
    bpm: 60,
    ...inTurn(
      inversionLine(C4, ['135', '125', '135', '135']),
      inversionLine(C3, ['531', '531', '521', '531']),
    ),
  },
  {
    id: 'cadence',
    title: 'Chord progression C–F–C–G–C',
    description: 'The chords of countless songs, with small movements between them.',
    group: 'Chords and arpeggios',
    bpm: 60,
    ...inTurn(cadence(C4, '135 135 135 125 135'), cadence(C3, '531 521 531 531 531')),
  },
  {
    id: 'thirds',
    title: 'Two fingers at once',
    description: '1-3, 2-4 and 3-5 pressed exactly together. Right hand, left hand, then both.',
    group: 'Chords and arpeggios',
    bpm: 60,
    ...inTurn(thirds('right'), thirds('left')),
  },
  {
    id: 'two-against-one',
    title: 'Two notes against one',
    description: 'One hand plays twice as fast as the other, then they swap.',
    group: 'Hand independence',
    bpm: 60,
    right: join(
      fiveFingers('right', '12345432'.repeat(2), 0.5),
      fiveFingers('right', '1353'.repeat(2), 1),
      fiveFingers('right', '1', 4),
    ),
    left: join(
      fiveFingers('left', '5313'.repeat(2), 1),
      fiveFingers('left', '54321234'.repeat(2), 0.5),
      fiveFingers('left', '5', 4),
    ),
  },
  {
    id: 'alberti-bass',
    title: 'Melody over an Alberti bass',
    description: 'The left hand accompanies evenly and quietly, the right hand sings.',
    group: 'Hand independence',
    bpm: 60,
    shuffleMeasures: true,
    right: fiveFingers('right', '35' + '42' + '31' + '24' + '1', [...Array(8).fill(2), 4]),
    left: join(
      ...[0, 1, 0, 1]
        .map((isDominant) => line(isDominant ? [47, 55, 50, 55] : [48, 55, 52, 55], '5131', 0.5))
        .flatMap((bar) => [bar, bar]),
      line([C3], '5', 4),
    ),
  },
  ...RHYTHMS.map(rhythmExercise),
  {
    id: 'rhythm-changing-1',
    title: 'Left hand changes notes',
    description: 'Rhythm 1: the left hand plays only on 1, but moves to a new note each time.',
    group: 'Rhythms for two hands',
    bpm: 60,
    right: rhythm(repeat(8, EVERY_BEAT), rightFifth),
    left: rhythm(repeat(8, RHYTHMS[0]), leftChanging),
  },
  {
    id: 'rhythm-changing-5',
    title: 'Changing notes with rhythm 5',
    description: 'The left hand plays on 1 and 4 and changes its note with every measure.',
    group: 'Rhythms for two hands',
    bpm: 60,
    right: rhythm(repeat(8, EVERY_BEAT), rightFifth),
    left: rhythm(repeat(8, RHYTHMS[4]), leftChanging),
  },
  {
    id: 'rhythm-changing-7',
    title: 'Changing notes with rhythm 7',
    description: 'The left hand plays every beat and changes notes, the right hand leaves out 2.',
    group: 'Rhythms for two hands',
    bpm: 60,
    right: rhythm(repeat(8, RHYTHMS[6]), rightFifth),
    left: rhythm(repeat(8, EVERY_BEAT), leftChanging),
  },
  {
    id: 'rhythm-mix',
    title: 'Rhythms 5 and 7 mixed',
    description: 'The right hand switches rhythm with every measure, the left hand its note.',
    group: 'Rhythms for two hands',
    bpm: 60,
    right: rhythm(repeat(4, RHYTHMS[4], RHYTHMS[6]), rightFifth),
    left: rhythm(repeat(8, EVERY_BEAT), leftChanging),
  },
  {
    id: 'left-pattern-wave',
    title: 'Up and down the chord',
    description: 'C, G, Am and F with 5-3-1-3. First the left hand alone, then with chords.',
    group: 'Left-hand patterns',
    bpm: 60,
    ...leftPatternExercise([WAVE, WAVE], 1),
  },
  {
    id: 'left-pattern-wide',
    title: 'Wide and flowing',
    description: 'The left hand turns over finger 2 to reach beyond the octave. Keep it loose.',
    group: 'Left-hand patterns',
    bpm: 50,
    ...leftPatternExercise([WIDE, WIDE], 1),
  },
  {
    id: 'left-pattern-driving',
    title: 'Outside, middle',
    description: 'Octave and fifth in turn, for upbeat songs. Keep the wrist loose.',
    group: 'Left-hand patterns',
    bpm: 60,
    ...leftPatternExercise([DRIVING, DRIVING], 1),
  },
  {
    id: 'left-pattern-story',
    title: 'All three patterns',
    description: 'The same chords with each pattern in turn, from calm to lively.',
    group: 'Left-hand patterns',
    bpm: 50,
    ...leftPatternExercise([WAVE, WIDE, DRIVING], 0),
  },
]

function brokenChords() {
  const play = (root: number, fingers: string) =>
    join(
      ...CHORD_ROOTS.map((chord) =>
        line(
          [0, 4, 7, 4, 0, 4, 7, 4].map((n) => root + chord + n),
          fingers.repeat(2),
          0.5,
        ),
      ),
      line([root], fingers[0], 4),
    )
  return { right: play(C4, '1353'), left: play(C3, '5313') }
}

function arpeggios() {
  const play = (root: number, fingers: string) =>
    join(
      ...CHORD_ROOTS.map((chord) =>
        line(
          [0, 4, 7, 12, 7, 4].map((n) => root + chord + n),
          fingers,
          0.5,
        ),
      ),
      line([root], fingers[0], 3),
    )
  return { right: play(C4, '123532'), left: play(C3, '542124') }
}

function cadence(root: number, fingers: string): Line {
  const tonic = [root, root + 4, root + 7]
  const subdominant = [root, root + 5, root + 9]
  const dominant = [root - 1, root + 2, root + 7]
  return line([tonic, subdominant, tonic, dominant, tonic], fingers, [2, 2, 2, 2, 4])
}

export const exercises: Exercise[] = definitions.map((definition) => ({
  beatsPerMeasure: 4,
  shuffleMeasures: SHUFFLED_GROUPS.includes(definition.group),
  left: [],
  right: [],
  ...definition,
  id: `${definition.id}.mid`,
}))
