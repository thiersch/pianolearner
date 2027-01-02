import { getDay } from '@/features/session/days'

/**
 * The best complete run of a day, in percent. The speed is 0 if the app waited for the right keys,
 * because then the tempo says nothing.
 */
type Best = [accuracy: number, speed: number]
/** How often something was played on a day, also in part. */
type ItemDay = { runs: number; best?: Best }
/** How many notes a finger had to play, and how many went wrong. */
type FingerDay = [played: number, mistakes: number]

export type DayHistory = {
  /** How long the user practiced. */
  seconds: number
  /** By the id of the exercise, or the one of the song from `getSettingsId`. */
  items?: Record<string, ItemDay>
  /** By hand and finger, e.g. 'left-1'. */
  fingers?: Record<string, FingerDay>
}
/** By day in local time, e.g. '2027-01-02'. */
export type DaysHistory = Record<string, DayHistory>
/**
 * Each device only adds to its own days. So loading the same backup twice counts nothing twice,
 * while practice on two devices on the same day adds up.
 */
export type PracticeHistory = Record<string, DaysHistory>

export type HistoryRun = {
  played: number
  mistakes: number
  fingers: Record<string, FingerDay>
  /** With all notes of both hands. Otherwise it can't be compared with other runs. */
  isComplete: boolean
  /** 1 is the normal tempo. */
  speed: number
  waiting: boolean
}

/** Older days only keep the time, which limits the history to a few hundred kilobytes. */
export const DETAIL_DAYS = 400
export const FINGER_DAYS = 28
/** With fewer notes, a single slip would change a lot. */
const MIN_FINGER_NOTES = 20

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const mapRecord = <T, R>(record: Record<string, T>, map: (value: T, key: string) => R) =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, map(value, key)]))

/** So many days before. Going back must work when the clocks change, too. */
function getDayBefore(now: number, days: number): string {
  const date = new Date(now)
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - days)
  return getDay(date.getTime())
}

/** Being accurate counts more than being fast. */
const getScore = ([accuracy, speed]: Best) => accuracy * accuracy * speed
function getBetter(a: Best | undefined, b: Best | undefined): Best | undefined {
  if (!a || !b) return a ?? b
  const difference = getScore(b) - getScore(a) || b[0] - a[0]
  return difference > 0 ? b : a
}

function addItem(a: ItemDay | undefined, b: ItemDay): ItemDay {
  if (!a) return b
  const best = getBetter(a.best, b.best)
  return { runs: a.runs + b.runs, ...(best && { best }) }
}

function addDay(a: DayHistory, b: DayHistory): DayHistory {
  const items = { ...a.items }
  for (const [id, item] of Object.entries(b.items ?? {})) items[id] = addItem(items[id], item)
  const fingers = { ...a.fingers }
  for (const [key, [played, mistakes]] of Object.entries(b.fingers ?? {})) {
    const before = fingers[key] ?? [0, 0]
    fingers[key] = [before[0] + played, before[1] + mistakes]
  }
  return {
    seconds: a.seconds + b.seconds,
    ...(Object.keys(items).length > 0 && { items }),
    ...(Object.keys(fingers).length > 0 && { fingers }),
  }
}

/** Keeps only the time of days that are long ago. */
function shorten(days: DaysHistory, now: number): DaysHistory {
  const oldest = getDayBefore(now, DETAIL_DAYS)
  return mapRecord(days, (day, key) => (key < oldest ? { seconds: day.seconds } : day))
}

function addToToday(history: PracticeHistory, device: string, added: DayHistory, now: number) {
  const days = history[device] ?? {}
  const today = getDay(now)
  const day = addDay(days[today] ?? { seconds: 0 }, added)
  return { ...history, [device]: shorten({ ...days, [today]: day }, now) }
}

export const recordSeconds = (
  history: PracticeHistory,
  device: string,
  seconds: number,
  now: number,
): PracticeHistory => addToToday(history, device, { seconds }, now)

export function recordRun(
  history: PracticeHistory,
  device: string,
  id: string,
  { played, mistakes, fingers, isComplete, speed, waiting }: HistoryRun,
  now: number,
): PracticeHistory {
  if (played === 0) return history
  const accuracy = Math.floor((100 * (played - mistakes)) / played)
  const best: Best = [accuracy, waiting ? 0 : Math.round(100 * speed)]
  const item: ItemDay = { runs: 1, ...(isComplete && { best }) }
  return addToToday(history, device, { seconds: 0, items: { [id]: item }, fingers }, now)
}

const countRuns = ({ items = {} }: DayHistory) =>
  Object.values(items).reduce((sum, { runs }) => sum + runs, 0)

/** Days of the same device only ever grow, so the one with more is newer. */
function getNewer(own: DayHistory, loaded: DayHistory): DayHistory {
  const difference = loaded.seconds - own.seconds || countRuns(loaded) - countRuns(own)
  return difference > 0 ? loaded : own
}

export function mergeHistory(own: PracticeHistory, loaded: PracticeHistory): PracticeHistory {
  const merged = { ...own }
  for (const [device, days] of Object.entries(loaded)) {
    const ownDays = { ...merged[device] }
    for (const [key, day] of Object.entries(days)) {
      ownDays[key] = ownDays[key] ? getNewer(ownDays[key], day) : day
    }
    merged[device] = ownDays
  }
  return merged
}

/** Checks a history from a file. Returns undefined if anything about it is wrong. */
export function parseHistory(value: unknown): PracticeHistory | undefined {
  const isCount = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0
  const isPair = (x: unknown): x is number[] =>
    Array.isArray(x) && x.length === 2 && x.every(isCount)
  const isItem = (x: unknown) =>
    isRecord(x) && isCount(x.runs) && (x.best === undefined || (isPair(x.best) && x.best[0] <= 100))
  const isFinger = (x: unknown, key: string) =>
    /^(left|right)-[1-5]$/.test(key) && isPair(x) && x[1] <= x[0]
  const isEvery = (x: unknown, check: (value: unknown, key: string) => boolean) =>
    isRecord(x) && Object.entries(x).every(([key, value]) => check(value, key))
  const isDay = (x: unknown, key: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(key) &&
    isRecord(x) &&
    isCount(x.seconds) &&
    (x.items === undefined || isEvery(x.items, isItem)) &&
    (x.fingers === undefined || isEvery(x.fingers, isFinger))
  return isEvery(value, (days) => isEvery(days, isDay)) ? (value as PracticeHistory) : undefined
}

/** The days of all devices together. */
export function combineDevices(history: PracticeHistory): DaysHistory {
  const combined: DaysHistory = {}
  for (const days of Object.values(history)) {
    for (const [key, day] of Object.entries(days)) {
      combined[key] = combined[key] ? addDay(combined[key], day) : day
    }
  }
  return combined
}

export type Week = { /** The Monday. */ start: string; seconds: number; days: number }

/** The last weeks up to the current one, also those without practice. */
export function getWeeks(days: DaysHistory, now: number, count: number): Week[] {
  const daysSinceMonday = (new Date(now).getDay() + 6) % 7
  return Array.from({ length: count }, (_, i) => {
    const first = daysSinceMonday + 7 * (count - 1 - i)
    const keys = Array.from({ length: 7 }, (_, day) => getDayBefore(now, first - day))
    const practiced = keys.flatMap((key) => days[key] ?? [])
    return {
      start: keys[0],
      seconds: practiced.reduce((sum, { seconds }) => sum + seconds, 0),
      days: practiced.length,
    }
  })
}

export type ItemHistory = {
  id: string
  lastDay: string
  /** The days with a complete run, oldest first. Without speed if the app waited. */
  points: { day: string; runs: number; accuracy: number; speed?: number }[]
}

/** Everything that was played completely at least once, the most recent first. */
export function getItems(days: DaysHistory): ItemHistory[] {
  const items = new Map<string, ItemHistory>()
  for (const [day, { items: played = {} }] of Object.entries(days).sort(([a], [b]) =>
    a < b ? -1 : 1,
  )) {
    for (const [id, { runs, best }] of Object.entries(played)) {
      if (!best) continue
      const item = items.get(id) ?? { id, lastDay: day, points: [] }
      const [accuracy, speed] = best
      item.lastDay = day
      item.points.push({ day, runs, accuracy, ...(speed > 0 && { speed }) })
      items.set(id, item)
    }
  }
  return [...items.values()].sort((a, b) => (a.lastDay > b.lastDay ? -1 : 1))
}

/** In percent of the notes. Undefined if there were too few. */
export type FingerTrend = { key: string; recent?: number; before?: number }

/** How often each finger went wrong in the last four weeks, and in the four weeks before. */
export function getFingerTrends(days: DaysHistory, now: number): FingerTrend[] {
  const getShares = (from: string, until: string) => {
    const inRange = Object.entries(days).filter(([key]) => key > from && key <= until)
    const { fingers = {} } = inRange.reduce((sum, [, day]) => addDay(sum, day), {
      seconds: 0,
    } as DayHistory)
    return (key: string) => {
      const [played, mistakes] = fingers[key] ?? [0, 0]
      return played < MIN_FINGER_NOTES ? undefined : Math.round((100 * mistakes) / played)
    }
  }
  const middle = getDayBefore(now, FINGER_DAYS)
  const getRecent = getShares(middle, getDay(now))
  const getBefore = getShares(getDayBefore(now, 2 * FINGER_DAYS), middle)
  return ['left', 'right'].flatMap((hand) =>
    (hand === 'left' ? [5, 4, 3, 2, 1] : [1, 2, 3, 4, 5]).map((finger) => {
      const key = `${hand}-${finger}`
      return { key, recent: getRecent(key), before: getBefore(key) }
    }),
  )
}
