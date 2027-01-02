/**
 * Writes the songs that were arranged for this app as MIDI files.
 * All other songs come from elsewhere, see `url` in src/manifest.json.
 *
 * Usage:
 *   bun scripts/generate-songs.ts
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import serializeMidi from '../src/features/parsers/serialize-midi'
import type { Song, SongNote } from '../src/types'

const PPQ = 480
const BEATS_PER_MEASURE = 4

const KEYS: Record<string, number> = {
  'F#3': 54,
  G3: 55,
  B3: 59,
  C4: 60,
  D4: 62,
  E4: 64,
  F4: 65,
  G4: 67,
  A4: 69,
  B4: 71,
  C5: 72,
  D5: 74,
}

/** Measures are separated by "|". A step is "<key>[+<key>...]:<beats>", and "-" is a rest. */
function parsePart(part: string, track: number, velocity: number, bpm: number): SongNote[] {
  return part.split('|').flatMap((text, measure) => {
    let beat = measure * BEATS_PER_MEASURE
    const notes = text
      .trim()
      .split(/\s+/)
      .flatMap((step) => {
        const [keys, beats] = step.split(':')
        const time = (beat * 60) / bpm
        beat += Number(beats)
        if (keys === '-') return []
        return keys.split('+').map((key) => {
          if (!(key in KEYS)) throw new Error(`Unknown key ${key}`)
          return {
            type: 'note' as const,
            midiNote: KEYS[key],
            track,
            time,
            duration: (Number(beats) * 60) / bpm,
            velocity,
            measure: measure + 1,
          }
        })
      })
    if (beat !== (measure + 1) * BEATS_PER_MEASURE) {
      throw new Error(`Measure ${measure + 1} of track ${track} has the wrong length`)
    }
    return notes
  })
}

const SAINTS_PICKUP = '-:1 G4:1 B4:1 C5:1'
/** Without the last measure, which leads to the next verse or ends the song. */
const SAINTS_MELODY = `
  D5:4 | ${SAINTS_PICKUP} | D5:4 | ${SAINTS_PICKUP} |
  D5:2 B4:2 | G4:2 B4:2 | A4:4 | -:1 B4:1 B4:1 A4:1 |
  G4:3 G4:1 | B4:2 D5:1 D5:1 | D5:1 C5:3 | -:2 B4:1 C5:1 |
  D5:2 B4:2 | G4:2 A4:2 | G4:4`
const march = (low: string, high: string) => `${low}:1 ${high}:1 ${low}:1 ${high}:1`
const G = march('G3', 'B3+D4')
const G7 = march('G3', 'B3+F4')
const C = march('G3', 'C4+E4')
const D7 = march('F#3', 'C4+D4')

/** The melody is a traditional spiritual. The right hand stays on the keys from G to D. */
function createSaints(): Uint8Array {
  const bpm = 132
  const right = `${SAINTS_PICKUP} | ${SAINTS_MELODY} | ${SAINTS_PICKUP} | ${SAINTS_MELODY} | G4:4`
  // First verse: two keys per measure. Second verse: a march with the same hand position.
  const left = `-:4 |
    G3+D4:4 | G3+D4:4 | G3+D4:4 | G3+D4:4 |
    G3+D4:4 | G3+D4:4 | F#3+D4:4 | F#3+D4:4 |
    G3+D4:4 | G3+F4:4 | G3+E4:4 | G3+E4:4 |
    G3+D4:4 | G3+D4:2 F#3+D4:2 | G3+D4:4 | G3+D4:4 |
    ${G} | ${G} | ${G} | ${G} |
    ${G} | ${G} | ${D7} | ${D7} |
    ${G} | ${G7} | ${C} | ${C} |
    ${G} | G3:1 B3+D4:1 F#3:1 C4+D4:1 | ${G} | G3+B3+D4:4`
  const notes = [...parsePart(right, 0, 100, bpm), ...parsePart(left, 1, 68, bpm)]
  const ticksPerSecond = (PPQ * bpm) / 60
  const song: Song = {
    notes,
    tracks: { 0: { name: 'Right', program: 0 }, 1: { name: 'Left', program: 0 } },
    bpms: [{ time: 0, bpm }],
    timeSignature: { numerator: BEATS_PER_MEASURE, denominator: 4 },
    keySignature: 'G',
    measures: [],
    items: [],
    duration: 0,
    ppq: PPQ,
    secondsToTicks: (seconds) => Math.round(seconds * ticksPerSecond),
    ticksToSeconds: (ticks) => ticks / ticksPerSecond,
  }
  return serializeMidi(song)
}

export const ARRANGED_SONGS: Record<string, () => Uint8Array> = {
  'when-the-saints-go-marching-in.mid': createSaints,
}

if (import.meta.main) {
  const dir = path.join(__dirname, '..', 'public', 'music', 'songs')
  for (const [file, create] of Object.entries(ARRANGED_SONGS)) {
    writeFileSync(path.join(dir, file), create())
    console.log(`Wrote ${file}`)
  }
}
