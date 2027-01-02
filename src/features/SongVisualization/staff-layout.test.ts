import type { KEY_SIGNATURE } from '@/features/theory'
import type { SongMeasure, SongNote } from '@/types'
import { getStaffContent, getStaffPosition, placeStaffPanel } from './staff-layout'

const LEFT = 1
const RIGHT = 0
const note = (time: number, midiNote: number, track = RIGHT): SongNote => ({
  type: 'note',
  midiNote,
  track,
  time,
  duration: 0.5,
  measure: 1,
})
const measure = (time: number, number: number): SongMeasure => ({
  type: 'measure',
  time,
  duration: 2,
  number,
})
const content = (
  items: Array<SongNote | SongMeasure>,
  { transpose = 0, key = 'C' as KEY_SIGNATURE } = {},
) => getStaffContent(items, ({ track }) => (track === LEFT ? 'left' : 'right'), transpose, key)

describe('getStaffContent', () => {
  it('puts notes that start together into one column', () => {
    const { columns } = content([note(0, 60), note(0.01, 64), note(1, 67)])!
    expect(columns.map(({ notes }) => notes.map((n) => n.midiNote))).toEqual([[60, 64], [67]])
  })

  it('skips hidden notes and is empty without any', () => {
    const items = [note(0, 60), note(0, 48, LEFT)]
    const onlyLeft = getStaffContent(
      items,
      ({ track }) => (track === LEFT ? 'left' : undefined),
      0,
      'C',
    )!
    expect(onlyLeft.columns[0].notes).toHaveLength(1)
    expect(Object.keys(onlyLeft.staffTops)).toEqual(['bass'])
    expect(getStaffContent(items, () => undefined, 0, 'C')).toBeNull()
  })

  it('uses the staff of the hand, unless the note is far away from it', () => {
    const { columns } = content([note(0, 57), note(1, 48), note(2, 62, LEFT), note(3, 72, LEFT)])!
    expect(columns.map(({ notes }) => notes[0].clef)).toEqual(['treble', 'bass', 'bass', 'treble'])
  })

  it('shows accidentals depending on the key, after transposing', () => {
    const keys = (items: SongNote[], options: object) =>
      content(items, options)!.columns.map(({ notes }) => notes[0].key)
    const items = [note(0, 65), note(1, 66)]
    expect(keys(items, { key: 'G' })).toEqual(['F♮', 'F'])
    expect(keys(items, { key: 'C' })).toEqual(['F', 'F#'])
    expect(keys(items, { key: 'F', transpose: 5 })).toEqual(['B', 'B♮'])
  })

  it('moves the upper note of a second to the side', () => {
    const { columns } = content([note(0, 60), note(0, 62), note(0, 64), note(0, 67)])!
    expect(columns[0].notes.map((n) => n.isShifted)).toEqual([false, true, false, false])
  })

  it('keeps accidentals of a chord apart', () => {
    const { columns } = content([note(0, 61), note(0, 66), note(0, 80)])!
    expect(columns[0].notes.map((n) => n.isAccidentalShifted)).toEqual([false, true, false])
  })

  it('marks the first column of each measure, except at the start', () => {
    const { columns } = content([
      measure(0, 1),
      note(0, 60),
      note(1, 62),
      measure(2, 2),
      note(2.5, 64),
      note(3, 65),
    ])!
    expect(columns.map((c) => c.startsMeasure)).toEqual([false, false, true, false])
  })

  it('has room for all ledger lines', () => {
    const normal = content([note(0, 72)])!
    const high = content([note(0, 72), note(1, 108)])!
    expect(high.height).toBeGreaterThan(normal.height)
    expect(high.staffTops.treble! + high.columns[1].notes[0].y).toBeGreaterThan(0)
  })
})

describe('getStaffPosition', () => {
  const { columns } = content([note(1, 60), note(2, 62), note(2.1, 64)])!

  it('waits at the first notes', () => {
    expect(getStaffPosition(columns, 0)).toBe(0)
  })

  it('stays at a note and moves on shortly before the next one', () => {
    expect(getStaffPosition(columns, 1.5)).toBe(0)
    expect(getStaffPosition(columns, 1.875)).toBeCloseTo(0.5)
    expect(getStaffPosition(columns, 2)).toBe(1)
    expect(getStaffPosition(columns, 2.05)).toBeCloseTo(1.5)
  })

  it('stays at the last notes', () => {
    expect(getStaffPosition(columns, 100)).toBe(2)
  })
})

describe('placeStaffPanel', () => {
  const panel = { width: 200, height: 150 }
  const corner = { width: 300, height: 120 }
  const lane = (left: number, noteCount = 1) => ({ left, width: 20, noteCount })

  it('prefers the right edge', () => {
    expect(placeStaffPanel(panel, 1000, [lane(400)], corner)).toEqual({
      x: 788,
      y: 12,
      isFree: true,
    })
  })

  it('goes to the left, below the legend, if the right is taken', () => {
    expect(placeStaffPanel(panel, 1000, [lane(300), lane(700), lane(900)], corner)).toEqual({
      x: 48,
      y: 132,
      isFree: true,
    })
  })

  it('finds a gap in the middle', () => {
    const { x, isFree } = placeStaffPanel(panel, 1000, [lane(100), lane(250), lane(700), lane(900)])
    expect(isFree).toBe(true)
    expect(x).toBeGreaterThan(270)
    expect(x + panel.width).toBeLessThan(700)
  })

  it('covers as few notes as possible if there is no free place', () => {
    const lanes = Array.from({ length: 10 }, (_, i) => lane(i * 100, i > 7 ? 1 : 50))
    expect(placeStaffPanel(panel, 1000, lanes)).toEqual({ x: 788, y: 12, isFree: false })
  })
})
