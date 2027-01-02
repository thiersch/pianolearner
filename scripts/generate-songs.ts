/**
 * Writes the songs that were arranged for this app as MIDI files, and the difficulty of all songs
 * into src/manifest.json.
 * All other songs come from elsewhere, see `url` in src/manifest.json.
 *
 * Usage:
 *   bun scripts/generate-songs.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { getDifficulty } from '../src/features/difficulty'
import { parseMidi } from '../src/features/parsers'
import serializeMidi from '../src/features/parsers/serialize-midi'
import type { Song, SongMetadata, SongNote } from '../src/types'

const PPQ = 480

const KEYS: Record<string, number> = {
  G2: 43,
  B2: 47,
  C3: 48,
  D3: 50,
  E3: 52,
  F3: 53,
  'F#3': 54,
  G3: 55,
  'G#3': 56,
  A3: 57,
  Bb3: 58,
  B3: 59,
  C4: 60,
  D4: 62,
  E4: 64,
  F4: 65,
  'F#4': 66,
  G4: 67,
  'G#4': 68,
  A4: 69,
  Bb4: 70,
  B4: 71,
  C5: 72,
  'C#5': 73,
  D5: 74,
  E5: 76,
  F5: 77,
  G5: 79,
}

type Arrangement = {
  bpm: number
  beatsPerMeasure: number
  /** Minor songs have the one of their relative major key. */
  keySignature: Song['keySignature']
  right: string
  left: string
}

/** Measures are separated by "|". A step is "<key>[+<key>...]:<beats>", and "-" is a rest. "t" is a beat of a triplet. */
function parsePart(
  part: string,
  track: number,
  velocity: number,
  { bpm, beatsPerMeasure }: Pick<Arrangement, 'bpm' | 'beatsPerMeasure'>,
): SongNote[] {
  return part.split('|').flatMap((text, measure) => {
    let beat = measure * beatsPerMeasure
    const notes = text
      .trim()
      .split(/\s+/)
      .flatMap((step) => {
        const [keys, length] = step.split(':')
        const beats = length === 't' ? 1 / 3 : Number(length)
        const time = (beat * 60) / bpm
        beat += beats
        if (keys === '-') return []
        return keys.split('+').map((key) => {
          if (!(key in KEYS)) throw new Error(`Unknown key ${key}`)
          return {
            type: 'note' as const,
            midiNote: KEYS[key],
            track,
            time,
            duration: (beats * 60) / bpm,
            velocity,
            measure: measure + 1,
          }
        })
      })
    if (Math.abs(beat - (measure + 1) * beatsPerMeasure) > 1e-6) {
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
const SAINTS: Arrangement = {
  bpm: 132,
  beatsPerMeasure: 4,
  keySignature: 'G',
  right: `${SAINTS_PICKUP} | ${SAINTS_MELODY} | ${SAINTS_PICKUP} | ${SAINTS_MELODY} | G4:4`,
  // First verse: two keys per measure. Second verse: a march with the same hand position.
  left: `-:4 |
    G3+D4:4 | G3+D4:4 | G3+D4:4 | G3+D4:4 |
    G3+D4:4 | G3+D4:4 | F#3+D4:4 | F#3+D4:4 |
    G3+D4:4 | G3+F4:4 | G3+E4:4 | G3+E4:4 |
    G3+D4:4 | G3+D4:2 F#3+D4:2 | G3+D4:4 | G3+D4:4 |
    ${G} | ${G} | ${G} | ${G} |
    ${G} | ${G} | ${D7} | ${D7} |
    ${G} | ${G7} | ${C} | ${C} |
    ${G} | G3:1 B3+D4:1 F#3:1 C4+D4:1 | ${G} | G3+B3+D4:4`,
}

const CUCKOO_MELODY = `
  G4:1 E4:1 -:1 | G4:1 E4:1 -:1 | D4:1 C4:1 D4:1 | C4:2 -:1 |
  D4:1 D4:1 E4:1 | F4:2 D4:1 | E4:1 E4:1 F4:1 | G4:2 E4:1 |
  G4:2 E4:1 | G4:2 E4:1 | F4:1 E4:1 D4:1 | C4:2 -:1`
const WALTZ_C = 'C3:1 E3+G3:1 E3+G3:1'
const WALTZ_G7 = 'D3:1 F3+G3:1 F3+G3:1'

/** A traditional melody from Austria. Both hands stay on the keys from C to G. */
const CUCKOO: Arrangement = {
  bpm: 116,
  beatsPerMeasure: 3,
  keySignature: 'C',
  right: `${CUCKOO_MELODY} | ${CUCKOO_MELODY}`,
  // First verse: two keys per measure. Second verse: a waltz.
  left: `
    C3+G3:3 | C3+G3:3 | D3+G3:3 | C3+G3:3 |
    D3+G3:3 | D3+G3:3 | C3+G3:3 | C3+G3:3 |
    C3+G3:3 | C3+G3:3 | D3+G3:3 | C3+G3:3 |
    ${WALTZ_C} | ${WALTZ_C} | ${WALTZ_G7} | ${WALTZ_C} |
    ${WALTZ_G7} | ${WALTZ_G7} | ${WALTZ_C} | ${WALTZ_C} |
    ${WALTZ_C} | ${WALTZ_C} | ${WALTZ_G7} | C3+E3+G3:3`,
}

/** The same melody an octave lower, for the left hand in a canon. */
const lower = (part: string) =>
  part.replace(/([A-G]#?)(\d)/g, (_, key, octave) => `${key}${octave - 1}`)

const JACQUES_MELODY = `
  C4:1 D4:1 E4:1 C4:1 | C4:1 D4:1 E4:1 C4:1 |
  E4:1 F4:1 G4:2 | E4:1 F4:1 G4:2 |
  G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 | G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 |
  C4:1 G3:1 C4:2 | C4:1 G3:1 C4:2`

/** The traditional canon. The left hand leads, else both hands would need the same G at the end. */
const JACQUES: Arrangement = {
  bpm: 104,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${JACQUES_MELODY} | -:4 | -:4 | ${JACQUES_MELODY}`,
  left: `
    C3+G3:4 | C3+G3:4 | C3+G3:4 | C3+G3:4 |
    C3+G3:4 | C3+G3:4 | C3+E3:4 | C3+E3:4 |
    ${lower(JACQUES_MELODY)} | C3:1 G2:1 C3:2 | C3:1 G2:1 C3:2`,
}

const HEJO_CALL = 'E4:2 D4:2 | E4:0.5 E4:0.5 E4:0.5 E4:0.5 B3:2'
const HEJO_MELODY = `
  ${HEJO_CALL} |
  E4:1 E4:1 F#4:1 F#4:1 | G4:0.5 G4:0.5 G4:0.5 G4:0.5 F#4:2 |
  B4:0.5 B4:0.5 B4:0.5 B4:0.5 B4:1 B4:1 |
  B4:0.5 B4:0.5 B4:0.5 B4:0.5 B4:0.5 A4:0.5 G4:0.5 F#4:0.5`
const HEJO_CHORDS = 'E3+B3:2 D3+A3:2'

/** A canon from England, printed in 1609. It has no leading tone. The left hand leads here, too. */
const HEJO: Arrangement = {
  bpm: 96,
  beatsPerMeasure: 4,
  keySignature: 'G',
  right: `${HEJO_MELODY} | -:4 | -:4 | ${HEJO_MELODY} | ${HEJO_MELODY} | E4:4`,
  left: `
    ${HEJO_CHORDS} | E3+B3:2 E3+G3:2 | ${HEJO_CHORDS} |
    ${HEJO_CHORDS} | ${HEJO_CHORDS} | ${HEJO_CHORDS} |
    ${lower(HEJO_MELODY)} | ${lower(HEJO_MELODY)} | ${lower(HEJO_CALL)} | E3+G3+B3:4`,
}

// Melodies that football fans sing with their own words. Many others are still under copyright.

const MARCH_C = march('C3', 'E3+G3')
const MARCH_F = march('C3', 'F3+A3')
const MARCH_G7 = march('D3', 'F3+G3')

/** Without the last measure, in which the melody rests. */
const GLORY_MELODY = `
  G4:3.5 F4:0.5 | E4:1.5 G4:0.5 C5:1.5 D5:0.5 | E5:4 | C5:4 |
  A4:3.5 B4:0.5 | C5:1.5 B4:0.5 C5:1.5 A4:0.5 | G4:4 | E4:4 |
  G4:3.5 F4:0.5 | E4:1.5 G4:0.5 C5:1.5 D5:0.5 | E5:4 | C5:2 C5:2 |
  D5:2 D5:2 | C5:2 B4:2 | C5:4`

/** The refrain of the Battle Hymn of the Republic, a traditional melody from the USA. */
const GLORY: Arrangement = {
  bpm: 160,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${GLORY_MELODY} | -:4 | ${GLORY_MELODY}`,
  // First verse: two keys per measure. Second verse: a march.
  left: `
    C3+G3:4 | C3+G3:4 | C3+G3:4 | C3+G3:4 |
    C3+A3:4 | C3+A3:4 | C3+G3:4 | C3+G3:4 |
    C3+G3:4 | C3+G3:4 | C3+G3:4 | C3+G3:4 |
    D3+G3:4 | C3+G3:2 D3+G3:2 | C3+G3:4 | C3+G3:4 |
    ${MARCH_C} | ${MARCH_C} | ${MARCH_C} | ${MARCH_C} |
    ${MARCH_F} | ${MARCH_F} | ${MARCH_C} | ${MARCH_C} |
    ${MARCH_C} | ${MARCH_C} | ${MARCH_C} | ${MARCH_C} |
    ${MARCH_G7} | C3:1 E3+G3:1 D3:1 F3+G3:1 | C3+E3+G3:4`,
}

const MOUNTAIN_MELODY = `
  -:2 G4:1 A4:1 | C5:1 C5:1 C5:1 C5:1 | A4:1 G4:1 E4:1 G4:1 | C5:4 |
  -:2 C5:1 D5:1 | E5:1 E5:1 E5:1 E5:1 | G5:1 E5:1 D5:1 C5:1 | D5:4 |
  -:2 G5:1 F5:1 | E5:1 E5:1 E5:1 E5:1 | D5:1 C5:1 C5:1 C5:1 | A4:1 A4:1 A4:1 A4:1 |
  D5:1 C5:1 B4:1 A4:1 | G4:1 G4:1 G4:1 G4:1 | E5:1 D5:1 B4:1 G4:1 | C5:4`

/** She'll Be Coming 'Round the Mountain, a traditional melody from the USA. */
const MOUNTAIN: Arrangement = {
  bpm: 168,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${MOUNTAIN_MELODY} | ${MOUNTAIN_MELODY}`,
  left: `
    -:4 | C3+G3:4 | C3+G3:4 | C3+G3:4 |
    C3+G3:4 | C3+G3:4 | C3+G3:4 | D3+G3:4 |
    D3+G3:4 | C3+G3:4 | C3+G3:4 | C3+A3:4 |
    D3+A3:4 | D3+G3:4 | D3+G3:4 | C3+G3:4 |
    ${MARCH_C} | ${MARCH_C} | ${MARCH_C} | ${MARCH_C} |
    ${MARCH_C} | ${MARCH_C} | ${MARCH_C} | ${MARCH_G7} |
    ${MARCH_G7} | ${MARCH_C} | ${MARCH_C} | ${MARCH_F} |
    ${march('D3', 'F3+A3')} | ${MARCH_G7} | ${MARCH_G7} | C3+E3+G3:4`,
}

const AIDA_THEME = `
  G4:3 A4:t D4:t A4:t | B4:1 B4:1 B4:1 B4:t C5:t G4:t | B4:1.5 A4:0.5 G4:2 |
  A4:0.5 B4:0.5 B4:0.75 A4:0.25 G4:1 A4:0.75 B4:0.25`
/** Without the pickup. */
const AIDA_MELODY = `
  ${AIDA_THEME} | B4:1 A4:0.75 B4:0.25 B4:1 G4:0.75 A4:0.25 | A4:3 D4:1 |
  ${AIDA_THEME} | B4:1 A4:0.75 B4:0.25 B4:1 A4:t B4:t A4:t`
const AIDA_G = march('D3', 'G3+B3')
const AIDA_EM = march('E3', 'G3+B3')
const AIDA_D7 = march('D3', 'F#3+C4')

/** By Giuseppe Verdi, 1871, in A flat major there. The right hand stays on the keys from D to C. */
const AIDA: Arrangement = {
  bpm: 100,
  beatsPerMeasure: 4,
  keySignature: 'G',
  right: `-:3 D4:1 | ${AIDA_MELODY} | G4:3 D4:1 | ${AIDA_MELODY} | G4:4`,
  left: `-:4 |
    G3+B3:4 | G3+B3:4 | G3+B3:4 | E3+B3:4 | G3+B3:4 | F#3+A3:4 |
    G3+B3:4 | G3+B3:4 | G3+B3:4 | E3+B3:4 | G3+B3:3 F#3+A3:1 | G3+B3:4 |
    ${AIDA_G} | ${AIDA_G} | ${AIDA_G} | ${AIDA_EM} | ${AIDA_G} | ${AIDA_D7} |
    ${AIDA_G} | ${AIDA_G} | ${AIDA_G} | ${AIDA_EM} | D3:1 G3+B3:1 D3:1 F#3+C4:1 | D3+G3+B3:4`,
}

const TOREADOR_MELODY = `
  C5:1 D5:0.75 C5:0.25 A4:1 A4:1 | A4:0.75 G4:0.25 A4:0.75 Bb4:0.25 A4:2 |
  Bb4:1 G4:0.75 C5:0.25 A4:2 | F4:1 D4:0.75 G4:0.25 C4:2 |
  G4:2 G4:0.5 D5:0.5 C5:0.5 Bb4:0.5 | A4:0.5 G4:0.5 A4:0.5 Bb4:0.5 A4:2 |
  E4:1 A4:1 A4:1 G#4:0.5 B4:0.5 | E5:4 |
  -:0.5 D5:0.5 C#5:0.5 D5:0.5 G4:0.5 A4:0.5 Bb4:1 | -:0.5 A4:0.5 F4:0.5 D5:0.5 C5:2 |
  -:0.5 F4:0.5 C4:0.5 Bb4:0.5 A4:1 G4:1 | F4:4`
const TOREADOR_F = march('C3', 'F3+A3')
const TOREADOR_C7 = march('C3', 'E3+Bb3')
const TOREADOR_E = 'E3+A3:2 E3+B3:2 | E3+G#3+B3:4'

/** The refrain of the Toreador Song by Georges Bizet, 1875, without the ornaments. */
const TOREADOR: Arrangement = {
  bpm: 108,
  beatsPerMeasure: 4,
  keySignature: 'F',
  right: `${TOREADOR_MELODY} | ${TOREADOR_MELODY}`,
  left: `
    F3+A3:4 | F3+A3:4 | E3+Bb3:2 F3+A3:2 | D3+F3:2 C3+E3:2 |
    C3+Bb3:4 | C3+A3:4 | ${TOREADOR_E} |
    G3+Bb3:4 | F3+A3:4 | C3+A3:2 C3+Bb3:2 | F3+A3:4 |
    ${TOREADOR_F} | ${TOREADOR_F} | C3:1 E3+Bb3:1 C3:1 F3+A3:1 | D3:1 F3:1 C3:1 E3:1 |
    ${TOREADOR_C7} | ${TOREADOR_F} | ${TOREADOR_E} |
    ${march('D3', 'G3+Bb3')} | ${TOREADOR_F} | C3:1 F3+A3:1 C3:1 E3+Bb3:1 | C3+F3+A3:4`,
}

function createMidi(arrangement: Arrangement): Uint8Array {
  const { bpm, beatsPerMeasure, keySignature, right, left } = arrangement
  const ticksPerSecond = (PPQ * bpm) / 60
  const song: Song = {
    notes: [...parsePart(right, 0, 100, arrangement), ...parsePart(left, 1, 68, arrangement)],
    tracks: { 0: { name: 'Right', program: 0 }, 1: { name: 'Left', program: 0 } },
    bpms: [{ time: 0, bpm }],
    timeSignature: { numerator: beatsPerMeasure, denominator: 4 },
    keySignature,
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
  'when-the-saints-go-marching-in.mid': () => createMidi(SAINTS),
  'kuckuck.mid': () => createMidi(CUCKOO),
  'frere-jacques.mid': () => createMidi(JACQUES),
  'hejo-spann-den-wagen-an.mid': () => createMidi(HEJO),
  'glory-glory-hallelujah.mid': () => createMidi(GLORY),
  'coming-round-the-mountain.mid': () => createMidi(MOUNTAIN),
  'aida-triumphal-march.mid': () => createMidi(AIDA),
  'toreador.mid': () => createMidi(TOREADOR),
}

if (import.meta.main) {
  const dir = path.join(__dirname, '..', 'public', 'music', 'songs')
  for (const [file, create] of Object.entries(ARRANGED_SONGS)) {
    writeFileSync(path.join(dir, file), create())
    console.log(`Wrote ${file}`)
  }
  const manifestPath = path.join(__dirname, '..', 'src', 'manifest.json')
  const manifest: SongMetadata[] = JSON.parse(readFileSync(manifestPath, 'utf8'))
  for (const metadata of manifest) {
    const song = parseMidi(new Uint8Array(readFileSync(path.join(dir, metadata.id))))
    metadata.difficulty = getDifficulty(song)
    if (metadata.id in ARRANGED_SONGS) metadata.duration = Math.round(song.duration)
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
}
