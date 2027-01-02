import { getNoteY, PIXELS_PER_ROW, STAFF_FIVE_LINES_HEIGHT } from '@/features/drawing/sheet'
import { CHORD_WINDOW } from '@/features/fingering/infer'
import { getKey, transposeMidi, type KEY_SIGNATURE } from '@/features/theory'
import type { Clef, SongMeasure, SongNote } from '@/types'
import { clamp } from '@/utils'

/** All sizes are those of `drawing/sheet.ts`. The whole panel is scaled down when drawing it. */
export type StaffNote = {
  note: SongNote
  /** After transposing. */
  midiNote: number
  clef: Clef
  /** From the top line of the staff. */
  y: number
  /** With the accidental, if it needs one. E.g. F# or F♮ */
  key: string
  /** Right next to another note of the chord, so its head moves to the side. */
  isShifted: boolean
  /** The accidental is close to another one and moves further to the left. */
  isAccidentalShifted: boolean
}

/** Notes that start together. */
export type StaffColumn = { time: number; notes: StaffNote[]; startsMeasure: boolean }

export type StaffContent = {
  columns: StaffColumn[]
  /** The top line of each staff that has notes. */
  staffTops: Partial<Record<Clef, number>>
  height: number
}

const PADDING = 12
// Room for the clefs, and for notes on ledger lines if there are any.
const MIN_BOUNDS: Record<Clef, { top: number; bottom: number }> = {
  treble: { top: -30, bottom: STAFF_FIVE_LINES_HEIGHT + 32 },
  bass: { top: -10, bottom: STAFF_FIVE_LINES_HEIGHT + 10 },
}
// Between the staves, notes further away than this (below the second ledger line) change the staff.
const MAX_ROWS_TOWARDS_OTHER_STAFF = 5
const NOTE_RADIUS = 10

function getClef(midiNote: number, hand: 'left' | 'right', keySignature: KEY_SIGNATURE): Clef {
  if (hand === 'right') {
    const below = getNoteY(midiNote, 'treble', 0, keySignature) - STAFF_FIVE_LINES_HEIGHT
    return below / PIXELS_PER_ROW > MAX_ROWS_TOWARDS_OTHER_STAFF ? 'bass' : 'treble'
  }
  const above = -getNoteY(midiNote, 'bass', 0, keySignature)
  return above / PIXELS_PER_ROW > MAX_ROWS_TOWARDS_OTHER_STAFF ? 'treble' : 'bass'
}

/** Everything about the staff that stays the same during a song. */
export function getStaffContent(
  items: Array<SongNote | SongMeasure>,
  /** Undefined for notes that aren't shown. */
  getHand: (note: SongNote) => 'left' | 'right' | undefined,
  transpose: number,
  keySignature: KEY_SIGNATURE,
): StaffContent | null {
  const columns: StaffColumn[] = []
  for (const item of items) {
    const hand = item.type === 'note' && getHand(item)
    if (item.type !== 'note' || !hand) continue
    const midiNote = transposeMidi(item.midiNote, transpose)
    const clef = getClef(midiNote, hand, keySignature)
    let column = columns.at(-1)
    if (!column || item.time - column.time > CHORD_WINDOW) {
      column = { time: item.time, notes: [], startsMeasure: false }
      columns.push(column)
    }
    column.notes.push({
      note: item,
      midiNote,
      clef,
      y: getNoteY(midiNote, clef, 0, keySignature),
      key: getKey(midiNote, keySignature),
      isShifted: false,
      isAccidentalShifted: false,
    })
  }
  if (columns.length === 0) return null

  columns.forEach(avoidCollisions)
  markMeasures(columns, items)

  const staffTops: StaffContent['staffTops'] = {}
  let height = PADDING
  for (const clef of ['treble', 'bass'] as const) {
    const ys = columns.flatMap(({ notes }) => notes.filter((n) => n.clef === clef).map((n) => n.y))
    if (ys.length === 0) continue
    const top = ys.reduce((a, y) => Math.min(a, y - NOTE_RADIUS), MIN_BOUNDS[clef].top)
    const bottom = ys.reduce((a, y) => Math.max(a, y + NOTE_RADIUS), MIN_BOUNDS[clef].bottom)
    staffTops[clef] = height - top
    height += bottom - top
  }
  return { columns, staffTops, height: height + PADDING }
}

function avoidCollisions({ notes }: StaffColumn) {
  for (const clef of ['treble', 'bass'] as const) {
    // From the lowest to the highest note.
    const staff = notes.filter((n) => n.clef === clef).sort((a, b) => b.y - a.y)
    let accidental: StaffNote | undefined
    staff.forEach((note, i) => {
      const below = staff[i - 1]
      const rows = below ? (below.y - note.y) / PIXELS_PER_ROW : Infinity
      note.isShifted = rows <= 1 && below.midiNote !== note.midiNote && !below.isShifted
      if (note.key.length > 1) {
        const isClose = !!accidental && accidental.y - note.y < 6 * PIXELS_PER_ROW
        note.isAccidentalShifted = isClose && !accidental!.isAccidentalShifted
        accidental = note
      }
    })
  }
}

function markMeasures(columns: StaffColumn[], items: Array<SongNote | SongMeasure>) {
  const starts = items.filter((item) => item.type === 'measure').map((item) => item.time)
  let next = 0
  columns.forEach((column, i) => {
    const first = next
    while (next < starts.length && starts[next] <= column.time + CHORD_WINDOW) next++
    column.startsMeasure = i > 0 && next > first
  })
}

// The notes stay where they are while they are played, and move on shortly before the next ones.
const SLIDE_SECONDS = 0.25

/** The index of the column to play. In between while moving on to the next one. */
export function getStaffPosition(columns: StaffColumn[], time: number): number {
  let low = 0
  let high = columns.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (columns[middle].time <= time) low = middle + 1
    else high = middle
  }
  const index = low - 1
  if (index < 0) return 0
  const next = columns[index + 1]
  if (!next) return index
  const slide = Math.min(SLIDE_SECONDS, next.time - columns[index].time)
  return index + clamp(1 - (next.time - time) / slide, { min: 0, max: 1 })
}

export type Lane = { left: number; width: number; noteCount: number }
type Box = { width: number; height: number }

const EDGE = 12
/** The measure numbers are at the left edge. */
const LEFT_EDGE = 48
const LANE_GAP = 8
const STEP = 4

/**
 * Finds the place for the panel where it covers the fewest notes, at the edge if possible.
 * `corner` is the area at the top left that is already taken.
 */
export function placeStaffPanel(
  panel: Box,
  windowWidth: number,
  lanes: Lane[],
  corner?: Box,
): { x: number; y: number; isFree: boolean } {
  const right = Math.max(windowWidth - EDGE - panel.width, 0)
  let best = { x: right, covered: Infinity, distance: 0 }
  for (let x = right; x >= Math.min(LEFT_EDGE, right); x -= STEP) {
    // Further down, the covered notes are closer to being played.
    const weight = corner && x < corner.width + EDGE ? 2 : 1
    const covered = lanes
      .filter(
        (lane) => lane.left < x + panel.width + LANE_GAP && x - LANE_GAP < lane.left + lane.width,
      )
      .reduce((sum, lane) => sum + lane.noteCount * weight, 0)
    const distance = Math.min(right - x, x - LEFT_EDGE)
    if (covered < best.covered || (covered === best.covered && distance < best.distance)) {
      best = { x, covered, distance }
    }
  }
  const isBelowCorner = !!corner && best.x < corner.width + EDGE
  return {
    x: best.x,
    y: isBelowCorner ? corner.height + EDGE : EDGE,
    isFree: best.covered === 0,
  }
}
