/** Days with practice in local time, e.g. '2027-01-02', sorted and without duplicates. */
export type PracticeDays = string[]

const format = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')

export const getDay = (time: number) => format(new Date(time))

export const mergeDays = (a: PracticeDays, b: PracticeDays): PracticeDays =>
  [...new Set([...a, ...b])].sort()

/** Days in a row until today. As long as today is missing, the days until yesterday count. */
export function getStreak(days: PracticeDays, now: number): number {
  const practiced = new Set(days)
  const date = new Date(now)
  // Going back a day must work when the clocks change, too.
  date.setHours(12, 0, 0, 0)
  if (!practiced.has(format(date))) date.setDate(date.getDate() - 1)
  let streak = 0
  while (practiced.has(format(date))) {
    streak++
    date.setDate(date.getDate() - 1)
  }
  return streak
}

/** Checks days from a file. Returns undefined if anything about them is wrong. */
export function parseDays(value: unknown): PracticeDays | undefined {
  const isDay = (day: unknown) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
  return Array.isArray(value) && value.every(isDay) ? mergeDays(value, []) : undefined
}
