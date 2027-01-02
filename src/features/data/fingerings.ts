import { getFingerKey } from '@/features/fingering/key'
import type { Finger, FingerOverrides } from '@/features/fingering/types'
import type { Song } from '@/types'

/** One finger per key. */
type Position = Record<number, Finger>
/** The position of a hand from each measure on. */
type Positions = Record<number, Position>

// Frère Jacques
const JACQUES_RIGHT: Position[] = [
  { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 },
  { 60: 1, 64: 2, 65: 3, 67: 4, 69: 5 },
  { 55: 1, 60: 4 },
]
const JACQUES_LEFT: Position[] = [
  { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1 },
  { 48: 5, 52: 4, 53: 3, 55: 2, 57: 1 },
  { 43: 5, 48: 2 },
]

// Hejo, spann den Wagen an
const HEJO_RIGHT: Position[] = [
  { 59: 1, 62: 3, 64: 4 },
  { 64: 1, 66: 2, 67: 3, 69: 4, 71: 5 },
]
const HEJO_LEFT: Position[] = [
  { 47: 5, 50: 3, 52: 2 },
  { 52: 5, 54: 4, 55: 3, 57: 2, 59: 1 },
]

/** The thumb takes the G or the A. */
const LEFT_C: Position = { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1, 57: 1 }

const RIGHT_C: Position = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 }
const DUCKLINGS_HIGH: Position = { 67: 4, 69: 5 }

/** For songs in which the hands rarely move: their positions, for each track. */
const POSITIONS: Record<string, Positions[]> = {
  'when-the-saints-go-marching-in.mid': [
    { 1: { 67: 1, 69: 2, 71: 3, 72: 4, 74: 5 } },
    { 1: { 54: 5, 55: 5, 59: 3, 60: 2, 62: 1, 64: 1, 65: 1 } },
  ],
  'kuckuck.mid': [
    { 1: { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 } },
    { 1: { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1 } },
  ],
  'frere-jacques.mid': [
    {
      1: JACQUES_RIGHT[0],
      5: JACQUES_RIGHT[1],
      7: JACQUES_RIGHT[2],
      11: JACQUES_RIGHT[0],
      15: JACQUES_RIGHT[1],
      17: JACQUES_RIGHT[2],
    },
    { 1: JACQUES_LEFT[0], 13: JACQUES_LEFT[1], 15: JACQUES_LEFT[2] },
  ],
  'hejo-spann-den-wagen-an.mid': [
    {
      1: HEJO_RIGHT[0],
      3: HEJO_RIGHT[1],
      9: HEJO_RIGHT[0],
      11: HEJO_RIGHT[1],
      15: HEJO_RIGHT[0],
      17: HEJO_RIGHT[1],
    },
    {
      1: { 50: 5, 52: 4, 55: 2, 57: 2, 59: 1 },
      7: HEJO_LEFT[0],
      9: HEJO_LEFT[1],
      13: HEJO_LEFT[0],
      15: HEJO_LEFT[1],
      19: HEJO_LEFT[0],
      21: HEJO_LEFT[1],
    },
  ],
  // The right hand moves, its fingers are computed.
  'glory-glory-hallelujah.mid': [{}, { 1: LEFT_C }],
  'coming-round-the-mountain.mid': [{}, { 1: LEFT_C }],
  'aida-triumphal-march.mid': [
    { 1: { 62: 1, 67: 2, 69: 3, 71: 4, 72: 5 } },
    { 1: { 50: 5, 52: 5, 54: 3, 55: 2, 57: 1, 59: 1, 60: 1 } },
  ],
  'mary-had-a-little-lamb.mid': [{ 1: RIGHT_C }, { 1: LEFT_C }],
  'alle-meine-entchen.mid': [
    {
      1: RIGHT_C,
      3: DUCKLINGS_HIGH,
      7: RIGHT_C,
      13: DUCKLINGS_HIGH,
      17: RIGHT_C,
    },
    { 1: LEFT_C },
  ],
  'lightly-row.mid': [{ 1: RIGHT_C }, { 1: LEFT_C }],
  'jingle-bells.mid': [{ 1: RIGHT_C }, { 1: LEFT_C }],
  'largo-new-world.mid': [{ 1: RIGHT_C }, { 1: LEFT_C }],
  'oh-susanna.mid': [{}, { 1: LEFT_C }],
  'amazing-grace.mid': [{}, { 1: { 50: 5, 52: 5, 54: 3, 55: 2, 59: 1, 60: 1 } }],
  'auld-lang-syne.mid': [{}, { 1: { 48: 5, 50: 4, 52: 3, 53: 2, 57: 1, 58: 1 } }],
  'silent-night.mid': [{}, { 1: LEFT_C }],
  'brahms-lullaby.mid': [{}, { 1: LEFT_C }],
  'klein-haeschen.mid': [{}, { 1: { 48: 5, 50: 4, 51: 3, 52: 3, 53: 2, 57: 1, 58: 1 } }],
  'heinrich-der-vogler.mid': [{}, { 1: { ...LEFT_C, 58: 1 } }],
  'bella-ciao.mid': [{}, { 1: { 52: 5, 53: 5, 56: 3, 57: 2, 60: 1, 62: 1 } }],
}

/** The fingering of a built-in song, if it's known. Otherwise it is computed. */
export function getSongFingering(id: string, { notes }: Pick<Song, 'notes'>) {
  const positions = POSITIONS[id]
  if (!positions) return undefined
  const fingering: FingerOverrides = {}
  for (const note of notes) {
    const starts = Object.keys(positions[note.track] ?? {}).map(Number)
    const start = Math.max(...starts.filter((measure) => measure <= note.measure))
    const finger = positions[note.track]?.[start]?.[note.midiNote]
    if (finger) fingering[getFingerKey(note)] = finger
  }
  return fingering
}
