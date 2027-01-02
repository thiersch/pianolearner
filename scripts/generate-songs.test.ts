import { readFileSync } from 'node:fs'
import path from 'node:path'
import { getSongFingering } from '../src/features/data/fingerings'
import { getFingerMap, getHandShifts } from '../src/features/fingering'
import { parseMidi, parserInferHands } from '../src/features/parsers'
import manifest from '../src/manifest.json'
import { ARRANGED_SONGS } from './generate-songs'

/** Measures and hands in which an arrow shows a move, with known fingers for all notes. */
function getShifts(id: string) {
  const song = parseMidi(ARRANGED_SONGS[id]())
  const fingering = getSongFingering(id, song)!
  expect(Object.keys(fingering).length).toBe(song.notes.length)
  const hands = { 0: { hand: 'right' as const }, 1: { hand: 'left' as const } }
  const shifts = [...getHandShifts(getFingerMap({ ...song, fingering }, hands))]
  return shifts.map(([note]) => `${note.track === 0 ? 'right' : 'left'} ${note.measure}`)
}

describe('arranged songs', () => {
  it('never needs the same key for both hands at once', () => {
    for (const create of Object.values(ARRANGED_SONGS)) {
      const { notes } = parseMidi(create())
      const isOverlapping = notes.some((a) =>
        notes.some(
          (b) =>
            a.track < b.track &&
            a.midiNote === b.midiNote &&
            a.time < b.time + b.duration - 0.01 &&
            b.time < a.time + a.duration - 0.01,
        ),
      )
      expect(isOverlapping).toBe(false)
    }
  })

  it('has the cuckoo in three-four time and without moves', () => {
    const song = parseMidi(ARRANGED_SONGS['kuckuck.mid']())
    expect(song.timeSignature).toEqual({ numerator: 3, denominator: 4 })
    expect(song.measures.length).toBe(24)
    expect(song.keySignature).toBe('C')
    expect(getShifts('kuckuck.mid')).toEqual([])
  })

  it('plays the canons with the left hand two measures ahead', () => {
    for (const [id, first, length] of [
      ['frere-jacques.mid', 9, 8],
      ['hejo-spann-den-wagen-an.mid', 7, 12],
    ] as const) {
      const { notes } = parseMidi(ARRANGED_SONGS[id]())
      const getMelody = (track: number, from: number) =>
        notes
          .filter((n) => n.track === track && n.measure >= from && n.measure < from + length)
          .map((n) => n.midiNote)
      expect(getMelody(1, first).map((key) => key + 12)).toEqual(getMelody(0, first + 2))
    }
  })

  it('moves the hands only between the parts of the canons', () => {
    expect(getShifts('frere-jacques.mid')).toEqual([
      'left 13',
      'left 15',
      'right 7',
      'right 11',
      'right 17',
    ])
    expect(getShifts('hejo-spann-den-wagen-an.mid')).toEqual([
      'left 7',
      'left 9',
      'left 13',
      'left 15',
      'left 19',
      'left 21',
      'right 3',
      'right 9',
      'right 11',
      'right 15',
      'right 17',
    ])
  })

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
