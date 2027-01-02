import {
  combineDevices,
  DETAIL_DAYS,
  getFingerTrends,
  getItems,
  getWeeks,
  mergeHistory,
  parseHistory,
  recordRun,
  recordSeconds,
  type HistoryRun,
  type PracticeHistory,
} from './history'

/** A Saturday. */
const NOW = new Date(2027, 0, 2, 18).getTime()
const daysAgo = (days: number) => new Date(2027, 0, 2 - days, 18).getTime()
const run: HistoryRun = {
  played: 40,
  mistakes: 4,
  fingers: { 'left-1': [20, 4], 'right-2': [20, 0] },
  isComplete: true,
  speed: 1,
  waiting: false,
}
const play = (history: PracticeHistory, changes: Partial<HistoryRun> = {}, now = NOW, id = 'a') =>
  recordRun(history, 'x', id, { ...run, ...changes }, now)
const getPoints = (history: PracticeHistory) => getItems(combineDevices(history))[0]?.points

describe('the history of practicing', () => {
  it('keeps the best complete run of each day', () => {
    let history = play({}, { speed: 0.6, mistakes: 0 })
    expect(getPoints(history)).toEqual([{ day: '2027-01-02', runs: 1, accuracy: 100, speed: 60 }])
    history = play(history)
    history = play(history, { mistakes: 20, speed: 1.5 })
    history = play(history, { mistakes: 0, isComplete: false })
    history = play(history, { mistakes: 0, waiting: true })
    expect(getPoints(history)).toEqual([{ day: '2027-01-02', runs: 5, accuracy: 90, speed: 100 }])
  })

  it('has no tempo if the app always waited, and nothing without a complete run', () => {
    expect(getPoints(play({}, { waiting: true }))).toEqual([
      { day: '2027-01-02', runs: 1, accuracy: 90 },
    ])
    expect(getPoints(play({}, { isComplete: false }))).toBeUndefined()
    expect(play({}, { played: 0 })).toEqual({})
  })

  it('sorts items by the last day and points by time', () => {
    let history = play({}, {}, NOW, 'new')
    history = play(history, {}, daysAgo(9), 'new')
    history = play(history, {}, daysAgo(3), 'old')
    const items = getItems(combineDevices(history))
    expect(items.map(({ id }) => id)).toEqual(['new', 'old'])
    expect(items[0].points.map(({ day }) => day)).toEqual(['2026-12-24', '2027-01-02'])
  })

  it('adds up the time of each week from Monday on', () => {
    let history: PracticeHistory = {}
    // Saturday, Monday, the Sunday before, and too long ago
    for (const days of [0, 5, 6, 30]) history = recordSeconds(history, 'x', 60, daysAgo(days))
    history = recordSeconds(history, 'y', 30, NOW)
    expect(getWeeks(combineDevices(history), NOW, 3)).toEqual([
      { start: '2026-12-14', seconds: 0, days: 0 },
      { start: '2026-12-21', seconds: 60, days: 1 },
      { start: '2026-12-28', seconds: 150, days: 2 },
    ])
  })

  it('compares the fingers with the four weeks before', () => {
    let history = play({}, { fingers: { 'left-1': [50, 20], 'right-2': [19, 1] } }, daysAgo(28))
    history = play(history, { fingers: { 'left-1': [20, 20] } }, daysAgo(56))
    history = play(history, {}, daysAgo(27))
    const trends = getFingerTrends(combineDevices(history), NOW)
    expect(trends.length).toBe(10)
    expect(trends.find(({ key }) => key === 'left-1')).toEqual({
      key: 'left-1',
      recent: 20,
      before: 40,
    })
    expect(trends.find(({ key }) => key === 'right-2')).toEqual({
      key: 'right-2',
      recent: 0,
      before: undefined,
    })
  })

  it('merges without counting anything twice', () => {
    const before = recordSeconds(play({}), 'x', 60, NOW)
    const after = play(before)
    expect(mergeHistory(after, before)).toEqual(after)
    expect(mergeHistory(before, after)).toEqual(after)
    expect(mergeHistory(after, after)).toEqual(after)
    const other = recordSeconds({}, 'y', 30, NOW)
    const merged = mergeHistory(after, other)
    expect(mergeHistory(merged, other)).toEqual(merged)
    expect(combineDevices(merged)['2027-01-02'].seconds).toBe(90)
  })

  it('keeps only the time of old days', () => {
    const old = recordSeconds(
      play({}, {}, daysAgo(DETAIL_DAYS + 1)),
      'x',
      60,
      daysAgo(DETAIL_DAYS + 1),
    )
    const history = play(play(old, {}, daysAgo(DETAIL_DAYS)))
    const days = Object.values(history.x)
    expect(days.map((day) => !!day.items)).toEqual([false, true, true])
    expect(days[0]).toEqual({ seconds: 60 })
  })

  it('stays small after a year with ten items every day', () => {
    let history: PracticeHistory = {}
    const fingers = Object.fromEntries(
      ['left', 'right'].flatMap((hand) =>
        [1, 2, 3, 4, 5].map((finger) => [`${hand}-${finger}`, [123, 12] as [number, number]]),
      ),
    )
    for (let day = 0; day < 365; day += 5) {
      for (let item = 0; item < 10; item++) {
        history = play(history, { fingers }, daysAgo(day), `five-fingers-mirrored-${item}.mid`)
      }
    }
    expect(5 * JSON.stringify(history).length).toBeLessThan(500_000)
  })

  it('checks a history from a file', () => {
    const history = recordSeconds(play(play({}), { waiting: true }), 'y', 10, NOW)
    expect(parseHistory(JSON.parse(JSON.stringify(history)))).toEqual(history)
    const day = (value: unknown) => ({ x: { '2027-01-02': value } })
    for (const broken of [
      null,
      [],
      { x: null },
      { x: { today: { seconds: 1 } } },
      day({}),
      day({ seconds: -1 }),
      day({ seconds: 1, items: { a: {} } }),
      day({ seconds: 1, items: { a: { runs: 1, best: [101, 100] } } }),
      day({ seconds: 1, fingers: { 'left-6': [1, 0] } }),
      day({ seconds: 1, fingers: { 'left-1': [1, 2] } }),
    ]) {
      expect(parseHistory(broken)).toBeUndefined()
    }
  })
})
