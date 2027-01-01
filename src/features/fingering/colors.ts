import type { Finger } from './types'

export const FINGERS: Finger[] = [1, 2, 3, 4, 5]
export const FINGER_NAMES: Record<Finger, string> = {
  1: 'Thumb',
  2: 'Index',
  3: 'Middle',
  4: 'Ring',
  5: 'Little',
}

// The same finger keeps the same hue in both hands (as on touch-typing charts). The left hand
// uses the deeper shade, so that all ten fingers still have a color of their own.
export const FINGER_COLORS: Record<'left' | 'right', Record<Finger, string>> = {
  right: { 1: '#f0525f', 2: '#f5a524', 3: '#3fbf6b', 4: '#3b9eff', 5: '#b57bff' },
  left: { 1: '#b3202f', 2: '#a86100', 3: '#187a3c', 4: '#1659b8', 5: '#7432c9' },
}

/** Readable text color on top of a finger color. */
export function getFingerTextColor(hand: 'left' | 'right'): string {
  return hand === 'left' ? '#ffffff' : '#111111'
}

export function hexToRgbTriplet(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  return `${n >> 16},${(n >> 8) & 255},${n & 255}`
}
