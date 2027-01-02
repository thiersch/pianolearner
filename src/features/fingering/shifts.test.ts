import type { SongNote } from '../../types'
import { getHandShifts } from './index'
import type { Finger, FingerMap } from './types'

type Step = Array<[midiNote: number, finger: number]>

/** Returns [step, finger, fromMidi, keys] for every shift. */
function shiftsOf(steps: Step[], hand: 'left' | 'right' = 'right', transpose = 0) {
  const fingers: FingerMap = new Map()
  steps.forEach((step, time) => {
    for (const [midiNote, finger] of step) {
      const note: SongNote = { type: 'note', midiNote, track: 0, time, duration: 1, measure: 1 }
      fingers.set(note, { hand, finger: finger as Finger, isManual: false })
    }
  })
  return [...getHandShifts(fingers, transpose)].map(([note, { fromMidi, keys }]) => [
    note.time,
    fingers.get(note)!.finger,
    fromMidi,
    keys,
  ])
}
const melody = (midiNotes: number[], fingers: string): Step[] =>
  midiNotes.map((midiNote, i) => [[midiNote, +fingers[i]]])

const C_MAJOR = [60, 62, 64, 65, 67, 69, 71, 72]
const C_MAJOR_DOWN = [...C_MAJOR].reverse()

describe('getHandShifts', () => {
  it('shows the thumb when it passes under the hand', () => {
    expect(shiftsOf(melody(C_MAJOR, '12312345'))).toEqual([[3, 1, 60, 3]])
    expect(shiftsOf(melody(C_MAJOR_DOWN, '12312345'), 'left')).toEqual([[3, 1, 72, 3]])
  })

  it('shows the finger that crosses over the thumb, and not the thumb again', () => {
    expect(shiftsOf(melody(C_MAJOR_DOWN, '54321321'))).toEqual([[5, 3, 69, 3]])
    expect(shiftsOf(melody(C_MAJOR, '54321321'), 'left')).toEqual([[5, 3, 64, 3]])
  })

  it('stays quiet within one position', () => {
    expect(shiftsOf(melody([60, 62, 64, 65, 67, 65, 64, 62, 60], '123454321'))).toEqual([])
    expect(shiftsOf(melody([60, 64, 67, 72, 67, 64, 60], '1235321'))).toEqual([])
    expect(shiftsOf(melody([45, 52, 57], '521'), 'left')).toEqual([])
    expect(shiftsOf(melody([60, 60, 60, 60], '4321'))).toEqual([])
  })

  it('compares with every finger, not only with the nearest one', () => {
    // The index finger could reach the thumb's key, but the little finger is far away.
    expect(shiftsOf(melody([40, 47, 56], '521'), 'left')).toEqual([[2, 1, 47, 6]])
    // The index finger goes below the key of the thumb.
    expect(shiftsOf(melody([72, 74, 76, 74, 71, 67, 69], '1343212'))).toEqual([[4, 2, 74, 2]])
  })

  it('shows where the hand goes when the finger changes on a key', () => {
    expect(shiftsOf(melody([72, 73, 74, 74, 67], '12351'))).toEqual([[3, 5, 77, 2]])
    // Only once, when the repeated key is left.
    expect(shiftsOf(melody([60, 60, 60, 60, 62], '43212'))).toEqual([[3, 1, 55, 3]])
  })

  it('shows one arrow per chord', () => {
    const triad: Step = [
      [60, 1],
      [64, 3],
      [67, 5],
    ]
    const inversion: Step = [
      [64, 1],
      [67, 2],
      [72, 5],
    ]
    expect(shiftsOf([triad, triad, inversion])).toEqual([[2, 1, 60, 2]])
  })

  it('estimates where a finger was if it has not played yet', () => {
    // From the thumb on C, the little finger would be on G.
    expect(shiftsOf(melody([60, 84], '15'))).toEqual([[1, 5, 67, 10]])
  })

  it('counts the keys that are played after transposing', () => {
    expect(shiftsOf(melody([60, 62, 64, 65], '1231'), 'right', 2)).toEqual([[3, 1, 62, 3]])
    // A black key: from C# to F#.
    expect(shiftsOf(melody([60, 62, 64, 65], '1231'), 'right', 1)).toEqual([[3, 1, 61, 3]])
  })
})
