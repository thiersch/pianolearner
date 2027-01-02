import { getFingerKey } from '@/features/fingering/key'
import type { Finger, FingerOverrides } from '@/features/fingering/types'
import type { Song } from '@/types'

/** For songs in which the hands keep their position: one finger per key, for each track. */
const POSITIONS: Record<string, Array<Record<number, Finger>>> = {
  'when-the-saints-go-marching-in.mid': [
    { 67: 1, 69: 2, 71: 3, 72: 4, 74: 5 },
    { 54: 5, 55: 5, 59: 3, 60: 2, 62: 1, 64: 1, 65: 1 },
  ],
}

/** The fingering of a built-in song, if it's known. Otherwise it is computed. */
export function getSongFingering(id: string, { notes }: Pick<Song, 'notes'>) {
  const positions = POSITIONS[id]
  if (!positions) return undefined
  const fingering: FingerOverrides = {}
  for (const note of notes) {
    const finger = positions[note.track]?.[note.midiNote]
    if (finger) fingering[getFingerKey(note)] = finger
  }
  return fingering
}
