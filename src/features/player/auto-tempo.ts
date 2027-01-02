import { clamp, round } from '@/utils'

/** What a pass through the loop meant for the tempo. 1 = the tempo of the song */
export type TempoChange = { accuracy: number; from: number; to: number }

const CLEAN_ACCURACY = 90
const FAILED_ACCURACY = 70
const FASTER = 0.05
const SLOWER = 0.1
const MIN_SPEED = 0.4
const MAX_SPEED = 1

export const isClean = (accuracy: number) => accuracy >= CLEAN_ACCURACY

/** Faster after a clean pass, slower after many mistakes. */
export function getNextSpeed(speed: number, accuracy: number): number {
  const change = isClean(accuracy) ? FASTER : accuracy < FAILED_ACCURACY ? -SLOWER : 0
  // Someone who chose a tempo beyond the limits keeps it until it has to change the other way.
  const min = Math.min(MIN_SPEED, speed)
  const max = Math.max(MAX_SPEED, speed)
  return round(clamp(speed + change, { min, max }), 2)
}
