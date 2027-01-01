import { getFingerKey } from '@/features/fingering/key'
import type { FingerOverrides } from '@/features/fingering/types'
import { exercises, type Exercise } from './exercises'

export { EXERCISE_GROUPS, exercises, GROUP_VIDEOS, type Exercise } from './exercises'
export { createExerciseMidi } from './midi'
export { withRandomPart } from './random'

const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]))

export function getExercise(id: string): Exercise | undefined {
  return exercisesById.get(id)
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
