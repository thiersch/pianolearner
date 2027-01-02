import { InstrumentName } from '@/features/synth'
import type { FingeringMode, FingerOverrides, HandFinger } from './features/fingering/types'
import { KEY_SIGNATURE, NOTE_LABELS } from './features/theory'

export type SongSource = 'local' | 'builtin' | 'generated' | 'base64'
export type SongMetadata = {
  id: string
  file: string
  title: string
  /** From 0 to 10, see `features/difficulty`. 0 = unknown. */
  difficulty: number
  duration: number
  source: SongSource
  url?: string
  license?: string
  handle?: FileSystemFileHandle
  lastModified?: number
  fileSize?: number
}

export interface Size {
  width: number
  height: number
}

export interface Pitch {
  step: string
  octave: number
  alter: number
}

export interface SongNote {
  type: 'note'
  midiNote: number
  track: number
  time: number
  duration: number
  velocity?: number
  measure: number
  /** When the sound ends, if the pedal in the MIDI file holds it beyond the note. */
  ringUntil?: number
}

export interface Bpm {
  time: number
  bpm: number
}

export interface Tracks {
  [id: string]: Track
}

export interface Track {
  instrument?: string
  name?: string
  program?: number
}

export type SongMeasure = {
  type: 'measure'
  time: number
  duration: number
  number: number
}

export type Song = {
  tracks: Tracks
  duration: number
  measures: Array<SongMeasure>
  notes: Array<SongNote>
  bpms: Array<Bpm>
  timeSignature?: { numerator: number; denominator: number }
  timeSignatures?: Array<{ time: number; numerator: number; denominator: number }>
  keySignature?: KEY_SIGNATURE
  /** The fingering, if it's known. Otherwise it is computed. */
  fingering?: FingerOverrides
  items: Array<SongNote | SongMeasure>
  ppq: number
  secondsToTicks: (seconds: number) => number
  ticksToSeconds: (seconds: number) => number
}

export type Clef = 'bass' | 'treble'
export type VisualizationMode = 'falling-notes' | 'sheet' | 'score'
export type Hand = 'both' | 'left' | 'right' | 'none'
export type SongConfig = {
  left: boolean
  right: boolean
  waiting: boolean
  countdownEnabled: boolean
  transpose: number
  loop: {
    enabled: boolean
    range: { start: number; end: number }
  }
  /** Changes the tempo after each pass through the loop, depending on the mistakes. */
  autoTempo?: boolean
  metronome: {
    enabled: boolean
    volume: number
    speed: number
    emphasizeFirst: boolean
  }
  visualization: VisualizationMode
  noteLabels: NOTE_LABELS
  coloredNotes: boolean
  fingering?: FingeringMode
  /** Arrows between the falling notes where a hand moves to a new position. */
  handShifts?: boolean
  fingerOverrides?: FingerOverrides
  practiceFingers?: HandFinger[]
  skipMissedNotes: boolean
  keySignature?: KEY_SIGNATURE
  tracks: {
    [trackId: number]: TrackSetting
  }
  /** When the user changed a setting. Missing if the song was only opened. */
  changedAt?: number
}

export type TrackSetting = {
  track: Track
  hand: 'left' | 'right' | 'none'
  sound: boolean
  instrument: InstrumentName
}

export type MidiStateEvent = {
  type: 'down' | 'up'
  note: number
  time: number
  velocity?: number
}

export type HandSettings = {
  [trackId: string]: {
    hand: Hand | 'none'
  }
}
