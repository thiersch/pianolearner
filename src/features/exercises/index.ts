import { getFingerKey } from '@/features/fingering/key'
import type { FingerOverrides } from '@/features/fingering/types'
import { exercises, type Exercise } from './exercises'

export {
  EXERCISE_GROUPS,
  EXERCISE_LEVELS,
  exercises,
  GROUP_VIDEOS,
  type Exercise,
  type ExerciseLevel,
  type ExerciseNote,
} from './exercises'
export { createExerciseMidi } from './midi'
export { withRandomPart } from './random'

const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]))

export function getExercise(id: string): Exercise | undefined {
  return exercisesById.get(id)
}

/** In seconds at full speed, including the rest of the last measure. */
export function getExerciseDuration({ left, right, beatsPerMeasure, bpm }: Exercise): number {
  const end = Math.max(...[...left, ...right].map((note) => note.beat + note.beats))
  return (Math.ceil(end / beatsPerMeasure) * beatsPerMeasure * 60) / bpm
}

/** With a seed, the exercise gets a random part at the end. */
export function getExercisePath(exercise: Exercise, randomSeed?: number): string {
  const random = randomSeed === undefined ? '' : `&random=${randomSeed}`
  return `/play?source=builtin&id=${exercise.id}${random}`
}

/** The fingering of an exercise. Unlike for songs, it doesn't have to be guessed. */
export function getExerciseFingering(exercise: Exercise): FingerOverrides {
  // The same order as the tracks in the MIDI file
  return Object.fromEntries(
    [exercise.right, exercise.left].flatMap((notes, track) =>
      notes.map(({ midiNote, beat, finger }) => [
        getFingerKey({ track, midiNote, time: (beat * 60) / exercise.bpm }),
        finger,
      ]),
    ),
  )
}
