import { line, roundRect } from '@/features/drawing'
import {
  drawPianoRoll,
  getPianoRollMeasurements,
  handlePianoRollMousePress,
  PianoRollMeasurements,
} from '@/features/drawing/piano'
import { FINGER_COLORS, getFingerTextColor } from '@/features/fingering'
import { getKey, getNoteLabel, isBlack, transposeMidi } from '@/features/theory'
import type { SongMeasure, SongNote } from '@/types'
import { clamp } from '@/utils'
import midiState from '../midi'
import { getRelativePointerCoordinates } from '../pointer'
import { GivenState } from './canvas-renderer'
import { HAND_COLORS } from './handColors'
import { renderStaffPanel } from './staff-panel'
import {
  CanvasItem,
  getFontSize,
  getItemsInView,
  getOptimalFontSize,
  getSongRange,
  isPlayedByApp,
  Viewport,
} from './utils'

const TEXT_FONT = 'monospace'
const colors = {
  measure: 'rgba(255,255,255,0.06)',
  octaveLine: 'rgba(255,255,255,0.035)',
  rangeSelectionFill: '#8b5cf6',
}

/**
 *
 */
function getActiveNotes(state: State, inViewNotes: SongNote[]): Map<number, string> {
  const activeNotes = new Map<number, string>()
  for (let midiNote of midiState.getPressedNotes().keys()) {
    activeNotes.set(midiNote, 'grey')
  }
  for (let note of inViewNotes) {
    if (isPlayingNote(state, note)) {
      const transposed = getTransposedMidi(state, note)
      if (!isPlayedByApp(state, note)) {
        activeNotes.set(transposed, getNoteColor(state, note))
      } else if (!activeNotes.has(transposed)) {
        activeNotes.set(transposed, 'grey')
      }
    }
  }
  return activeNotes
}

function isPlayingNote(state: State, note: SongNote) {
  const itemPos = getItemStartEnd(note, state)
  const noteLen = note.duration * state.pps
  const offset = itemPos.start - state.height
  const clamped = clamp(offset / noteLen, { min: 0, max: 1 })
  return 0 < clamped && clamped < 1
}

function getViewport(state: Readonly<GivenState>): Viewport {
  return {
    start: state.time * state.pps + state.height,
    end: state.time * state.pps,
  }
}

type State = GivenState & {
  viewport: Viewport
  pianoMeasurements: PianoRollMeasurements
  pianoTopY: number
  pianoHeight: number
  noteHitY: number
  redFeltHeight: number
  greyBarHeight: number
}

function deriveState(state: GivenState): State {
  let items = state.constrictView ? state.items : undefined
  const notes: SongNote[] = items
    ? (items.filter((i) => i.type === 'note') as SongNote[])
    : ([{ midiNote: 21 }, { midiNote: 108 }] as SongNote[])

  let minNotes = 36
  if (state.windowWidth > state.height) {
    if (state.windowWidth > 800) {
      minNotes = 88
    } else if (state.windowWidth > 600) {
      minNotes = 72
    } else if (state.windowWidth > 500) {
      minNotes = 60
    } else if (state.windowWidth > 400) {
      minNotes = 40
    } else if (state.windowWidth > 300) {
      minNotes = 32
    }
  }

  const { startNote, endNote } = getSongRange({ notes }, minNotes, state.transpose)
  const pianoMeasurements = getPianoRollMeasurements(state.windowWidth, { startNote, endNote })
  const { whiteHeight } = pianoMeasurements
  const pianoTopY = state.height - whiteHeight - 5
  const pianoHeight = whiteHeight + 5
  const greyBarHeight = Math.max(Math.floor(whiteHeight / 30), 6)
  const redFeltHeight = greyBarHeight - 2

  lastState = {
    ...state,
    pianoMeasurements: getPianoRollMeasurements(state.windowWidth, { startNote, endNote }),
    viewport: getViewport(state),
    pianoTopY,
    greyBarHeight,
    redFeltHeight,
    noteHitY: pianoTopY - greyBarHeight - redFeltHeight,
    pianoHeight,
  }
  return lastState
}

function getFallingNoteItemsInView<T>(state: State): CanvasItem[] {
  let startPred = (item: CanvasItem) => getItemStartEnd(item, state).end <= state.height
  let endPred = (item: CanvasItem) => getItemStartEnd(item, state).start < 0
  return getItemsInView(state, startPred, endPred)
}

export function renderFallingVis(givenState: GivenState): void {
  const state: State = deriveState(givenState)
  state.ctx.fillStyle = '#0f1014' // background color
  state.ctx.fillRect(0, 0, state.windowWidth, state.height)

  const items = getFallingNoteItemsInView(state)

  renderOctaveRuler(state)

  for (let i of items) {
    if (i.type === 'measure') {
      renderMeasure(i, state)
    }
  }

  for (let i of items) {
    if (i.type === 'note') {
      renderFallingNote(i, state)
    }
  }

  renderStaffPanel(state, (note) => getNoteColor(state, note))

  // On top of the notes, since the arrows cross other lanes.
  for (let i of items) {
    if (i.type === 'note') {
      renderHandShift(i, state)
    }
  }

  if (state.selectedRange) {
    renderRange(state)
  }

  // Render piano pieces
  renderRedFelt(state)
  renderGreyBar(state)

  handlePianoRollMousePress(
    state.pianoMeasurements,
    state.pianoTopY,
    getRelativePointerCoordinates(state.canvasRect.left, state.canvasRect.top),
  )
  drawPianoRoll(
    state.ctx,
    state.pianoMeasurements,
    state.pianoTopY,
    getActiveNotes(state, items.filter((i) => i.type === 'note') as any),
  )
  renderKeyboardFingers(state, items)
}

// How long before a note the finger shows up on its key.
const FINGER_PREVIEW_SECONDS = 0.75

/** Shows on the keyboard which finger plays the current and the next keys. */
function renderKeyboardFingers(state: State, items: CanvasItem[]) {
  if (state.fingering === 'off') {
    return
  }
  const { ctx, pianoMeasurements, pianoTopY } = state
  const { lanes, whiteHeight, blackHeight } = pianoMeasurements
  const seen = new Set<number>()
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  // Items are sorted by time, so the first note on a key is the one that matters.
  for (const item of items) {
    if (item.type !== 'note' || item.time - state.time > FINGER_PREVIEW_SECONDS) {
      continue
    }
    const assignment = state.fingers.get(item)
    const midiNote = getTransposedMidi(state, item)
    const lane = lanes[midiNote]
    const isOver = item.time + item.duration < state.time
    if (!assignment || !lane || isOver || seen.has(midiNote) || isPlayedByApp(state, item)) {
      continue
    }
    seen.add(midiNote)
    const { hand, finger } = assignment
    const isColored = state.fingering === 'colors'
    const keyWidth = isBlack(midiNote)
      ? lane.width
      : lane.width - pianoMeasurements.whiteNoteSeparation
    const radius = Math.min(isBlack(midiNote) ? keyWidth * 0.55 : keyWidth * 0.42, 18)
    const x = lane.left + keyWidth / 2
    const y = pianoTopY + (isBlack(midiNote) ? blackHeight * 0.78 : whiteHeight * 0.76)
    ctx.globalAlpha = item.time <= state.time ? 1 : 0.75
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = isColored ? FINGER_COLORS[hand][finger] : '#ffffff'
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = isColored ? '#ffffff' : '#111111'
    ctx.stroke()
    ctx.fillStyle = isColored ? getFingerTextColor(hand) : '#111111'
    ctx.font = `bold ${Math.round(radius * 1.5)}px Arial`
    ctx.fillText(String(state.getFingerNumber(finger)), x, y + 1)
  }
  ctx.restore()
}

function getNoteColor(state: State, note: SongNote): string {
  const assignment = state.fingers.get(note)
  if (state.fingering === 'colors' && assignment) {
    return FINGER_COLORS[assignment.hand][assignment.finger]
  }
  const hand = state.hands[note.track]?.hand ?? 'both'
  const keyType = isBlack(getTransposedMidi(state, note)) ? 'black' : 'white'

  let color
  if (hand === 'both' || hand === 'right') {
    color = HAND_COLORS.right[keyType]
  } else {
    color = HAND_COLORS.left[keyType]
  }
  return color
}

function renderRedFelt(state: State) {
  const { ctx, windowWidth: width } = state
  const { pianoTopY, redFeltHeight } = state
  const redFeltY = pianoTopY - redFeltHeight

  ctx.save()
  const redFeltColor = '#7f1d2f'
  ctx.fillStyle = redFeltColor
  ctx.fillRect(0, redFeltY, width, redFeltHeight)
  ctx.restore()
}

function renderRange(state: State) {
  const { ctx, windowWidth, noteHitY, pps } = state
  if (!state.selectedRange) {
    return
  }

  // TODO: Skip rendering the range if not even in view.
  const { start, end } = state.selectedRange
  ctx.save()
  const duration = end - start
  const canvasX = 0
  const canvasY =
    getItemStartEnd({ type: 'note', time: start, duration } as CanvasItem, state).start -
    (state.height - noteHitY)
  const height = duration * pps
  ctx.fillStyle = colors.rangeSelectionFill
  ctx.globalAlpha = 0.5
  const lineWidth = Math.floor(windowWidth / 120)
  const lineHeight = Math.floor(lineWidth / 4)
  ctx.fillRect(0, canvasY, windowWidth, lineHeight)
  ctx.fillRect(canvasX, canvasY - height, lineWidth, height)
  ctx.fillRect(0, canvasY - height - lineHeight, windowWidth, lineHeight)
  ctx.restore()
}

function renderGreyBar(state: State) {
  const { pianoTopY, redFeltHeight, greyBarHeight, ctx } = state

  ctx.save()
  ctx.fillStyle = '#1b1d25'
  ctx.strokeStyle = '#0c0d12'
  const greyBarY = pianoTopY - redFeltHeight - greyBarHeight
  ctx.fillRect(0, greyBarY + 0.2, state.windowWidth, greyBarHeight)
  ctx.strokeRect(0, greyBarY, state.windowWidth, greyBarHeight)
  ctx.restore()
}

function renderOctaveRuler(state: State) {
  const { ctx } = state
  ctx.save()
  ctx.lineWidth = 2
  for (let [midiNote, { left }] of Object.entries(state.pianoMeasurements.lanes)) {
    const key = getKey(+midiNote)
    if (key === 'C') {
      ctx.strokeStyle = colors.octaveLine
      line(ctx, left - 2, 0, left, state.height)
    }
    if (key === 'F') {
      ctx.strokeStyle = colors.measure
      line(ctx, left - 2, 0, left, state.height)
    }
  }
  ctx.restore()
}

export function renderFallingNote(note: SongNote, state: State): void {
  const transposed = getTransposedMidi(state, note)
  if (!(transposed in state.pianoMeasurements.lanes)) {
    return
  }

  const { ctx, pps, noteLabels } = state
  const lane = state.pianoMeasurements.lanes[transposed]
  const posY = getItemStartEnd(note, state).end - (state.height - state.noteHitY)
  const posX = Math.floor(lane.left + 1)
  const width = lane.width - 2
  const color = getNoteColor(state, note)
  const actualLength = note.duration * pps
  // TODO: the renderingt height is wonky since it relies on browser canvas-only things.
  const minLengthToDisplayLetter = getFontSize(ctx, '', (width * 2) / 3).height + 15
  const assignment = state.fingering === 'off' ? undefined : state.fingers.get(note)
  const textColor =
    assignment && state.fingering === 'colors' ? getFingerTextColor(assignment.hand) : 'white'
  const fingerPx = Math.min(Math.floor(width * 1.1), 20)
  const minLength = Math.max(minLengthToDisplayLetter, assignment ? fingerPx + 4 : 0)
  const length = Math.floor(Math.max(actualLength, minLength))

  ctx.save()
  ctx.globalAlpha = isPlayedByApp(state, note) ? 0.3 : 1
  ctx.fillStyle = color
  ctx.strokeStyle = 'rgb(40,40,40)'
  roundRect(ctx, posX, posY, width, length)

  // The finger sits at the front end of the note. The label goes above it, if there is room.
  let labelOffset = 4
  if (assignment) {
    ctx.fillStyle = textColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `bold ${fingerPx}px Arial`
    ctx.fillText(
      String(state.getFingerNumber(assignment.finger)),
      posX + width / 2,
      posY + length - 4,
    )
    ctx.textAlign = 'start'
    labelOffset += fingerPx
  }

  if (noteLabels !== 'none' && (!assignment || length >= labelOffset + width)) {
    ctx.fillStyle = textColor
    ctx.strokeStyle = 'black'
    ctx.textBaseline = 'bottom'
    const noteText = getNoteLabel(transposed, noteLabels, state.language, state.keySignature)
    const padding = 1
    const maxWidth = width - padding * 2
    const { fontPx, measuredWidth: textWidth } = getOptimalFontSize(
      ctx,
      noteText,
      TEXT_FONT,
      maxWidth,
    )
    ctx.font = `${fontPx}px ${TEXT_FONT}`
    ctx.fillText(noteText, posX + width / 2 - textWidth / 2, posY + length - labelOffset)
  }

  ctx.restore()
}

/** An arrow from the previous key of a finger to its next one, with the number of keys. */
function renderHandShift(note: SongNote, state: State): void {
  const shift = state.handShifts.get(note)
  const assignment = state.fingers.get(note)
  const { lanes } = state.pianoMeasurements
  const toLane = lanes[getTransposedMidi(state, note)]
  if (!shift || !assignment || !toLane) {
    return
  }

  const { ctx } = state
  const isColored = state.fingering === 'colors'
  const color = isColored ? FINGER_COLORS[assignment.hand][assignment.finger] : '#ffffff'
  const radius = clamp(toLane.width * 0.5, { min: 7, max: 11 })
  const toX = toLane.left + toLane.width / 2
  const direction = Math.sign(getTransposedMidi(state, note) - shift.fromMidi)
  const headLength = radius * 0.8
  // The previous key can be estimated and off screen. Then the arrow starts at the edge.
  const fromLane = lanes[shift.fromMidi]
  const originX = fromLane
    ? fromLane.left + fromLane.width / 2
    : direction > 0
      ? radius
      : state.windowWidth - radius
  // Leave room for the arrowhead between keys that are close together.
  const distance = Math.max(Math.abs(toX - originX), radius + headLength + 5)
  const fromX = toX - direction * distance
  // Just below the front end of the note, so that it arrives right before the note does.
  const y = getItemStartEnd(note, state).start - (state.height - state.noteHitY) + radius + 2

  ctx.save()
  ctx.globalAlpha = isPlayedByApp(state, note) ? 0.3 : 1
  ctx.lineJoin = 'round'
  // The dark outline keeps the arrow readable on top of notes with the same color.
  for (const [style, outline] of [
    ['#0f1014', 4],
    [color, 0],
  ] as const) {
    ctx.strokeStyle = ctx.fillStyle = style
    ctx.lineWidth = 3 + outline
    ctx.beginPath()
    ctx.moveTo(fromX, y)
    ctx.lineTo(toX - direction * headLength, y)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(toX, y)
    ctx.lineTo(toX - direction * headLength, y - headLength)
    ctx.lineTo(toX - direction * headLength, y + headLength)
    ctx.closePath()
    ctx.fill()
    if (outline) {
      ctx.lineWidth = outline
      ctx.stroke()
    }

    ctx.beginPath()
    ctx.arc(fromX, y, radius + outline / 2, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.fillStyle = isColored ? getFingerTextColor(assignment.hand) : '#111111'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold ${Math.round(radius * 1.4)}px Arial`
  ctx.fillText(String(shift.keys), fromX, y + 1, radius * 1.8)
  ctx.restore()
}

function getTransposedMidi(state: GivenState, note: SongNote) {
  return transposeMidi(note.midiNote, state.transpose)
}

function renderMeasure(measure: SongMeasure, state: State): void {
  const { ctx, windowWidth: width } = state
  ctx.save()
  const posY = getItemStartEnd(measure, state).start - (state.height - state.noteHitY)

  ctx.strokeStyle = ctx.fillStyle = colors.measure
  ctx.lineWidth = 2
  line(ctx, 0, posY, width, posY)
  ctx.strokeStyle = 'rgb(130,130,130)'
  ctx.fillStyle = 'rgb(130,130,130)'
  ctx.font = `16px ${TEXT_FONT}`
  ctx.fillText(measure.number.toString(), width / 100, Math.floor(posY - 5))
  ctx.restore()
}

function getItemStartEnd(item: CanvasItem, state: State): { start: number; end: number } {
  const start = state.viewport.start - item.time * state.pps
  const duration = item.type === 'note' ? item.duration : 100
  const end = start - duration * state.pps
  return { start, end }
}

// TODO figure out a less shit way of sharing measurements
// for hit detection. most of the state is irrelevant to the rest of the world.
let lastState: State | null = null
export function intersectsWithPiano(y: number): boolean {
  if (!lastState) return false
  return y >= lastState.pianoTopY
}
