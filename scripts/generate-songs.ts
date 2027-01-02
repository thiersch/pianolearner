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
  Eb3: 51,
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
  Eb4: 63,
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

// Well-known melodies with two verses: first two held keys per chord, then a moving left hand.

/** Chords as played in the first and in the second verse, for one measure. */
type Chords = Record<string, [held: string, moving: string]>

/** Names of chords, separated by spaces. */
function accompany(chords: Chords, measures: string, last: string, pickup?: string): string {
  const names = measures.trim().split(/\s+/)
  const getVerse = (verse: 0 | 1) => names.map((name) => chords[name][verse])
  const moving = [...getVerse(1).slice(0, -1), last]
  return [...(pickup ? [pickup] : []), ...getVerse(0), ...moving].join(' | ')
}

const halves = (low: string, high: string) => `${low}:2 ${high}:2`
const waltz = (low: string, high: string) => `${low}:1 ${high}:1 ${high}:1`
const FINAL_C = 'C3+E3+G3'

const HALVES_IN_C: Chords = {
  C: ['C3+G3:4', halves('C3', 'E3+G3')],
  F: ['C3+A3:4', halves('C3', 'F3+A3')],
  G7: ['D3+G3:4', halves('D3', 'F3+G3')],
}
const MARCH_IN_C: Chords = {
  C: ['C3+G3:4', MARCH_C],
  F: ['C3+A3:4', MARCH_F],
  G7: ['D3+G3:4', MARCH_G7],
  'C-G7': ['C3+G3:2 D3+G3:2', 'C3:1 E3+G3:1 D3:1 F3+G3:1'],
}

const MARY_MELODY = `
  E4:1 D4:1 C4:1 D4:1 | E4:1 E4:1 E4:2 | D4:1 D4:1 D4:2 | E4:1 G4:1 G4:2 |
  E4:1 D4:1 C4:1 D4:1 | E4:1 E4:1 E4:1 E4:1 | D4:1 D4:1 E4:1 D4:1 | C4:4`

/** A nursery rhyme from the USA, 1830. Both hands stay in their position. */
const MARY: Arrangement = {
  bpm: 112,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${MARY_MELODY} | ${MARY_MELODY}`,
  left: accompany(HALVES_IN_C, 'C C G7 C C C G7 C', `${FINAL_C}:4`),
}

const DUCKLINGS_MELODY = `
  C4:1 D4:1 E4:1 F4:1 | G4:2 G4:2 | A4:1 A4:1 A4:1 A4:1 | G4:4 | A4:1 A4:1 A4:1 A4:1 | G4:4 |
  F4:1 F4:1 F4:1 F4:1 | E4:2 E4:2 | D4:1 D4:1 D4:1 D4:1 | C4:4`

/** Alle meine Entchen, a nursery rhyme from Germany. */
const DUCKLINGS: Arrangement = {
  bpm: 108,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${DUCKLINGS_MELODY} | ${DUCKLINGS_MELODY}`,
  left: accompany(HALVES_IN_C, 'C C F C F C G7 C G7 C', `${FINAL_C}:4`),
}

const LIGHTLY_ROW_START = 'G4:1 E4:1 E4:2 | F4:1 D4:1 D4:2'
const LIGHTLY_ROW_MELODY = `
  ${LIGHTLY_ROW_START} | C4:1 D4:1 E4:1 F4:1 | G4:1 G4:1 G4:2 |
  ${LIGHTLY_ROW_START} | C4:1 E4:1 G4:1 G4:1 | E4:4 |
  D4:1 D4:1 D4:1 D4:1 | D4:1 E4:1 F4:2 | E4:1 E4:1 E4:1 E4:1 | E4:1 F4:1 G4:2 |
  ${LIGHTLY_ROW_START} | C4:1 E4:1 G4:1 G4:1 | C4:4`

/** Hänschen klein, a traditional melody from Germany. Both hands stay in their position. */
const LIGHTLY_ROW: Arrangement = {
  bpm: 126,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${LIGHTLY_ROW_MELODY} | ${LIGHTLY_ROW_MELODY}`,
  left: accompany(HALVES_IN_C, 'C G7 C C C G7 C C G7 G7 C C C G7 C C', `${FINAL_C}:4`),
}

const JINGLE_START = `
  E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 |
  F4:1 F4:1 F4:1.5 F4:0.5 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5`
const JINGLE_MELODY = `
  ${JINGLE_START} | E4:1 D4:1 D4:1 E4:1 | D4:2 G4:2 |
  ${JINGLE_START} | G4:1 G4:1 F4:1 D4:1 | C4:4`

/** The refrain by James Lord Pierpont, 1857. Both hands stay in their position. */
const JINGLE: Arrangement = {
  bpm: 152,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${JINGLE_MELODY} | ${JINGLE_MELODY}`,
  left: accompany(MARCH_IN_C, 'C C C C F C G7 G7 C C C C F C G7 C', `${FINAL_C}:4`),
}

const LARGO_START = 'E4:1.5 G4:0.5 G4:2 | E4:1.5 D4:0.5 C4:2'
const LARGO_MELODY = `
  ${LARGO_START} | D4:1 E4:1 G4:1.5 E4:0.5 | D4:4 |
  ${LARGO_START} | D4:1 E4:1 D4:1.5 C4:0.5 | C4:4`
const LARGO_CHORDS: Chords = {
  C: ['C3+G3:4', 'C3:1 G3:1 E3:1 G3:1'],
  G7: ['D3+G3:4', 'D3:1 G3:1 F3:1 G3:1'],
}

/** The theme from Antonín Dvořák's ninth symphony, 1893, in D flat major there. */
const LARGO: Arrangement = {
  bpm: 76,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${LARGO_MELODY} | ${LARGO_MELODY}`,
  left: accompany(LARGO_CHORDS, 'C C G7 G7 C C G7 C', `${FINAL_C}:4`),
}

const SUSANNA_START = 'E4:1 G4:1 G4:1.5 A4:0.5 | G4:1 E4:1 C4:1.5 D4:0.5'
const SUSANNA_PICKUP = 'C4:0.5 D4:0.5'
/** Without the last measure, which leads to the next verse or ends the song. */
const SUSANNA_MELODY = `
  ${SUSANNA_START} | E4:1 E4:1 D4:1 C4:1 | D4:3 ${SUSANNA_PICKUP} |
  ${SUSANNA_START} | E4:1 E4:1 D4:1 D4:1 | C4:4 |
  F4:2 F4:2 | A4:1 A4:2 A4:1 | G4:1 G4:1 E4:1 C4:1 | D4:3 ${SUSANNA_PICKUP} |
  ${SUSANNA_START} | E4:1 E4:1 D4:1 D4:1`

/** By Stephen Foster, 1848. */
const SUSANNA: Arrangement = {
  bpm: 144,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `-:3 ${SUSANNA_PICKUP} |
    ${SUSANNA_MELODY} | C4:3 ${SUSANNA_PICKUP} | ${SUSANNA_MELODY} | C4:4`,
  left: accompany(MARCH_IN_C, 'C C C G7 C C C-G7 C F F C G7 C C C-G7 C', `${FINAL_C}:4`, '-:4'),
}

/** Without the last measure, which leads to the next verse or ends the song. */
const GRACE_MELODY = `
  G4:2 B4:0.5 G4:0.5 | B4:2 A4:1 | G4:2 E4:1 | D4:2 D4:1 |
  G4:2 B4:0.5 G4:0.5 | B4:2 A4:1 | D5:3 | -:2 B4:1 |
  D5:1.5 B4:0.5 D5:0.5 B4:0.5 | G4:2 D4:1 | E4:1.5 G4:0.5 G4:0.5 E4:0.5 | D4:2 D4:1 |
  G4:2 B4:0.5 G4:0.5 | B4:2 A4:1 | G4:3`
const GRACE_CHORDS: Chords = {
  G: ['G3+B3:3', waltz('D3', 'G3+B3')],
  C: ['G3+C4:3', waltz('E3', 'G3+C4')],
  D7: ['F#3+C4:3', waltz('D3', 'F#3+C4')],
  'G-D7': ['G3+B3:2 F#3+C4:1', 'D3:1 G3+B3:1 F#3+C4:1'],
}

/** The melody is "New Britain" from the USA, 1829. */
const GRACE: Arrangement = {
  bpm: 96,
  beatsPerMeasure: 3,
  keySignature: 'G',
  right: `-:2 D4:1 | ${GRACE_MELODY} | -:2 D4:1 | ${GRACE_MELODY} | -:3`,
  left: accompany(GRACE_CHORDS, 'G G C G G G D7 D7 G G C G G G-D7 G G', 'D3+G3+B3:3', '-:3'),
}

const AULD_TURN = 'C5:1.5 A4:0.5 A4:1 F4:1 | G4:1.5 F4:0.5 G4:1'
/** Without the last measure, which leads to the next verse or ends the song. */
const AULD_MELODY = `
  F4:1.5 F4:0.5 F4:1 A4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 F4:0.5 A4:1 C5:1 | D5:3 D5:1 |
  ${AULD_TURN} A4:1 | F4:1.5 D4:0.5 D4:1 C4:1 | F4:3 D5:1 |
  ${AULD_TURN} D5:1 | C5:1.5 A4:0.5 A4:1 C5:1 | D5:3 D5:1 |
  ${AULD_TURN} A4:1 | F4:1.5 D4:0.5 D4:1 C4:1`
const AULD_CHORDS: Chords = {
  F: ['F3+A3:4', TOREADOR_F],
  C7: ['E3+Bb3:4', TOREADOR_C7],
  Bb: ['F3+Bb3:4', march('D3', 'F3+Bb3')],
  'Bb-C7': ['F3+Bb3:2 E3+Bb3:2', 'D3:1 F3+Bb3:1 C3:1 E3+Bb3:1'],
}

/** A traditional melody from Scotland. */
const AULD: Arrangement = {
  bpm: 108,
  beatsPerMeasure: 4,
  keySignature: 'F',
  right: `-:3 C4:1 | ${AULD_MELODY} | F4:3 C4:1 | ${AULD_MELODY} | F4:4`,
  left: accompany(
    AULD_CHORDS,
    'F C7 F Bb F C7 Bb-C7 F F C7 F Bb F C7 Bb-C7 F',
    'C3+F3+A3:4',
    '-:4',
  ),
}

const SILENT_CALL = 'G4:1.5 A4:0.5 G4:1 | E4:3'
const SILENT_MIDDLE = `A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | ${SILENT_CALL}`
const SILENT_MELODY = `
  ${SILENT_CALL} | ${SILENT_CALL} | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
  ${SILENT_MIDDLE} | ${SILENT_MIDDLE} |
  D5:2 D5:1 | F5:1.5 D5:0.5 B4:1 | C5:3 | E5:3 |
  C5:1 G4:1 E4:1 | G4:1.5 F4:0.5 D4:1 | C4:3 | -:3`
const BROKEN_IN_C: Chords = {
  C: ['C3+G3:3', 'C3:1 E3:1 G3:1'],
  F: ['C3+A3:3', 'C3:1 F3:1 A3:1'],
  G7: ['D3+G3:3', 'D3:1 F3:1 G3:1'],
}

/** Stille Nacht by Franz Xaver Gruber, 1818, in the usual version and with two beats as three. */
const SILENT: Arrangement = {
  bpm: 104,
  beatsPerMeasure: 3,
  keySignature: 'C',
  right: `${SILENT_MELODY} | ${SILENT_MELODY}`,
  left: accompany(
    BROKEN_IN_C,
    'C C C C G7 G7 C C F F C C F F C C G7 G7 C C C G7 C C',
    `${FINAL_C}:3`,
  ),
}

const LULLABY_PICKUP = 'E4:0.5 E4:0.5'
const LULLABY_RISE = 'C5:2 A4:0.5 F4:0.5 | G4:2 E4:0.5 C4:0.5'
/** Without the last measure, which leads to the next verse or ends the song. */
const LULLABY_MELODY = `
  G4:1.5 E4:0.5 E4:1 | G4:2 E4:0.5 G4:0.5 | C5:1 B4:1.5 A4:0.5 | A4:1 G4:1 D4:0.5 E4:0.5 |
  F4:1 D4:1 D4:0.5 E4:0.5 | F4:2 D4:0.5 F4:0.5 | B4:0.5 A4:0.5 G4:1 B4:1 | C5:2 C4:0.5 C4:0.5 |
  ${LULLABY_RISE} | F4:1 G4:1 A4:1 | G4:2 C4:0.5 C4:0.5 |
  ${LULLABY_RISE} | F4:1 E4:1 D4:1`
const LULLABY_CHORDS: Chords = {
  C: ['C3+G3:3', WALTZ_C],
  F: ['C3+A3:3', waltz('C3', 'F3+A3')],
  G7: ['D3+G3:3', WALTZ_G7],
}

/** Guten Abend, gut' Nacht by Johannes Brahms, 1868, in E flat major there. */
const LULLABY: Arrangement = {
  bpm: 88,
  beatsPerMeasure: 3,
  keySignature: 'C',
  right: `-:2 ${LULLABY_PICKUP} | ${LULLABY_MELODY} | C4:2 ${LULLABY_PICKUP} |
    ${LULLABY_MELODY} | C4:3`,
  left: accompany(LULLABY_CHORDS, 'C C C C G7 G7 G7 C F C G7 C F C G7 C', `${FINAL_C}:3`, '-:3'),
}

const BUNNY_PICKUP = 'A4:0.5 Bb4:0.5'
/** Without the last measure, which leads to the next verse or ends the song. */
const BUNNY_MELODY = `
  C5:1 F4:1 F4:1 F4:0.5 G4:0.5 | F4:1 E4:1 E4:1 G4:0.5 A4:0.5 |
  Bb4:1 D5:1 D5:1 D5:0.5 E5:0.5 | D5:2 C5:1 ${BUNNY_PICKUP} |
  C5:1 F4:1 F4:1 Eb4:1 | Eb4:0.5 D4:0.5 F4:0.5 A4:0.5 D5:1.5 Bb4:0.5 |
  A4:1.5 C5:0.5 G4:1.5 C5:0.5`
const BUNNY_CHORDS: Chords = {
  ...AULD_CHORDS,
  F7: ['Eb3+A3:4', march('C3', 'Eb3+A3')],
  'F-C7': ['F3+A3:2 E3+Bb3:2', 'C3:1 F3+A3:1 C3:1 E3+Bb3:1'],
}

/** Klein Häschen wollt spazieren gehn, a nursery rhyme from Germany. */
const BUNNY: Arrangement = {
  bpm: 100,
  beatsPerMeasure: 4,
  keySignature: 'F',
  right: `-:3 ${BUNNY_PICKUP} |
    ${BUNNY_MELODY} | F4:3 ${BUNNY_PICKUP} | ${BUNNY_MELODY} | F4:3 -:1`,
  left: accompany(BUNNY_CHORDS, 'F C7 C7 F F7 Bb F-C7 F', 'C3+F3+A3:4', '-:4'),
}

const HENRY_PICKUP = 'A4:0.25 Bb4:0.25'
const HENRY_START = `
  C5:0.5 C5:0.5 C5:0.5 C5:0.25 Bb4:0.25 | A4:0.5 A4:0.5 A4:0.5 A4:0.5`
const HENRY_CALL = `${HENRY_START} | G4:0.5 F4:0.5 G4:0.5 A4:0.5`
const HENRY_BIRDS = `
  Bb4:0.5 Bb4:0.5 C5:0.25 Bb4:0.25 A4:0.25 G4:0.25 |
  A4:0.5 A4:0.5 Bb4:0.25 A4:0.25 G4:0.25 F4:0.25`
const HENRY_TO_C = 'C5:1 -:0.5 G4:0.25 A4:0.25'
/** Without the last measure. */
const HENRY_MELODY = `
  ${HENRY_CALL} | F4:1 -:0.5 ${HENRY_PICKUP} |
  ${HENRY_START} | G4:0.5 C5:0.5 C5:0.5 B4:0.5 | ${HENRY_TO_C} |
  ${HENRY_BIRDS} |
  C5:0.25 D5:0.25 E5:0.25 C5:0.25 F5:0.25 C5:0.25 A4:0.25 F4:0.25 | ${HENRY_TO_C} |
  ${HENRY_BIRDS} |
  D5:0.25 F5:0.25 E5:0.25 D5:0.25 C5:0.25 Bb4:0.25 A4:0.25 G4:0.25`
const HENRY_CHORDS: Chords = {
  F: ['F3+A3:2', 'C3:1 F3+A3:1'],
  C7: ['E3+Bb3:2', 'C3:1 E3+Bb3:1'],
  C: ['E3+G3:2', 'C3:1 E3+G3:1'],
  'C-G7': ['E3+G3:1 F3+G3:1', 'C3:0.5 E3+G3:0.5 D3:0.5 F3+G3:0.5'],
  'C-F': ['E3+G3:1 F3+A3:1', 'C3:0.5 E3+G3:0.5 C3:0.5 F3+A3:0.5'],
  'Bb-C7': ['F3+Bb3:1 E3+Bb3:1', 'D3:0.5 F3+Bb3:0.5 C3:0.5 E3+Bb3:0.5'],
}
const HENRY_VERSE = 'F F C7 F F F C-G7 C C7 F C-F C C7 F Bb-C7 F'
/** The held chords return in the slower part at the end. */
const HENRY_END = 'F F C7 F Bb-C7 F Bb-C7'.split(' ').map((name) => HENRY_CHORDS[name][0])

/** Heinrich der Vogler by Carl Loewe, 1836, in a shorter version from a songbook. */
const HENRY: Arrangement = {
  bpm: 66,
  beatsPerMeasure: 2,
  keySignature: 'F',
  right: `-:1.5 ${HENRY_PICKUP} |
    ${HENRY_MELODY} | F4:1 -:0.5 ${HENRY_PICKUP} |
    ${HENRY_MELODY} | F4:1 -:0.5 ${HENRY_PICKUP} |
    ${HENRY_CALL} | F4:1 -:0.5 A4:0.5 |
    Bb4:0.5 C5:0.5 D5:0.5 E5:0.5 | F5:0.5 E5:0.25 D5:0.25 C5:0.5 F4:0.5 |
    D5:0.5 -:0.25 D5:0.25 C5:0.25 Bb4:0.25 A4:0.25 G4:0.25 | F4:1 -:1`,
  left: [
    accompany(HENRY_CHORDS, HENRY_VERSE, HENRY_CHORDS.F[1], '-:2'),
    ...HENRY_END,
    'C3+F3+A3:2',
  ].join(' | '),
}

const CIAO_START = '-:0.5 E4:0.5 A4:0.5 B4:0.5'
const CIAO_MELODY = `
  ${CIAO_START} C5:0.5 A4:1.5 | ${CIAO_START} C5:0.5 A4:1.5 |
  ${CIAO_START} C5:1 B4:0.5 A4:0.5 | C5:1 B4:0.5 A4:0.5 E5:1 E5:1 |
  E5:0.5 E5:0.5 D5:0.5 E5:0.5 F5:0.5 F5:1.5 | -:0.5 F5:0.5 E5:0.5 D5:0.5 F5:0.5 E5:1.5 |
  -:0.5 E5:0.5 D5:0.5 C5:0.5 B4:1 E5:1 | C5:1 B4:1 A4:2`
const CIAO_CHORDS: Chords = {
  Am: ['A3+C4:4', march('E3', 'A3+C4')],
  'Am-Dm': ['A3+C4:2 A3+D4:2', 'E3:1 A3+C4:1 F3:1 A3+D4:1'],
  'Dm-Am': ['A3+D4:2 A3+C4:2', 'F3:1 A3+D4:1 E3:1 A3+C4:1'],
  'Am-E7': ['A3+C4:2 G#3+D4:2', 'E3:1 A3+C4:1 E3:1 G#3+D4:1'],
  'E7-Am': ['G#3+D4:2 A3+C4:2', 'E3:1 G#3+D4:1 E3:1 A3+C4:1'],
}

/** A traditional melody from Italy. The left hand stays on the keys from E to D. */
const CIAO: Arrangement = {
  bpm: 112,
  beatsPerMeasure: 4,
  keySignature: 'C',
  right: `${CIAO_MELODY} | ${CIAO_MELODY}`,
  left: accompany(CIAO_CHORDS, 'Am Am Am Am Am-Dm Dm-Am Am-E7 E7-Am', 'E3:1 G#3+D4:1 E3+A3+C4:2'),
}

function createMidi(arrangement: Arrangement): Uint8Array {
  const { bpm, beatsPerMeasure, keySignature, right, left } = arrangement
  const ticksPerSecond = (PPQ * bpm) / 60
  if (right.split('|').length !== left.split('|').length) {
    throw new Error('One hand has more measures than the other')
  }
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
  'mary-had-a-little-lamb.mid': () => createMidi(MARY),
  'alle-meine-entchen.mid': () => createMidi(DUCKLINGS),
  'lightly-row.mid': () => createMidi(LIGHTLY_ROW),
  'jingle-bells.mid': () => createMidi(JINGLE),
  'largo-new-world.mid': () => createMidi(LARGO),
  'oh-susanna.mid': () => createMidi(SUSANNA),
  'amazing-grace.mid': () => createMidi(GRACE),
  'auld-lang-syne.mid': () => createMidi(AULD),
  'silent-night.mid': () => createMidi(SILENT),
  'brahms-lullaby.mid': () => createMidi(LULLABY),
  'klein-haeschen.mid': () => createMidi(BUNNY),
  'heinrich-der-vogler.mid': () => createMidi(HENRY),
  'bella-ciao.mid': () => createMidi(CIAO),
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
