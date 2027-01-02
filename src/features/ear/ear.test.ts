import {
  countHeard,
  createQuestion,
  EAR_LEVELS,
  EAR_RANGE,
  getEarItem,
  getRightKeys,
  getShownKey,
  mergeEarProgress,
  parseEarProgress,
  playEarKey,
  QUESTIONS,
  startEarRound,
  type EarProgress,
  type EarRound,
} from './ear'

function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}
const getLevel = (id: string) => EAR_LEVELS.find((level) => level.id === id)!

type State = { round: EarRound; progress: EarProgress }
const press = ({ round, progress }: State, random: () => number, ...keys: number[]): State =>
  keys.reduce((state, key) => playEarKey(state.round, state.progress, key, 1, random), {
    round,
    progress,
  })
const begin = (id: string, random: () => number): State => ({
  round: startEarRound({}, getLevel(id), random),
  progress: {},
})

describe('questions', () => {
  for (const level of EAR_LEVELS) {
    it(`${level.id}: fit on the piano and ask for what they name`, () => {
      const random = createRandom(42)
      const asked = new Set<string>()
      for (let i = 0; i < 500; i++) {
        const { notes, isChord, itemIds } = createQuestion({}, level, random)
        expect(Math.min(...notes)).toBeGreaterThanOrEqual(EAR_RANGE.low)
        expect(Math.max(...notes)).toBeLessThanOrEqual(EAR_RANGE.high)
        itemIds.forEach((id, k) => {
          asked.add(id)
          const item = getEarItem(id)!
          if ('chord' in item) expect(notes[1] - notes[0]).toBe(item.chord === 'major' ? 4 : 3)
          else expect(notes[k + 1] - notes[k]).toBe(item.semitones)
        })
        expect(itemIds.length).toBe(isChord ? 1 : notes.length - 1)
      }
      expect(asked.size).toBe(level.items.length)
    })
  }

  it('ask more often for what goes wrong', () => {
    const level = getLevel('up')
    const own = { answers: 5, lastPlayed: 1, mistakes: 0 }
    const progress = Object.fromEntries(level.items.map(({ id }) => [id, own]))
    progress['up/5'] = { ...own, mistakes: 1 }
    const random = createRandom(7)
    const count = (id: string) =>
      Array.from({ length: 1000 }, () => createQuestion(progress, level, random)).filter(
        ({ itemIds }) => itemIds[0] === id,
      ).length
    expect(count('up/5')).toBeGreaterThan(4 * count('up/4'))
  })
})

describe('a round', () => {
  it('ends after all questions and remembers what is known', () => {
    for (const level of EAR_LEVELS) {
      const random = createRandom(3)
      let state = begin(level.id, random)
      for (let i = 0; i < QUESTIONS; i++) {
        expect(state.round.isFinished).toBe(false)
        state = press(state, random, ...state.round.question.notes)
      }
      expect(state.round).toMatchObject({ isFinished: true, missed: [] })
      expect(state.round.results).toEqual(Array(QUESTIONS).fill(true))
      expect(countHeard(state.progress, level)).toBeGreaterThan(0)
    }
  })

  it('shows the first key, and others only after two mistakes', () => {
    const random = createRandom(5)
    let state = begin('up', random)
    const { notes, itemIds } = state.round.question
    expect(getShownKey(state.round)).toBe(notes[0])
    state = press(state, random, notes[0])
    expect(getShownKey(state.round)).toBeUndefined()
    state = press(state, random, notes[1] + 1)
    expect(getShownKey(state.round)).toBeUndefined()
    state = press(state, random, notes[1] + 2)
    expect(getShownKey(state.round)).toBe(notes[1])
    state = press(state, random, notes[1])
    expect(state.round.results).toEqual([false])
    expect(state.round.missed).toEqual(itemIds)
    // Only the first answer counts.
    expect(state.progress[itemIds[0]]).toMatchObject({ answers: 1, mistakes: 1 })
  })

  it("doesn't count a wrong first key", () => {
    const random = createRandom(5)
    const state = press(begin('up', random), random, 61, 62)
    const first = state.round.question.notes[0]
    const next = press(state, random, ...[first, state.round.question.notes[1]])
    if (![61, 62].includes(first)) expect(next.round.results).toEqual([true])
  })

  it('accepts the notes of a chord in any order', () => {
    const random = createRandom(9)
    const begun = begin('chords', random)
    const [root, third, fifth] = begun.round.question.notes
    const right = press(begun, random, fifth, fifth, root, third)
    expect(right.round.results).toEqual([true])
    const half = press(begun, random, root)
    expect(getRightKeys(half.round)).toEqual([third, fifth])
    const isMajor = third - root === 4
    const wrong = press(half, random, isMajor ? third - 1 : third + 1, third, fifth)
    expect(wrong.round.results).toEqual([false])
    const [id] = begun.round.question.itemIds
    expect(wrong.progress[id]).toMatchObject({ answers: 1, mistakes: 1 })
  })

  it('counts every step of a melody on its own', () => {
    const random = createRandom(11)
    const begun = begin('melodies', random)
    const { notes, itemIds } = begun.round.question
    const { progress, round } = press(begun, random, notes[0], notes[1], 100, ...notes.slice(2))
    expect(round.results).toEqual([false])
    expect(round.missed).toEqual([itemIds[1]])
    expect(Object.values(progress).reduce((sum, own) => sum + own.answers, 0)).toBe(3)
  })
})

it('progress can be saved and merged', () => {
  const own = { 'up/3': { answers: 2, lastPlayed: 5, mistakes: 0.5 } }
  expect(parseEarProgress(JSON.parse(JSON.stringify(own)))).toEqual(own)
  expect(parseEarProgress({ 'up/3': { answers: 1, lastPlayed: 1, mistakes: 2 } })).toBeUndefined()
  const newer = { 'up/3': { answers: 1, lastPlayed: 9, mistakes: 0 } }
  expect(mergeEarProgress(own, newer)).toEqual(newer)
  expect(mergeEarProgress(newer, own)).toEqual(newer)
})
