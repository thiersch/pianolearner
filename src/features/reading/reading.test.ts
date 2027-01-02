import {
  countKnown,
  getReadingNoteName,
  getSuggestedLevel,
  isKnown,
  mergeReadingProgress,
  parseReadingProgress,
  pickNote,
  playKey,
  READING_LEVELS,
  ROUND_LENGTH,
  startRound,
  summarizeRound,
  type ReadingLevel,
  type ReadingProgress,
} from './reading'

const [treble, bass, both, accidentals] = READING_LEVELS

/** Always the same numbers, so that the tests can't fail by chance. */
function createRandom(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

/** Plays a whole round. Notes in `wrong` get a wrong key first. */
function playRound(
  progress: ReadingProgress,
  random: () => number,
  { level = treble, wrong = [] as string[], delay = 1000 } = {},
) {
  let now = 1000
  let state = { round: startRound(progress, level, now, random), progress }
  const asked: string[] = []
  while (!state.round.isFinished) {
    const { id, midi } = state.round.note
    asked.push(id)
    now += delay
    if (wrong.includes(id)) state = playKey(state.round, state.progress, midi + 1, now, random)
    state = playKey(state.round, state.progress, midi, now, random)
  }
  return { ...state, asked }
}

describe('levels', () => {
  it('suggests the first level with notes to learn, or the last one', () => {
    const knowing = (level: ReadingLevel) =>
      Object.fromEntries(
        level.notes.map(({ id }) => [id, { answers: 3, lastPlayed: 1, mistakes: 0, time: 1000 }]),
      )
    expect(getSuggestedLevel({})).toBe(treble)
    expect(getSuggestedLevel(knowing(treble))).toBe(bass)
    expect(getSuggestedLevel({ ...knowing(treble), ...knowing(bass) })).toBe(accidentals)
    expect(getSuggestedLevel(knowing(accidentals))).toBe(accidentals)
  })

  it('contain the notes of their clefs', () => {
    expect(treble.notes.map((note) => getReadingNoteName(note, 'en')).join(' ')).toBe(
      'C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5',
    )
    expect(bass.notes.map((note) => getReadingNoteName(note, 'en')).join(' ')).toBe(
      'E2 F2 G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 C4',
    )
    expect(both.notes).toHaveLength(26)
  })

  it('have German names', () => {
    const names = bass.notes.map((note) => getReadingNoteName(note, 'de'))
    expect(names.join(' ')).toBe('E2 F2 G2 A2 H2 C3 D3 E3 F3 G3 A3 H3 C4')
    const flats = accidentals.notes.filter((n) => n.clef === 'treble' && n.accidental === 'flat')
    expect(flats.map((note) => getReadingNoteName(note, 'de')).join(' ')).toBe(
      'Des4 Es4 Ges4 As4 B4 Des5 Es5 Ges5 As5',
    )
  })

  it('write black keys as sharps and flats', () => {
    const get = (id: string) => accidentals.notes.find((note) => note.id === id)
    expect(get('treble/F#4')).toMatchObject({ midi: 66, natural: 65 })
    expect(get('treble/Gb4')).toMatchObject({ midi: 66, natural: 67 })
    expect(getReadingNoteName(get('treble/F#4')!, 'en')).toBe('F♯4')
    expect(getReadingNoteName(get('treble/Gb4')!, 'en')).toBe('G♭4')
    expect(get('treble/E#4')).toBeUndefined()
    expect(get('treble/Cb5')).toBeUndefined()
    const ids = accidentals.notes.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('a round', () => {
  it('ends after all notes and never asks the same note twice in a row', () => {
    const { asked, round } = playRound({}, createRandom())
    expect(asked).toHaveLength(ROUND_LENGTH)
    expect(asked.some((id, i) => id === asked[i - 1])).toBe(false)
    expect(summarizeRound(round)).toEqual({
      right: ROUND_LENGTH,
      total: ROUND_LENGTH,
      time: 1000,
      missed: [],
    })
  })

  it('stays at a note until the right key is played, but counts one mistake', () => {
    const random = createRandom()
    const start = startRound({}, treble, 0, random)
    const { id, midi } = start.note
    const first = playKey(start, {}, midi + 12, 500, random)
    expect(first.round).toMatchObject({ note: { id }, wrongKey: midi + 12 })
    const second = playKey(first.round, first.progress, midi - 1, 900, random)
    expect(second.round).toMatchObject({ note: { id }, wrongKey: midi - 1 })
    const third = playKey(second.round, second.progress, midi, 1500, random)
    expect(third.round.note.id).not.toBe(id)
    expect(third.round.wrongKey).toBeUndefined()
    expect(third.round.answers).toHaveLength(1)
    expect(third.progress).toEqual(first.progress)
    expect(third.progress[id]).toMatchObject({ answers: 1, mistakes: 1 })
  })

  it('asks for notes more often that went wrong', () => {
    const random = createRandom()
    const wrong = ['treble/F4']
    let progress: ReadingProgress = {}
    const count = new Map<string, number>()
    for (let i = 0; i < 50; i++) {
      const result = playRound(progress, random, { wrong })
      progress = result.progress
      // Until then new notes are still preferred.
      if (i >= 5) for (const id of result.asked) count.set(id, (count.get(id) ?? 0) + 1)
    }
    const hard = count.get('treble/F4')!
    for (const [id, easy] of count) if (id !== 'treble/F4') expect(hard).toBeGreaterThan(2 * easy)
  })

  it('asks for notes more often that take long', () => {
    const progress = Object.fromEntries(
      treble.notes.map(({ id }) => [
        id,
        { answers: 5, lastPlayed: 1, mistakes: 0, time: id === 'treble/F4' ? 6000 : 1000 },
      ]),
    )
    const random = createRandom()
    const picked = Array.from({ length: 3000 }, () => pickNote(progress, treble, undefined, random))
    const count = (id: string) => picked.filter((note) => note.id === id).length
    expect(count('treble/F4')).toBeGreaterThan(2 * count('treble/G4'))
  })
})

describe('known notes', () => {
  const [note] = treble.notes
  const known = { answers: 2, lastPlayed: 1, mistakes: 0, time: 1000 }

  it('were answered right and fast more than once', () => {
    expect(isKnown({}, note)).toBe(false)
    expect(isKnown({ [note.id]: known }, note)).toBe(true)
    expect(isKnown({ [note.id]: { ...known, answers: 1 } }, note)).toBe(false)
    expect(isKnown({ [note.id]: { ...known, mistakes: 0.5 } }, note)).toBe(false)
    expect(isKnown({ [note.id]: { ...known, time: 9000 } }, note)).toBe(false)
  })

  it('include all notes after some good rounds', () => {
    const random = createRandom()
    let progress: ReadingProgress = {}
    for (let i = 0; i < 8; i++) progress = playRound(progress, random).progress
    expect(countKnown(progress, treble)).toBe(treble.notes.length)
    expect(countKnown(progress, bass)).toBe(0)
  })
})

describe('progress from a file', () => {
  const older = { answers: 2, lastPlayed: 1, mistakes: 0.5, time: 1000 }
  const newer = { ...older, lastPlayed: 2, mistakes: 0 }

  it('is checked', () => {
    expect(parseReadingProgress({ a: older })).toEqual({ a: older })
    for (const broken of [null, [], { a: null }, { a: { ...older, mistakes: 2 } }, { a: {} }]) {
      expect(parseReadingProgress(broken)).toBeUndefined()
    }
  })

  it('is merged, and the newer state of each note wins', () => {
    expect(mergeReadingProgress({ a: older, b: newer }, { a: newer, b: older, c: older })).toEqual({
      a: newer,
      b: newer,
      c: older,
    })
  })
})
