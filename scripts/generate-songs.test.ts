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

  it('has the whole melody of the songs that football fans sing', () => {
    const getMelody = (id: string, until: number) =>
      parseMidi(ARRANGED_SONGS[id]())
        .notes.filter((n) => n.track === 0 && n.measure <= until)
        .map((n) => n.midiNote)
    expect(getMelody('glory-glory-hallelujah.mid', 4)).toEqual([67, 65, 64, 67, 72, 74, 76, 72])
    expect(getMelody('toreador.mid', 2)).toEqual([72, 74, 72, 69, 69, 69, 67, 69, 70, 69])
    const aida = parseMidi(ARRANGED_SONGS['aida-triumphal-march.mid']())
    expect(aida.keySignature).toBe('G')
    expect(aida.measures.length).toBe(25)
    // A triplet ends exactly with its beat.
    expect(aida.notes.find((n) => n.measure === 3)!.time).toBeCloseTo(aida.measures[2].time, 5)
    expect(getShifts('aida-triumphal-march.mid').filter((s) => s.startsWith('right'))).toEqual([])
  })

  it('keeps the right hand in place in the easiest songs', () => {
    // Moving by one key is no shift, except for the thumb. The left one does so for some chords.
    for (const id of [
      'mary-had-a-little-lamb',
      'lightly-row',
      'alle-meine-entchen',
      'jingle-bells',
      'largo-new-world',
    ]) {
      const moves = getShifts(`${id}.mid`).filter((shift) => shift.startsWith('right'))
      expect([id, moves]).toEqual([id, []])
    }
  })

  it('has known fingers for the left hand of all songs with two verses', () => {
    for (const id of [
      'oh-susanna',
      'amazing-grace',
      'auld-lang-syne',
      'silent-night',
      'brahms-lullaby',
      'klein-haeschen',
      'heinrich-der-vogler',
      'bella-ciao',
    ]) {
      const song = parseMidi(ARRANGED_SONGS[`${id}.mid`]())
      const left = song.notes.filter(({ track }) => track === 1)
      expect(Object.keys(getSongFingering(`${id}.mid`, song)!).length).toBe(left.length)
    }
  })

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
