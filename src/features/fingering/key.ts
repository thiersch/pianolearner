import type { SongNote } from '@/types'

/** Identifies a note of a song. */
export function getFingerKey(note: Pick<SongNote, 'track' | 'midiNote' | 'time'>): string {
  return `${note.track}:${note.midiNote}:${Math.round(note.time * 1000)}`
}
