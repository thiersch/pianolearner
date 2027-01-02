import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { Song } from '@/types'
import { parseMidi, parserInferHands } from '../parsers'
import { getSections } from './phrases'

const TRACKS = { left: 1, right: 0 }

/** Measures of 4 beats for the right hand. Each step is a note and its length, 0 is a rest. */
function createSong(measures: [midiNote: number, beats: number][][]): Song {
  const notes = measures.flatMap((steps, i) => {
    let beat = 0
    return steps.flatMap(([midiNote, beats]) => {
      const time = i * 4 + beat
      beat += beats
      if (midiNote === 0) return []
      return { type: 'note', midiNote, track: 0, time, duration: beats, measure: i + 1 }
    })
  })
  const all = measures.map((_, i) => ({ type: 'measure', number: i + 1, time: i * 4, duration: 4 }))
  return { notes, measures: all } as unknown as Song
}

const getText = (song: Song) => getSections(song, TRACKS).map(({ from, to }) => `${from}-${to}`)

const walk = (start: number): [number, number][] =>
  [0, 2, 4, 2].map((step) => [start + step, 1] as [number, number])

const getBuiltIn = (id: string) => {
  const file = readFileSync(path.join('public/music/songs', `${id}.mid`))
  const song = parseMidi(new Uint8Array(file).buffer as any)
  return getSections(song, parserInferHands(song)).map(({ from }) => from)
}

describe('sections of a song', () => {
  it('have four measures if nothing tells where a phrase ends', () => {
    expect(getText(createSong(Array.from({ length: 12 }, (_, i) => walk(50 + i))))).toEqual([
      '1-4',
      '5-8',
      '9-12',
    ])
  })

  it('end after a long note', () => {
    const song = createSong(
      Array.from({ length: 10 }, (_, i) => ([2, 5].includes(i) ? [[60, 4]] : walk(50 + i))),
    )
    expect(getText(song)).toEqual(['1-3', '4-6', '7-10'])
  })

  it('keep the measure with the pickup together with the first phrase', () => {
    const phrase = (start: number): [number, number][][] => [
      walk(start),
      walk(start + 1),
      walk(start + 2),
      [
        [start, 3],
        [start - 5, 1],
      ],
    ]
    const pickup: [number, number][] = [
      [0, 3],
      [55, 1],
    ]
    expect(getText(createSong([pickup, ...phrase(60), ...phrase(65)]))).toEqual(['1-5', '6-9'])
  })

  it('start where a part of the melody comes again', () => {
    // All with the same rhythm
    const verse = [60, 65, 62, 70, 67, 61, 69, 63, 72].map(walk)
    const other = [50, 52, 51].map(walk)
    const starts = (song: Song) => getSections(song, TRACKS).map(({ from }) => from)
    expect(starts(createSong([...verse, ...verse]))).toContain(10)
    expect(starts(createSong([...verse, ...other, ...verse]))).toContain(13)
  })

  it('leave out empty measures at the start and the end, and cover all others', () => {
    const empty: [number, number][] = [[0, 4]]
    const song = createSong([empty, ...[50, 51, 52, 53].map(walk), empty])
    expect(getText(song)).toEqual(['2-5'])
    expect(getText(createSong([empty]))).toEqual([])
    expect(getText(createSong([walk(50)]))).toEqual(['1-1'])
  })

  it('match the phrases of the built-in songs', () => {
    expect(getBuiltIn('ode-to-joy')).toEqual([1, 5, 9, 13])
    // Phrases of two and four measures, the second verse starts at 11
    expect(getBuiltIn('alle-meine-entchen')).toEqual([1, 5, 7, 11, 15, 17])
    // Starts with a rest of an eighth note in each phrase
    expect(getBuiltIn('bella-ciao')).toEqual([1, 5, 9, 13])
    // With a pickup
    for (const id of ['amazing-grace', 'auld-lang-syne', 'brahms-lullaby', 'oh-susanna']) {
      expect(getBuiltIn(id)).toEqual([1, 6, 10, 14, 18, 22, 26, 30])
    }
    expect(getBuiltIn('klein-haeschen')).toEqual([1, 6, 10, 14])
  })
})
