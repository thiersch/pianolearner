import type { HandSettings, Song, SongNote } from '../../types'
import { inferFingering } from './infer'
import type { FingerMap, FingerOverrides } from './types'

export * from './colors'
export { FingerLegend } from './FingerLegend'
export * from './types'
export { inferFingering } from './infer'

export function getFingerKey(note: SongNote): string {
  return `${note.track}:${note.midiNote}:${Math.round(note.time * 1000)}`
}

/** Fingers for every note that belongs to the left or right hand. */
export function getFingerMap(
  song: Pick<Song, 'notes'>,
  hands: HandSettings,
  transpose = 0,
  overrides: FingerOverrides = {},
): FingerMap {
  const map: FingerMap = new Map()
  for (const hand of ['left', 'right'] as const) {
    const notes = song.notes.filter((note) => hands[note.track]?.hand === hand)
    const fingers = inferFingering(notes, hand, transpose, (n) => overrides[getFingerKey(n)])
    for (const [note, finger] of fingers) {
      map.set(note, { hand, finger, isManual: getFingerKey(note) in overrides })
    }
  }
  return map
}
