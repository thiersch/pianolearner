import { readFileSync } from 'node:fs'
import path from 'node:path'
import manifest from '@/manifest.json'
import type { Song } from '@/types'
import { parseMidi } from '../parsers'
import { getDifficulty, getDifficultyLevel } from './difficulty'

type Key = [midiNote: number, time: number]
/** Every list of keys is a track. */
const createSong = (...tracks: Key[][]) =>
  ({
    tracks: Object.fromEntries(tracks.map((_, track) => [track, { program: 0 }])),
    notes: tracks.flatMap((keys, track) =>
      keys.map(([midiNote, time]) => ({ midiNote, time, track, duration: 0.2 })),
    ),
    duration: Math.max(0, ...tracks.flat().map(([, time]) => time + 0.2)),
  }) as unknown as Song

/** Repeats the keys for 20 seconds. */
const repeat = (pitches: number[], seconds: number): Key[] =>
  Array.from({ length: Math.round(20 / seconds) }, (_, i) => [
    pitches[i % pitches.length],
    i * seconds,
  ])
const melody = repeat([60, 62, 64, 65], 0.5)

describe('difficulty', () => {
  it('rises with everything that makes a song harder', () => {
    const easy = getDifficulty(createSong(melody))
    const harder = {
      faster: [repeat([60, 62, 64, 65], 0.25)],
      chords: [[...melody, ...repeat([64, 65, 67, 69], 0.5)]],
      jumps: [repeat([60, 76], 0.5)],
      blackKeys: [repeat([61, 63, 66, 68], 0.5)],
      bothHands: [melody, repeat([48, 50, 52, 53], 0.5)],
    }
    for (const tracks of Object.values(harder)) {
      expect(getDifficulty(createSong(...tracks))).toBeGreaterThan(easy)
    }
    const shifted = repeat([48, 50, 52, 53], 0.5).map(([key, time]): Key => [key, time + 0.25])
    expect(getDifficulty(createSong(melody, shifted))).toBeGreaterThan(
      getDifficulty(createSong(...harder.bothHands)),
    )
  })

  it('is unknown without notes', () => {
    expect(getDifficulty(createSong())).toBe(0)
    expect(getDifficulty(createSong([]))).toBe(0)
    expect(getDifficultyLevel(0)).toBeUndefined()
    expect(getDifficultyLevel(undefined)).toBeUndefined()
  })

  it('is up to date in the list of songs', () => {
    for (const { file, difficulty } of manifest) {
      const song = parseMidi(new Uint8Array(readFileSync(path.join(process.cwd(), 'public', file))))
      expect([file, getDifficulty(song)]).toEqual([file, difficulty])
    }
  })

  it('has levels that fit the built-in songs', () => {
    const getLevel = (id: string) =>
      getDifficultyLevel(manifest.find((song) => song.id === `${id}.mid`)?.difficulty)
    expect(getLevel('kuckuck')).toBe('very-easy')
    expect(getLevel('when-the-saints-go-marching-in')).toBe('easy')
    expect(getLevel('minuet-in-g-major')).toBe('medium')
    expect(getLevel('fur-elise')).toBe('hard')
    expect(getLevel('rondo-alla-turca')).toBe('very-hard')
  })
})
