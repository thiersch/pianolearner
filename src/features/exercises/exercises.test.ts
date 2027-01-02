import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { exercises, getExerciseFingering } from '.'
import { getFingerMap } from '../fingering'
import { parseMidi, parserInferHands } from '../parsers'
import { getKey, isBlack } from '../theory'
import type { ExerciseNote } from './exercises'
import { createExerciseMidi } from './midi'

const dir = path.join(process.cwd(), 'public/music/exercises')

const get = (id: string) => exercises.find((e) => e.id === `${id}.mid`)!
const getFingers = (notes: ExerciseNote[], count: number) =>
  notes
    .slice(0, count)
    .map((n) => n.finger)
    .join('')
const BLACK_KEYS = exercises.filter(({ group }) => group === 'Black keys')

describe('fingering on black keys', () => {
  it('never puts the thumb on a black key in scales', () => {
    const scales = exercises.filter(({ id }) => /^scale-|thumb-under/.test(id))
    expect(scales.length).toBeGreaterThan(15)
    for (const { id, left, right } of scales) {
      const wrong = [...left, ...right].filter((n) => n.finger === 1 && isBlack(n.midiNote))
      expect({ id, wrong }).toEqual({ id, wrong: [] })
    }
  })

  it('only crosses the thumb and another finger', () => {
    const scales = BLACK_KEYS.filter(({ id }) => /^scale-|thumb-under/.test(id))
    for (const { id, ...hands } of scales) {
      for (const hand of ['left', 'right'] as const) {
        hands[hand].slice(1).forEach((b, i) => {
          const a = hands[hand][i]
          const direction = (b.midiNote - a.midiNote) * (hand === 'right' ? 1 : -1)
          // Steps of a scale. The hand only jumps between the parts.
          if (Math.abs(direction) > 2) return
          const isCrossing = direction * (b.finger - a.finger) < 0
          if (isCrossing) expect([id, a.finger, b.finger]).toContain(1)
          else expect([id, Math.abs(b.finger - a.finger)]).toEqual([id, direction === 0 ? 0 : 1])
        })
      }
    }
  })

  it('is the usual one for the new scales', () => {
    const fingers = ['a', 'e', 'b', 'b-flat', 'e-flat'].map((key) => {
      const { left, right } = get(`scale-${key}-major`)
      return `${key} ${getFingers(right, 8)} ${getFingers(left, 8)}`
    })
    expect(fingers).toEqual([
      'a 12312345 54321321',
      'e 12312345 54321321',
      'b 12312345 43214321',
      'b-flat 21231234 32143213',
      'e-flat 31234123 32143213',
    ])
  })

  it('only has the thumb on black keys in positions of black keys and in chords', () => {
    const ids = BLACK_KEYS.filter(({ left, right }) =>
      [...left, ...right].some((n) => n.finger === 1 && isBlack(n.midiNote)),
    ).map(({ id }) => id.replace('.mid', ''))
    expect(ids.sort()).toEqual([
      'black-chords-flats',
      'black-melody',
      'black-melody-fifth',
      'five-fingers-b-major',
    ])
  })

  it('stays in the key of the signature', () => {
    for (const { id, keySignature, left, right } of BLACK_KEYS) {
      // This one is chromatic.
      if (!keySignature || id === 'black-neighbors.mid') continue
      const accidentals = [...left, ...right].filter((n) => getKey(n.midiNote, keySignature)[1])
      expect({ id, accidentals }).toEqual({ id, accidentals: [] })
    }
  })

  it('gives every pair of fingers a white and a black key', () => {
    const { left, right } = get('black-neighbors')
    for (const notes of [left, right]) {
      const pairs = new Set<string>()
      notes.slice(1).forEach((b, i) => {
        const a = notes[i]
        if (a.finger === b.finger) return
        expect(Math.abs(a.midiNote - b.midiNote)).toBe(Math.abs(a.finger - b.finger))
        if (Math.abs(a.finger - b.finger) > 1) return
        expect(isBlack(a.midiNote)).toBe(!isBlack(b.midiNote))
        pairs.add([a.finger, b.finger].sort().join(''))
      })
      expect([...pairs].sort()).toEqual(['12', '23', '34', '45'])
    }
  })

  it('uses nothing but black keys for the groups and melodies', () => {
    for (const { left, right } of BLACK_KEYS.filter(({ keySignature }) => keySignature === 'F#')) {
      expect([...left, ...right].every((n) => isBlack(n.midiNote))).toBe(true)
    }
  })
})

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
