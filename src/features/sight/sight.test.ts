import { getDefaultSongSettings } from '@/features/SongVisualization'
import { createMelodySong, getLevelOfSong, getSightLevel, getSightNotes, SIGHT_LEVELS } from '.'
import { createMelody, type MelodyNote } from './melody'
import {
  getSuggestedSightLevel,
  mergeSightProgress,
  parseSightProgress,
  recordMelody,
  type SightProgress,
} from './progress'

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919)
const getEnd = (notes: MelodyNote[]) => Math.max(...notes.map((n) => n.beat + n.beats))

describe('createMelody', () => {
  for (const level of SIGHT_LEVELS) {
    const melodies = SEEDS.map((seed) => createMelody(level, seed))

    it(`${level.id}: only has notes of the level`, () => {
      const allowed = (clef: string) =>
        new Set(
          getSightNotes(level)
            .filter((note) => note.clef === clef)
            .map(({ midi }) => midi),
        )
      const [treble, bass] = [allowed('treble'), allowed('bass')]
      for (const { right, left } of melodies) {
        expect(right.filter(({ midiNote }) => !treble.has(midiNote))).toEqual([])
        expect(left.filter(({ midiNote }) => !bass.has(midiNote))).toEqual([])
      }
    })

    it(`${level.id}: fills eight measures without gaps, overlaps or big leaps`, () => {
      for (const melody of melodies) {
        expect(getEnd([...melody.right, ...melody.left])).toBe(8 * melody.beatsPerMeasure)
        for (const notes of [melody.right, melody.left]) {
          notes.slice(1).forEach((note, i) => {
            expect(note.beat).toBe(notes[i].beat + notes[i].beats)
            expect(Math.abs(note.midiNote - notes[i].midiNote)).toBeLessThanOrEqual(7)
          })
        }
      }
    })

    it(`${level.id}: ends with the keynote`, () => {
      const tonics: Record<string, number> = { C: 0, D: 2, F: 5, G: 7, Bb: 10 }
      for (const { right, left, keySignature } of melodies) {
        const end = getEnd([...right, ...left])
        for (const note of [...right, ...left].filter((n) => n.beat + n.beats === end)) {
          expect(note.midiNote % 12).toBe(tonics[keySignature])
        }
      }
    })

    it(`${level.id}: depends on the seed only`, () => {
      expect(createMelody(level, 5)).toEqual(createMelody(level, 5))
      expect(new Set(melodies.map((melody) => JSON.stringify(melody))).size).toBeGreaterThan(190)
    })

    it(`${level.id}: becomes a song with the right hands`, () => {
      const melody = createMelody(level, 3)
      const song = createMelodySong(level, 3)
      expect(song.keySignature).toBe(melody.keySignature)
      expect(song.measures.length).toBe(8)
      const { tracks } = getDefaultSongSettings(song)
      for (const hand of ['left', 'right'] as const) {
        const notes = song.notes.filter((note) => tracks[note.track].hand === hand)
        expect(notes.map((n) => n.midiNote)).toEqual(melody[hand].map((n) => n.midiNote))
      }
    })
  }

  it('finds the level of a song', () => {
    expect(getLevelOfSong('sight/range')?.id).toBe('range')
    expect(getLevelOfSong('range')).toBeUndefined()
    expect(getLevelOfSong('sight/other')).toBeUndefined()
  })
})

describe('the progress', () => {
  const level = getSightLevel('right')!
  const good = { accuracy: 95, speed: 1, waiting: false }
  const play = (progress: SightProgress, ...runs: Partial<typeof good & { seed: number }>[]) =>
    runs.reduce(
      (result, run, i) => recordMelody(result, level, { seed: i + 1, ...good, ...run }, i + 1),
      progress,
    )

  it('needs three good melodies in a row', () => {
    expect(play({}, {}, {}).right).toMatchObject({ streak: 2, mastered: false })
    expect(play({}, {}, {}, {}).right).toMatchObject({ streak: 3, mastered: true })
    expect(play({}, {}, {}, { accuracy: 80 }, {}).right).toMatchObject({
      streak: 1,
      mastered: false,
    })
  })

  it('ignores the same melody', () => {
    const once = play({}, {})
    expect(play(once, {})).toBe(once)
  })

  it('needs the full tempo', () => {
    const progress = play({}, {}, { speed: 0.8 }, { waiting: true })
    expect(progress.right).toMatchObject({ streak: 1, melodies: 3 })
  })

  it('stays mastered and suggests the next level', () => {
    const progress = play({}, {}, {}, {}, { accuracy: 10 })
    expect(progress.right).toMatchObject({ streak: 0, mastered: true })
    expect(getSuggestedSightLevel({}).id).toBe('right')
    expect(getSuggestedSightLevel(progress).id).toBe('left')
  })

  it('can be saved and merged', () => {
    const mastered = play({}, {}, {}, {})
    const newer = { right: { ...mastered.right, lastPlayed: 99, streak: 0, mastered: false } }
    expect(parseSightProgress(JSON.parse(JSON.stringify(mastered)))).toEqual(mastered)
    expect(parseSightProgress({ right: { streak: 9 } })).toBeUndefined()
    for (const merged of [
      mergeSightProgress(mastered, newer),
      mergeSightProgress(newer, mastered),
    ]) {
      expect(merged.right).toMatchObject({ lastPlayed: 99, streak: 0, mastered: true })
    }
  })
})
