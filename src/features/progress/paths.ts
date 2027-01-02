import { getExercise, type Exercise } from '@/features/exercises'

/** Titles and descriptions are in the texts of the interface. */
export type PathId =
  | 'basics'
  | 'rhythm'
  | 'chords'
  | 'scales'
  | 'black-keys'
  | 'independence'
  | 'strength'
export type PracticePath = {
  id: PathId
  exercises: Exercise[]
}

const definitions: { id: PathId; steps: string[] }[] = [
  {
    id: 'basics',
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
    id: 'black-keys',
    steps: [
      'black-groups-two',
      'black-groups-three',
      'black-neighbors',
      'five-fingers-d-major',
      'five-fingers-a-major',
      'five-fingers-e-major',
      'five-fingers-c-minor',
      'five-fingers-b-major',
      'black-melody',
      'black-melody-fifth',
      'black-chords-sharps',
      'black-chords-flats',
      'black-thumb-under',
      'scale-a-major',
      'scale-e-major',
      'scale-b-major',
      'scale-b-flat-major',
      'scale-e-flat-major',
    ],
  },
  {
    id: 'independence',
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
export const PRACTICE_PATHS: PracticePath[] = definitions.map(({ id, steps }) => ({
  id,
  exercises: steps.map((step) => {
    const exercise = getExercise(`${step}.mid`)
    if (!exercise) throw new Error(`Unknown exercise in path ${id}: ${step}`)
    return exercise
  }),
}))

export function getPathOf(exerciseId: string): PracticePath | undefined {
  return PRACTICE_PATHS.find((path) => path.exercises.some(({ id }) => id === exerciseId))
}
