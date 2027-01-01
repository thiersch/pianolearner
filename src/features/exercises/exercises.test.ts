import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { exercises, getExerciseFingering } from '.'
import { getFingerMap } from '../fingering'
import { parseMidi, parserInferHands } from '../parsers'
import { createExerciseMidi } from './midi'

const dir = path.join(process.cwd(), 'public/music/exercises')

describe('exercises', () => {
  it('have a unique id and a file each', () => {
    expect(readdirSync(dir).sort()).toEqual(exercises.map((e) => e.id).sort())
  })

  for (const exercise of exercises) {
    it(`${exercise.title}: the file is up to date and every note has its finger`, () => {
      const file = new Uint8Array(readFileSync(path.join(dir, exercise.id)))
      // If this fails, run scripts/generate-exercises.ts
      expect(Buffer.from(createExerciseMidi(exercise)).equals(file)).toBe(true)

      const song = parseMidi(file)
      // parseMidi doesn't trust C major if there are black keys.
      expect(song.keySignature ?? 'C').toBe(exercise.keySignature ?? 'C')
      const { left, right } = parserInferHands(song)
      const hands = { [left]: { hand: 'left' as const }, [right]: { hand: 'right' as const } }
      const fingering = getExerciseFingering(exercise)
      const fingers = getFingerMap({ ...song, fingering }, hands)
      expect(song.notes.length).toBe(exercise.left.length + exercise.right.length)
      for (const hand of ['left', 'right'] as const) {
        const actual = song.notes
          .filter((note) => hands[note.track].hand === hand)
          .map((note) => `${note.time.toFixed(3)} ${note.midiNote} ${fingers.get(note)?.finger}`)
        const expected = exercise[hand].map(
          (n) => `${((n.beat * 60) / exercise.bpm).toFixed(3)} ${n.midiNote} ${n.finger}`,
        )
        expect(actual.sort()).toEqual(expected.sort())
      }

      // Complete measures, no key pressed twice at once, and no finger on two keys at once.
      const all = [...exercise.left, ...exercise.right]
      const end = Math.max(...all.map((n) => n.beat + n.beats))
      expect(end % exercise.beatsPerMeasure).toBe(0)
      const clashes = all.filter((a, i) =>
        all.some((b, j) => {
          const overlaps = a.beat < b.beat + b.beats && b.beat < a.beat + a.beats
          const isSameHand = i < exercise.left.length === j < exercise.left.length
          const isSameFinger = isSameHand && a.finger === b.finger
          return i !== j && overlaps && (a.midiNote === b.midiNote || isSameFinger)
        }),
      )
      expect(clashes).toEqual([])
    })
  }
})
