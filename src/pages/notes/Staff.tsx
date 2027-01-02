import { Canvas } from '@/components'
import {
  drawFClef,
  drawGClef,
  drawLedgerLines,
  drawMusicNote,
  drawStaffConnectingLine,
  drawStaffLines,
  drawSymbol,
  getNoteY,
  STAFF_FIVE_LINES_HEIGHT,
  STAFF_SPACE,
} from '@/features/drawing'
import { useTexts } from '@/features/i18n'
import { CLEF_RANGE, type ReadingNote, type Round } from '@/features/reading'
import { glyphs, isBlack } from '@/features/theory'
import type { Clef } from '@/types'

/** Above and below the staves, with room for a note on a ledger line. */
const MARGIN = 50
const STAFF_GAP = 90
const MAX_WIDTH = 360
const WRONG_COLOR = '#dc2626'

const getHeight = (clefs: Clef[]) =>
  2 * MARGIN + clefs.length * STAFF_FIVE_LINES_HEIGHT + (clefs.length - 1) * STAFF_GAP

/** Shows the note to play and, after a mistake, the one that was played instead. */
export function Staff({ round }: { round: Round }) {
  const texts = useTexts()
  const { clefs } = round.level
  return (
    <div
      role="img"
      aria-label={texts.notes.staff}
      className="mx-auto w-full"
      style={{ height: getHeight(clefs), maxWidth: MAX_WIDTH }}
    >
      <Canvas render={(ctx, { width, height }) => render(ctx, width, height, round)} />
    </div>
  )
}

function render(ctx: CanvasRenderingContext2D, width: number, height: number, round: Round) {
  const { note, wrongKey, level } = round
  const getTop = (clef: Clef) =>
    MARGIN + level.clefs.indexOf(clef) * (STAFF_FIVE_LINES_HEIGHT + STAFF_GAP)
  ctx.clearRect(0, 0, width, height)
  ctx.strokeStyle = 'black'
  for (const clef of level.clefs) {
    const top = getTop(clef)
    drawStaffLines(ctx, 1, top, width)
    if (clef === 'treble') drawGClef(ctx, STAFF_SPACE, top)
    else drawFClef(ctx, STAFF_SPACE, top)
  }
  drawStaffConnectingLine(ctx, 1, MARGIN - 1, height - MARGIN + 1)

  const x = width * 0.55
  drawNote(ctx, x, getTop(note.clef), note, 'black')

  if (wrongKey === undefined) return
  // On the same staff if possible. Keys that are far away aren't shown.
  const clef = [note.clef, ...level.clefs].find(
    (clef) => CLEF_RANGE[clef].low <= wrongKey && wrongKey <= CLEF_RANGE[clef].high,
  )
  if (!clef) return
  const accidental = isBlack(wrongKey) ? 'sharp' : undefined
  const natural = accidental ? wrongKey - 1 : wrongKey
  drawNote(ctx, x + 80, getTop(clef), { clef, natural, accidental }, WRONG_COLOR)
}

function drawNote(
  ctx: CanvasRenderingContext2D,
  x: number,
  staffTop: number,
  { clef, natural, accidental }: Pick<ReadingNote, 'clef' | 'natural' | 'accidental'>,
  color: string,
) {
  const y = getNoteY(natural, clef, staffTop)
  drawLedgerLines(ctx, x - 17, 40, staffTop, natural, clef)
  drawMusicNote(ctx, x, y, color)
  if (accidental) {
    const symbol = accidental === 'sharp' ? glyphs.accidentalSharp : glyphs.accidentalFlat
    drawSymbol(ctx, symbol, x - 36, y, STAFF_FIVE_LINES_HEIGHT, color)
  }
}
