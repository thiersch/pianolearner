/**
 * Writes the finger exercises from src/features/exercises as MIDI files.
 *
 * Usage:
 *   bun scripts/generate-exercises.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { exercises } from '../src/features/exercises'
import { createExerciseMidi } from '../src/features/exercises/midi'

const dir = path.join(__dirname, '..', 'public', 'music', 'exercises')
mkdirSync(dir, { recursive: true })
for (const exercise of exercises) {
  writeFileSync(path.join(dir, exercise.id), createExerciseMidi(exercise))
}
console.log(`Wrote ${exercises.length} exercises to ${dir}`)
