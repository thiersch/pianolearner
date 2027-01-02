import * as tonejs from '@tonejs/midi'
import type { Exercise, ExerciseNote } from './exercises'

type Notes = Omit<ExerciseNote, 'finger'>[]
type Playable = Pick<Exercise, 'bpm' | 'beatsPerMeasure' | 'keySignature'> & {
  left: Notes
  right: Notes
}

/** The app loads the generated files, except for exercises with a random part. */
export function createExerciseMidi(exercise: Playable): Uint8Array {
  const midi = new tonejs.Midi()
  const { ppq } = midi.header
  midi.header.setTempo(exercise.bpm)
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [exercise.beatsPerMeasure, 4] })
  if (exercise.keySignature) {
    midi.header.keySignatures.push({ ticks: 0, key: exercise.keySignature, scale: 'major' })
  }
  for (const [name, notes] of [
    ['Right', exercise.right],
    ['Left', exercise.left],
  ] as const) {
    const track = midi.addTrack()
    track.name = name
    for (const { midiNote, beat, beats } of notes) {
      track.addNote({
        midi: midiNote,
        // Triplets don't add up to whole ticks exactly.
        ticks: Math.round(beat * ppq),
        durationTicks: Math.round(beats * ppq),
        velocity: 0.7,
      })
    }
  }
  const bytes = midi.toArray()
  // @tonejs/midi adds 7 to the number of sharps or flats when writing, instead of subtracting it.
  const keyIndex = bytes.findIndex(
    (byte, i) => byte === 0xff && bytes[i + 1] === 0x59 && bytes[i + 2] === 2,
  )
  if (keyIndex !== -1) {
    bytes[keyIndex + 3] -= 14
  }
  return bytes
}
