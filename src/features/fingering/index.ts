import type { Hand, HandSettings, Song, SongNote } from '../../types'
import { inferFingering } from './infer'
import { getFingerKey } from './key'
import type { FingerMap, FingerOverrides, HandFinger } from './types'

export * from './colors'
export { FingerLegend } from './FingerLegend'
export * from './types'
export * from './numbering'
export { getFingerKey } from './key'
export { inferFingering } from './infer'
export { getHandShifts, type HandShift } from './shifts'

/** Fingers for every note that belongs to the left or right hand. */
export function getFingerMap(
  song: Pick<Song, 'notes' | 'fingering'>,
  hands: HandSettings,
  transpose = 0,
  overrides: FingerOverrides = {},
): FingerMap {
  const map: FingerMap = new Map()
  for (const hand of ['left', 'right'] as const) {
    const notes = song.notes.filter((note) => hands[note.track]?.hand === hand)
    const fingers = inferFingering(notes, hand, transpose, (n) => {
      const key = getFingerKey(n)
      return overrides[key] ?? song.fingering?.[key]
    })
    for (const [note, finger] of fingers) {
      map.set(note, { hand, finger, isManual: getFingerKey(note) in overrides })
    }
  }
  return map
}

/** The chosen fingers which belong to the active hands. None means that every finger plays. */
export function getActivePracticeFingers(
  practiceFingers: HandFinger[] | undefined,
  hand: Hand,
): HandFinger[] {
  return (practiceFingers ?? []).filter((key) => hand === 'both' || key.startsWith(hand))
}

/** The notes to play when practicing certain fingers, or null if all notes are to be played. */
export function getPracticeNotes(
  fingers: FingerMap,
  practiceFingers: HandFinger[],
): Set<SongNote> | null {
  if (practiceFingers.length === 0) {
    return null
  }
  const notes = new Set<SongNote>()
  for (const [note, { hand, finger }] of fingers) {
    if (practiceFingers.includes(`${hand}-${finger}`)) {
      notes.add(note)
    }
  }
  return notes
}
