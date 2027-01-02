import { roundRect } from '@/features/drawing'
import type { PianoRollMeasurements } from '@/features/drawing/piano'
import {
  drawFClef,
  drawGClef,
  drawKeySignature,
  drawLedgerLines,
  drawStaffConnectingLine,
  drawStaffLines,
  drawSymbol,
  getAccidentalSymbol,
  STAFF_FIVE_LINES_HEIGHT,
  STAFF_SPACE,
} from '@/features/drawing/sheet'
import { getKeyDetails, glyphs } from '@/features/theory'
import type { Clef, SongNote } from '@/types'
import { clamp } from '@/utils'
import type { GivenState } from './canvas-renderer'
import {
  getStaffPosition,
  placeStaffPanel,
  type Lane,
  type StaffContent,
  type StaffNote,
} from './staff-layout'
import { isPlayedByApp } from './utils'

/** Smaller notes can't be read, so there is no staff then. E.g. on a phone held sideways. */
const MIN_SCALE = 0.38
const COLUMN_WIDTH = 60
/** From the best one to the smallest one. The first that covers no notes is used. */
const SIZES = [
  { columnCount: 5, maxScale: 0.7 },
  { columnCount: 4, maxScale: 0.7 },
  { columnCount: 4, maxScale: 0.55 },
  { columnCount: 3, maxScale: 0.5 },
]
const CLEF_X = 12
const SIGNATURE_X = 76
const NOTEHEAD_WIDTH = 24
/** The size of the finger legend at the top left, including its margin. */
const LEGEND = { width: 300, height: 122 }

const INK = '#d6d4de'
const BACKGROUND = '#1b1a22'
const HIGHLIGHT = 'rgba(139,92,246,0.35)'

type PanelState = GivenState & { pianoMeasurements: PianoRollMeasurements; noteHitY: number }
type Panel = {
  x: number
  y: number
  scale: number
  width: number
  columnCount: number
  isFree: boolean
}

let cache: { key: unknown[]; panel: Panel | null } | undefined

/** Stays the same during a song, so that the staff doesn't jump around. */
function getPanel(state: PanelState, staff: StaffContent): Panel | null {
  const { windowWidth, noteHitY, hasLegend, displayKeySignature } = state
  const key = [staff, windowWidth, noteHitY, hasLegend, displayKeySignature]
  if (!cache || key.some((value, i) => value !== cache!.key[i])) {
    cache = { key, panel: computePanel(state, staff) }
  }
  return cache.panel
}

function computePanel(state: PanelState, staff: StaffContent): Panel | null {
  const { windowWidth, noteHitY, hasLegend, pianoMeasurements } = state
  const counts = new Map<number, number>()
  for (const { notes } of staff.columns) {
    for (const { midiNote } of notes) counts.set(midiNote, (counts.get(midiNote) ?? 0) + 1)
  }
  const lanes: Lane[] = [...counts].flatMap(([midiNote, noteCount]) => {
    const lane = pianoMeasurements.lanes[midiNote]
    return lane ? [{ left: lane.left, width: lane.width, noteCount }] : []
  })
  // Close to the keys, the notes matter more than the staff.
  const maxHeight = noteHitY * 0.85 - (hasLegend ? LEGEND.height + 24 : 12)
  const panels = SIZES.flatMap(({ columnCount, maxScale }) => {
    const width = getNotesX(state) + columnCount * COLUMN_WIDTH
    const scale = Math.min(maxScale, maxHeight / staff.height, (windowWidth * 0.9) / width)
    if (scale < MIN_SCALE) return []
    const size = { width: width * scale, height: staff.height * scale }
    const place = placeStaffPanel(size, windowWidth, lanes, hasLegend ? LEGEND : undefined)
    return [{ ...place, scale, width, columnCount }]
  })
  const free = panels.find((panel) => panel.isFree)
  if (free || panels.length === 0) return free ?? null
  // On a phone there would be little left of the falling notes.
  return panels[0].width * panels[0].scale > windowWidth / 2 ? null : panels[0]
}

function getNotesX({ displayKeySignature }: GivenState) {
  const count = displayKeySignature ? getKeyDetails(displayKeySignature).notes.length : 0
  return SIGNATURE_X + count * STAFF_SPACE + 8
}

/** A small staff with the notes to play now and the next ones, in the colors of the falling notes. */
export function renderStaffPanel(state: PanelState, getColor: (note: SongNote) => string): void {
  const { ctx, staff, displayKeySignature } = state
  const panel = staff && getPanel(state, staff)
  if (!panel) return
  const { width } = panel
  const { columns, staffTops, height } = staff
  const tops = Object.entries(staffTops) as Array<[Clef, number]>

  ctx.save()
  ctx.translate(panel.x, panel.y)
  ctx.scale(panel.scale, panel.scale)
  ctx.textAlign = 'start'
  ctx.textBaseline = 'alphabetic'

  ctx.globalAlpha = panel.isFree ? 1 : 0.8
  ctx.fillStyle = BACKGROUND
  ctx.strokeStyle = '#34323f'
  roundRect(ctx, 0, 0, width, height)
  ctx.globalAlpha = 1

  const notesX = getNotesX(state)
  const playX = notesX + COLUMN_WIDTH / 2
  ctx.fillStyle = HIGHLIGHT
  ctx.strokeStyle = 'transparent'
  roundRect(ctx, notesX - 2, 6, COLUMN_WIDTH + 4, height - 12)

  ctx.strokeStyle = ctx.fillStyle = INK
  for (const [clef, top] of tops) {
    drawStaffLines(ctx, CLEF_X, top, width - 8)
    if (clef === 'treble') drawGClef(ctx, CLEF_X + 4, top, INK)
    else drawFClef(ctx, CLEF_X + 4, top, INK)
    if (displayKeySignature) drawKeySignature(ctx, SIGNATURE_X, top, displayKeySignature, clef)
  }
  const firstTop = tops[0][1]
  const lastBottom = tops[tops.length - 1][1] + STAFF_FIVE_LINES_HEIGHT
  drawStaffConnectingLine(ctx, CLEF_X, firstTop - 1, lastBottom + 1)

  // Notes that were played fade out before they reach the key signature.
  ctx.beginPath()
  ctx.rect(notesX - 10, 0, width - notesX + 2, height)
  ctx.clip()
  const position = getStaffPosition(columns, state.time)
  const last = Math.min(Math.ceil(position) + panel.columnCount, columns.length - 1)
  for (let i = Math.floor(position); i <= last; i++) {
    const { notes, startsMeasure } = columns[i]
    const x = playX + (i - position) * COLUMN_WIDTH
    const alpha = clamp(1 - (position - i) * 1.5, { min: 0, max: 1 })
    if (startsMeasure) {
      ctx.globalAlpha = alpha * 0.6
      ctx.fillStyle = INK
      const barX = x - COLUMN_WIDTH / 2 - 4
      for (const [, top] of tops) ctx.fillRect(barX, top, 2, STAFF_FIVE_LINES_HEIGHT)
    }
    for (const note of notes) {
      ctx.globalAlpha = alpha * (isPlayedByApp(state, note.note) ? 0.3 : 1)
      drawNote(state, note, x, staffTops[note.clef]!, getColor(note.note))
    }
  }
  ctx.restore()
}

function drawNote(state: PanelState, note: StaffNote, x: number, staffTop: number, color: string) {
  const { ctx, keySignature } = state
  const y = staffTop + note.y
  const left = x - NOTEHEAD_WIDTH / 2 + 4 + (note.isShifted ? NOTEHEAD_WIDTH - 2 : 0)
  ctx.strokeStyle = INK
  drawLedgerLines(
    ctx,
    left - 6,
    NOTEHEAD_WIDTH + 12,
    staffTop,
    note.midiNote,
    note.clef,
    keySignature,
  )
  // The light outline keeps the darker colors of the left hand readable.
  ctx.save()
  ctx.font = `${STAFF_FIVE_LINES_HEIGHT}px Leland`
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#ffffff'
  ctx.strokeText(glyphs.noteheadBlack, left, y)
  ctx.restore()
  drawSymbol(ctx, glyphs.noteheadBlack, left, y, STAFF_FIVE_LINES_HEIGHT, color)
  const accidental = getAccidentalSymbol(note.key)
  if (accidental) {
    const accidentalX = x - NOTEHEAD_WIDTH / 2 - 18 - (note.isAccidentalShifted ? 16 : 0)
    drawSymbol(ctx, accidental, accidentalX, y, STAFF_FIVE_LINES_HEIGHT * 0.85, INK)
  }
}
