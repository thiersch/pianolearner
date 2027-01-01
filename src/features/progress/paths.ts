import { getExercise, type Exercise } from '@/features/exercises'

export type PracticePath = {
  id: string
  title: string
  description: string
  exercises: Exercise[]
}

const definitions: (Omit<PracticePath, 'exercises'> & { steps: string[] })[] = [
  {
    id: 'basics',
    title: 'First steps',
    description: 'Start here: find the keys, read note values and use both hands.',
    steps: [
      'five-fingers-right',
      'five-fingers-left',
      'long-and-short',
      'five-fingers-mirrored',
      'steps-and-skips',
      'question-and-answer',
      'five-fingers-parallel',
      'moving-hand',
    ],
  },
  {
    id: 'rhythm',
    title: 'Steady rhythm',
    description: 'Keep the beat in one hand while the other plays its own rhythm.',
    steps: [
      'rhythm-1',
      'rhythm-2',
      'rhythm-3',
      'rhythm-changing-1',
      'rhythm-eighths',
      'rhythm-4',
      'rhythm-5',
      'rhythm-6',
      'rhythm-7',
      'rhythm-changing-5',
      'rhythm-changing-7',
      'rhythm-dotted',
      'rhythm-mix',
      'rhythm-syncopation',
    ],
  },
  {
    id: 'chords',
    title: 'Chords and accompaniment',
    description: 'From two keys at once to the left-hand patterns of many songs.',
    steps: [
      'thirds',
      'broken-chords',
      'major-and-minor',
      'left-pattern-wave',
      'left-pattern-waltz',
      'chord-inversions',
      'cadence',
      'cadence-minor',
      'left-pattern-octaves',
      'left-pattern-driving',
      'left-pattern-wide',
      'left-pattern-story',
      'arpeggios',
    ],
  },
  {
    id: 'scales',
    title: 'Scales',
    description: 'Pass the thumb under, then add black keys one by one.',
    steps: [
      'thumb-under',
      'scale-c-major',
      'scale-c-major-contrary',
      'scale-g-major',
      'scale-f-major',
      'scale-d-major',
      'scale-a-minor',
      'scale-e-minor',
      'scale-d-minor',
      'scale-c-major-two-octaves',
      'scale-chromatic',
    ],
  },
  {
    id: 'independence',
    title: 'Independent hands',
    description: 'Each hand does something different, up to three notes against two.',
    steps: [
      'hands-held-thumbs',
      'hands-held-pinkies',
      'hands-right-double',
      'hands-left-double',
      'two-against-one',
      'hands-right-skips',
      'hands-left-skips',
      'alberti-bass',
      'hands-right-four',
      'hands-left-four',
      'three-against-two',
    ],
  },
  {
    id: 'strength',
    title: 'Strong fingers',
    description: 'Even and independent fingers. A few minutes a day are enough.',
    steps: [
      'finger-pairs',
      'finger-pairs-wide',
      'weak-fingers',
      'repeated-notes',
      'held-finger',
      'hanon-1',
    ],
  },
]

/** In the recommended order. Every exercise belongs to exactly one path. */
export const PRACTICE_PATHS: PracticePath[] = definitions.map(({ steps, ...path }) => ({
  ...path,
  exercises: steps.map((step) => {
    const exercise = getExercise(`${step}.mid`)
    if (!exercise) throw new Error(`Unknown exercise in path ${path.id}: ${step}`)
    return exercise
  }),
}))

export function getPathOf(exerciseId: string): PracticePath | undefined {
  return PRACTICE_PATHS.find((path) => path.exercises.some(({ id }) => id === exerciseId))
}
