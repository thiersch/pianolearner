import { exercises, getExerciseFingering, withRandomPart } from '.'
import { getFingerKey } from '../fingering/key'
import { parseMidi } from '../parsers'
import type { Exercise } from './exercises'
import { createExerciseMidi } from './midi'

const HANDS = ['left', 'right'] as const
const SEEDS = Array.from({ length: 30 }, (_, i) => i * 7919)
const getEnd = ({ left, right }: Exercise) =>
  Math.max(...[...left, ...right].map((n) => n.beat + n.beats))

describe('withRandomPart', () => {
  for (const exercise of exercises) {
    it(`${exercise.title}: adds playable notes with the same fingers`, () => {
      const start = getEnd(exercise)
      const parts = SEEDS.map((seed) => {
        const extended = withRandomPart(exercise, seed)
        expect(extended).toEqual(withRandomPart(exercise, seed))
        expect(getEnd(extended) % exercise.beatsPerMeasure).toBe(0)
        expect(getEnd(extended) - start).toBeGreaterThanOrEqual(12)
        expect(getEnd(extended) - start).toBeLessThanOrEqual(36)

        const part = HANDS.map((hand) => {
          const added = extended[hand].slice(exercise[hand].length)
          expect(extended[hand].slice(0, exercise[hand].length)).toEqual(exercise[hand])
          expect(added.every((n) => n.beat >= start)).toBe(true)
          expect(added.length > 0).toBe(exercise[hand].length > 0)
          const allowed = new Set(exercise[hand].map((n) => `${n.midiNote}:${n.finger}`))
          expect(added.filter((n) => !allowed.has(`${n.midiNote}:${n.finger}`))).toEqual([])
          return added
        })

        const all = part.flat()
        const clashes = all.filter((a, i) =>
          all.some((b, j) => {
            const overlaps = a.beat < b.beat + b.beats && b.beat < a.beat + a.beats
            const isSameHand = i < part[0].length === j < part[0].length
            const isSameFinger = isSameHand && a.finger === b.finger
            return i !== j && overlaps && (a.midiNote === b.midiNote || isSameFinger)
          }),
        )
        expect(clashes).toEqual([])

        const song = parseMidi(createExerciseMidi(extended))
        const fingering = getExerciseFingering(extended)
        expect(song.notes.length).toBe(extended.left.length + extended.right.length)
        expect(song.notes.filter((note) => !fingering[getFingerKey(note)])).toEqual([])
        return JSON.stringify(part)
      })
      expect(new Set(parts).size).toBeGreaterThan(5)
    })
  }

  it('keeps mirrored hands mirrored', () => {
    const exercise = exercises.find((e) => e.id === 'five-fingers-mirrored.mid')!
    const { left, right } = withRandomPart(exercise, 1)
    expect(left.map((n) => n.finger)).toEqual(right.map((n) => n.finger))
  })
})
