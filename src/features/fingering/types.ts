import type { SongNote } from '@/types'

/** 1 = thumb … 5 = little finger, for both hands. */
export type Finger = 1 | 2 | 3 | 4 | 5
export type FingeringMode = 'off' | 'numbers' | 'colors'
export type FingerAssignment = { hand: 'left' | 'right'; finger: Finger; isManual: boolean }
export type FingerMap = Map<SongNote, FingerAssignment>
/** Manual corrections, keyed by getFingerKey(note). */
export type FingerOverrides = { [noteKey: string]: Finger }
