import { readFileSync } from 'node:fs'
import path from 'node:path'
import { getSongFingering } from '../src/features/data/fingerings'
import { getFingerMap, getHandShifts } from '../src/features/fingering'
import { parseMidi, parserInferHands } from '../src/features/parsers'
import manifest from '../src/manifest.json'
import { ARRANGED_SONGS } from './generate-songs'

describe('arranged songs', () => {
  for (const [id, create] of Object.entries(ARRANGED_SONGS)) {
    it(`has the current file of ${id} in the list`, () => {
      const metadata = manifest.find((song) => song.id === id)!
      const file = readFileSync(path.join(process.cwd(), 'public', metadata.file))
      expect(new Uint8Array(file)).toEqual(new Uint8Array(create()))
      expect(metadata.duration).toBe(Math.round(parseMidi(new Uint8Array(file)).duration))
    })
  }

  it('plays the saints with hardly any moves', () => {
    const id = 'when-the-saints-go-marching-in.mid'
    const song = parseMidi(ARRANGED_SONGS[id]())
    expect(song.keySignature).toBe('G')
    expect(song.timeSignature).toEqual({ numerator: 4, denominator: 4 })
    expect(song.measures.length).toBe(33)
    const { left, right } = parserInferHands(song)
    expect([right, left]).toEqual([0, 1])

    const fingering = getSongFingering(id, song)!
    expect(Object.keys(fingering).length).toBe(song.notes.length)
    const hands = { 0: { hand: 'right' as const }, 1: { hand: 'left' as const } }
    const fingers = getFingerMap({ ...song, fingering }, hands)
    // Only the left thumb moves to the next chord: G, G7, C, G in each verse.
    const shifts = [...getHandShifts(fingers)]
    expect(shifts.map(([note]) => note.measure)).toEqual([11, 12, 14, 27, 28, 30])
    expect(shifts.every(([note, { keys }]) => note.track === left && keys <= 2)).toBe(true)
    const keys: Record<number, number> = { 67: 1, 69: 2, 71: 3, 72: 4, 74: 5 }
    for (const note of song.notes.filter(({ track }) => track === right)) {
      expect(fingers.get(note)!.finger).toBe(keys[note.midiNote])
    }
  })
})
