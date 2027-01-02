import type { HandSettings, Song, SongNote } from '../../types'
import type { Finger, FingerMap } from '../fingering'
import { getKeyDetails, KEY_SIGNATURE } from '../theory'

/**
 * Turns a song into MusicXML, so that it can be engraved as sheet music.
 *
 * MIDI only knows when a key goes down and up. Note values, rests, ties, triplets and voices have
 * to be reconstructed: times are snapped to a grid for every beat, overlapping notes are spread
 * over two voices per staff, and notes are split where they cross a beat or a barline.
 */

// Units per quarter note. Divisible by 32nds (3) and by 8th triplets (8).
export const DIVISIONS = 24
const MIN_DURATION = 3

const NOTE_TYPES: Record<number, [type: string, dotted: boolean]> = {
  144: ['whole', true],
  96: ['whole', false],
  72: ['half', true],
  48: ['half', false],
  36: ['quarter', true],
  24: ['quarter', false],
  18: ['eighth', true],
  12: ['eighth', false],
  9: ['16th', true],
  6: ['16th', false],
  3: ['32nd', false],
}
const ACCIDENTALS: Record<string, string> = {
  '-2': 'flat-flat',
  '-1': 'flat',
  '0': 'natural',
  '1': 'sharp',
  '2': 'double-sharp',
}
const TRIPLET_TYPES: Record<number, string> = { 16: 'quarter', 8: 'eighth' }
const NOTE_VALUES = Object.keys(NOTE_TYPES)
  .map(Number)
  .sort((a, b) => b - a)

type ScoreNote = { id: string; note: SongNote; start: number; end: number }
type Chord = { start: number; end: number; notes: ScoreNote[] }
type Measure = { start: number; end: number; number: number; beat: number; time: [number, number] }
/** A written note or rest. */
type Piece = { start: number; duration: number; triplet: boolean; chord?: Chord }

export type Score = {
  xml: string
  /** SVG/XML ids of a note. Tied notes have several. */
  noteIds: Map<SongNote, string[]>
  notesById: Map<string, SongNote>
}

type ScoreOptions = {
  hands: HandSettings
  transpose?: number
  keySignature?: KEY_SIGNATURE
  fingers?: FingerMap
  /** The number to show for a finger. */
  getFingerNumber?: (finger: Finger) => number
}

function getFifths(key: KEY_SIGNATURE): number {
  const { notes, type } = getKeyDetails(key)
  return type === 'flat' ? -notes.length : notes.length
}

/** Notes which lead to the key right above them, like D# in E–D#–E. These are written as sharps. */
function getLeadingTones(notes: SongNote[]): Set<SongNote> {
  const result = new Set<SongNote>()
  notes.forEach((note, i) => {
    const steps = [notes[i - 1], notes[i + 1]].map((n) => n && n.midiNote - note.midiNote)
    if (steps.includes(1) && !steps.includes(-1)) result.add(note)
  })
  return result
}

/** Spells a pitch with the accidentals that are usual in the key. */
export function spellPitch(midiNote: number, fifths: number, isLeadingTone = false) {
  const steps = ['F', 'C', 'G', 'D', 'A', 'E', 'B']
  const naturals: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  // Position on the line of fifths, where C = 0, G = 1, F = -1.
  // In C major that's Eb to G#, or Bb to D# for leading tones.
  const lowest = fifths - (isLeadingTone ? 2 : 3)
  const position = lowest + ((((midiNote * 7 - lowest) % 12) + 12) % 12)
  const step = steps[(((position + 1) % 7) + 7) % 7]
  const alter = Math.floor((position + 1) / 7)
  const octave = (midiNote - alter - naturals[step]) / 12 - 1
  return { step, alter, octave }
}

function getMeasures(song: Song, toUnits: (seconds: number) => number): Measure[] {
  const signatures = song.timeSignatures ?? []
  return song.measures.map((m, i) => {
    const start = Math.round(toUnits(m.time))
    const next = song.measures[i + 1]
    const signature = signatures.findLast((s) => s.time <= m.time + 0.001) ??
      song.timeSignature ?? { numerator: 4, denominator: 4 }
    const { numerator, denominator } = signature
    const length = (numerator * DIVISIONS * 4) / denominator
    const isCompound = denominator >= 8 && numerator % 3 === 0
    return {
      start,
      end: next ? Math.round(toUnits(next.time)) : start + length,
      number: m.number,
      beat: isCompound ? (3 * DIVISIONS * 4) / denominator : (DIVISIONS * 4) / denominator,
      time: [numerator, denominator],
    }
  })
}

/** Finds the grid (16ths, triplets or 32nds) which fits best for every beat of one hand. */
function quantize(
  raw: Array<{ note: SongNote; id: string; start: number; end: number }>,
  measures: Measure[],
): { notes: ScoreNote[]; tripletBeats: Set<number> } {
  const tripletBeats = new Set<number>()
  const beatOf = (time: number): [start: number, length: number] => {
    const m = measures.findLast((m) => m.start <= time + 1) ?? measures[0]
    const index = Math.max(0, Math.floor((time - m.start + 1) / m.beat))
    return [m.start + index * m.beat, m.beat]
  }

  const byBeat = new Map<number, { length: number; notes: typeof raw }>()
  for (const item of raw) {
    const [start, length] = beatOf(item.start)
    const beat = byBeat.get(start) ?? { length, notes: [] }
    beat.notes.push(item)
    byBeat.set(start, beat)
  }

  const gridOf = new Map<number, number>()
  for (const [start, { length, notes }] of byBeat) {
    const error = (grid: number) =>
      notes.reduce((sum, { start: s }) => {
        const offset = s - start
        return sum + Math.abs(offset - Math.round(offset / grid) * grid)
      }, 0) / notes.length
    const choices: Array<[grid: number, penalty: number]> = [
      [6, 0],
      [3, 0.6],
    ]
    if (length === DIVISIONS) choices.push([8, 0.4])
    const [grid] = choices.reduce((a, b) => (error(b[0]) + b[1] < error(a[0]) + a[1] ? b : a))
    gridOf.set(start, grid)
    if (grid === 8) tripletBeats.add(start)
  }

  const snap = (time: number) => {
    const [start] = beatOf(time)
    const grid = gridOf.get(start) ?? 6
    return start + Math.round((time - start) / grid) * grid
  }
  const notes = raw.map(({ note, id, start, end }) => {
    const from = snap(start)
    return { note, id, start: from, end: Math.max(snap(end), from + MIN_DURATION) }
  })
  return { notes, tripletBeats }
}

/** Distributes the notes of one staff over at most two voices without overlaps. */
function splitVoices(notes: ScoreNote[], beat: number): Chord[][] {
  const starts = [...new Set(notes.map((n) => n.start))].sort((a, b) => a - b)
  const voices: Chord[][] = [[], []]

  starts.forEach((start, i) => {
    const next = starts[i + 1] ?? Infinity
    const group = notes.filter((n) => n.start === start)
    // Performed note lengths are imprecise: small gaps and overlaps are not worth writing down.
    const sustained = group.filter((n) => n.end - next >= beat)
    const regular = group.filter((n) => !sustained.includes(n))
    const regularEnd = () => {
      const end = Math.max(...regular.map((n) => n.end))
      return end > next || next - end <= Math.max(6, (next - start) / 2) ? next : end
    }
    const chords: Chord[] = []
    if (regular.length > 0) {
      const end = next === Infinity ? Math.max(...regular.map((n) => n.end)) : regularEnd()
      chords.push({ start, end, notes: regular })
    }
    if (sustained.length > 0) {
      chords.push({ start, end: Math.max(...sustained.map((n) => n.end)), notes: sustained })
    }

    const isFree = (voice: Chord[]) => (voice[voice.length - 1]?.end ?? 0) <= start
    if (chords.length === 2) {
      if (voices.every(isFree)) {
        voices[0].push(chords[0])
        voices[1].push(chords[1])
        return
      }
      chords.splice(0, 2, { start, end: chords[0].end, notes: group })
    }
    const voice = voices.find(isFree)
    if (voice) {
      voice.push(chords[0])
    } else {
      // Both voices are busy: shorten the one which has been sounding longer.
      const [a, b] = voices.map((v) => v[v.length - 1])
      const target = a.start <= b.start ? 0 : 1
      voices[target][voices[target].length - 1].end = start
      voices[target].push(chords[0])
    }
  })
  return voices
}

/** Splits a span of time into note values which can be written down. */
function toPieces(
  start: number,
  end: number,
  measure: Measure,
  tripletBeats: Set<number>,
  chord?: Chord,
): Piece[] {
  const pieces: Piece[] = []
  let pos = start
  while (pos < end) {
    const beatStart =
      measure.start + Math.floor((pos - measure.start) / measure.beat) * measure.beat
    const beatEnd = Math.min(beatStart + measure.beat, measure.end)
    if (tripletBeats.has(beatStart) && !(pos === beatStart && end >= beatEnd)) {
      const offset = pos - beatStart
      const wanted = Math.min(end, beatEnd) - pos
      // Anything that isn't on the triplet grid starts or ends at the closest position of it.
      const snapped = Math.round((offset + wanted) / 8) * 8 - offset
      const duration = snapped > 0 ? snapped : beatEnd - pos
      pieces.push({ start: pos, duration, triplet: true, chord })
      pos += duration
      continue
    }
    let limit = Math.min(end, beatEnd)
    if (pos === beatStart) {
      limit = end
      // Don't write over a triplet that starts later.
      for (let b = beatStart + measure.beat; b < end; b += measure.beat) {
        if (tripletBeats.has(b) && end < b + measure.beat) {
          limit = b
          break
        }
      }
    }
    const room = limit - pos
    const duration = NOTE_VALUES.find((v) => v <= room) ?? room
    pieces.push({ start: pos, duration, triplet: false, chord })
    pos += duration
  }
  return pieces
}

function beamTags(pieces: Piece[], measure: Measure): Map<Piece, string> {
  const beams = new Map<Piece, string>()
  let group: Piece[] = []
  const beatOf = (p: Piece) => Math.floor((p.start - measure.start) / measure.beat)
  const flush = () => {
    group.forEach((piece, i) => {
      if (group.length < 2) return
      const value = i === 0 ? 'begin' : i === group.length - 1 ? 'end' : 'continue'
      beams.set(piece, `<beam number="1">${value}</beam>`)
    })
    group = []
  }
  for (const piece of pieces) {
    const isShort = piece.triplet ? piece.duration === 8 : piece.duration < DIVISIONS
    if (!isShort || !piece.chord || (group[0] && beatOf(group[0]) !== beatOf(piece))) flush()
    if (isShort && piece.chord) group.push(piece)
  }
  flush()
  return beams
}

export function createScore(song: Song, options: ScoreOptions): Score {
  const { hands, transpose = 0, keySignature = 'C', fingers } = options
  const { getFingerNumber = (finger) => finger } = options
  const fifths = getFifths(keySignature)
  const leadingTones = new Set(
    Object.keys(hands).flatMap((track) => [
      ...getLeadingTones(song.notes.filter((n) => n.track === Number(track))),
    ]),
  )
  const toUnits = (seconds: number) => (song.secondsToTicks(seconds) / song.ppq) * DIVISIONS
  const measures = getMeasures(song, toUnits)
  const noteIds: Score['noteIds'] = new Map()
  const notesById: Score['notesById'] = new Map()
  const empty = { xml: '', noteIds, notesById }
  if (measures.length === 0) return empty

  const staves = (['right', 'left'] as const).map((hand) => {
    const raw = song.notes.flatMap((note, i) =>
      hands[note.track]?.hand === hand
        ? [
            {
              note,
              id: `n${i}`,
              start: toUnits(note.time),
              end: toUnits(note.time + note.duration),
            },
          ]
        : [],
    )
    const { notes, tripletBeats } = quantize(raw, measures)
    return { hand, tripletBeats, voices: splitVoices(notes, DIVISIONS) }
  })

  const keySteps = getKeyDetails(keySignature).notes as string[]
  const keyAlter = (step: string) => (keySteps.includes(step) ? Math.sign(fifths) : 0)
  // Accidentals depend on everything before them in the measure, including the other voice. So
  // notes are written with a placeholder, which is replaced once the staff is complete.
  type Spelled = { token: string; start: number; step: string; octave: number; alter: number }
  let spelled: Spelled[] = []
  const getAccidentals = (): Map<string, string> => {
    const current = new Map<string, number>()
    const result = new Map<string, string>()
    for (const { token, step, octave, alter } of spelled.sort((a, b) => a.start - b.start)) {
      const line = step + octave
      if ((current.get(line) ?? keyAlter(step)) !== alter) {
        result.set(token, `<accidental>${ACCIDENTALS[alter]}</accidental>`)
      }
      current.set(line, alter)
    }
    spelled = []
    return result
  }

  const writeNote = (
    piece: Piece,
    scoreNote: ScoreNote,
    isInChord: boolean,
    voice: number,
    staff: number,
    hasTwoVoices: boolean,
    extra: { beam: string; tuplet: string },
  ) => {
    const { note, id } = scoreNote
    const chord = piece.chord!
    const ids = noteIds.get(note) ?? []
    const xmlId = ids.length === 0 ? id : `${id}-${ids.length}`
    noteIds.set(note, [...ids, xmlId])
    notesById.set(xmlId, note)

    const { step, alter, octave } = spellPitch(
      note.midiNote + transpose,
      fifths,
      leadingTones.has(note),
    )
    const tieStop = piece.start > chord.start
    const tieStart = piece.start + piece.duration < chord.end
    const token = `{${xmlId}}`
    if (!tieStop) spelled.push({ token, start: piece.start, step, octave, alter })
    const finger = tieStop ? undefined : fingers?.get(note)?.finger
    const placement = staff === 1 ? 'above' : 'below'
    const notations = [
      tieStop ? '<tied type="stop"/>' : '',
      tieStart ? '<tied type="start"/>' : '',
      isInChord ? '' : extra.tuplet,
      finger
        ? `<technical><fingering placement="${placement}">${getFingerNumber(finger)}</fingering></technical>`
        : '',
    ].join('')
    return [
      `<note id="${xmlId}">`,
      isInChord ? '<chord/>' : '',
      `<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${octave}</octave></pitch>`,
      `<duration>${piece.duration}</duration>`,
      tieStop ? '<tie type="stop"/>' : '',
      tieStart ? '<tie type="start"/>' : '',
      `<voice>${voice}</voice>`,
      writeType(piece),
      tieStop ? '' : token,
      hasTwoVoices ? `<stem>${voice % 2 === 1 ? 'up' : 'down'}</stem>` : '',
      `<staff>${staff}</staff>`,
      isInChord ? '' : extra.beam,
      notations ? `<notations>${notations}</notations>` : '',
      '</note>',
    ].join('')
  }

  let lastTime = ''
  const body = measures.map((measure, index) => {
    const length = measure.end - measure.start
    const parts: string[] = []

    const time = measure.time.join('/')
    const attributes = [
      index === 0 ? `<divisions>${DIVISIONS}</divisions><key><fifths>${fifths}</fifths></key>` : '',
      time !== lastTime
        ? `<time><beats>${measure.time[0]}</beats><beat-type>${measure.time[1]}</beat-type></time>`
        : '',
      index === 0
        ? '<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>'
        : '',
    ].join('')
    lastTime = time
    if (attributes) parts.push(`<attributes>${attributes}</attributes>`)

    staves.forEach(({ voices, tripletBeats }, staffIndex) => {
      const firstPart = parts.length
      const inMeasure = voices.map((voice) =>
        voice.filter((c) => c.start < measure.end && c.end > measure.start),
      )
      // The first voice always fills the measure. The second one only shows up when needed.
      if (inMeasure[0].length === 0) inMeasure.reverse()
      const hasTwoVoices = inMeasure[1].length > 0
      if (hasTwoVoices) {
        // Stems of the upper voice point up.
        const average = (chords: Chord[]) => {
          const pitches = chords.flatMap((c) => c.notes.map((n) => n.note.midiNote))
          return pitches.reduce((a, b) => a + b, 0) / pitches.length
        }
        if (average(inMeasure[0]) < average(inMeasure[1])) inMeasure.reverse()
      }

      inMeasure.forEach((chords, voiceIndex) => {
        if (voiceIndex === 1 && !hasTwoVoices) return
        if (parts.some((p) => p.startsWith('<note'))) {
          parts.push(`<backup><duration>${length}</duration></backup>`)
        }
        const staff = staffIndex + 1
        const voice = staffIndex * 2 + voiceIndex + 1
        if (chords.length === 0) {
          parts.push(
            `<note><rest measure="yes"/><duration>${length}</duration><voice>${voice}</voice><staff>${staff}</staff></note>`,
          )
          return
        }

        const pieces: Piece[] = []
        let pos = measure.start
        for (const chord of chords) {
          const start = Math.max(chord.start, pos)
          const end = Math.min(chord.end, measure.end)
          if (end <= start) continue
          if (start > pos) pieces.push(...toPieces(pos, start, measure, tripletBeats))
          pieces.push(...toPieces(start, end, measure, tripletBeats, chord))
          pos = end
        }
        if (pos < measure.end) {
          pieces.push(...toPieces(pos, measure.end, measure, tripletBeats))
        }

        const beams = beamTags(pieces, measure)
        pieces.forEach((piece, i) => {
          const beatOf = (p?: Piece) =>
            p?.triplet ? Math.floor((p.start - measure.start) / measure.beat) : -1
          const beat = beatOf(piece)
          const tuplet = [
            piece.triplet && beatOf(pieces[i - 1]) !== beat
              ? '<tuplet type="start" bracket="no"/>'
              : '',
            piece.triplet && beatOf(pieces[i + 1]) !== beat ? '<tuplet type="stop"/>' : '',
          ].join('')
          if (!piece.chord) {
            const hidden = hasTwoVoices ? ' print-object="no"' : ''
            parts.push(
              `<note${hidden}><rest/><duration>${piece.duration}</duration><voice>${voice}</voice>${writeType(piece)}<staff>${staff}</staff>${tuplet ? `<notations>${tuplet}</notations>` : ''}</note>`,
            )
            return
          }
          const extra = { beam: beams.get(piece) ?? '', tuplet }
          const notes = [...piece.chord.notes].sort((a, b) => a.note.midiNote - b.note.midiNote)
          notes.forEach((n, k) =>
            parts.push(writeNote(piece, n, k > 0, voice, staff, hasTwoVoices, extra)),
          )
        })
      })
      const accidentals = getAccidentals()
      for (let i = firstPart; i < parts.length; i++) {
        parts[i] = parts[i].replace(/\{n[\d-]+\}/, (token) => accidentals.get(token) ?? '')
      }
    })
    return `<measure number="${measure.number}">${parts.join('')}</measure>`
  })

  const xml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name></part-name></score-part></part-list><part id="P1">${body.join('')}</part></score-partwise>`
  return { xml, noteIds, notesById }
}

function writeType(piece: Piece): string {
  if (piece.triplet) {
    const type = TRIPLET_TYPES[piece.duration] ?? 'eighth'
    return `<type>${type}</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>`
  }
  const [type, dotted] = NOTE_TYPES[piece.duration] ?? ['32nd', false]
  return `<type>${type}</type>${dotted ? '<dot/>' : ''}`
}
