import type { SongNote } from '../../types'
import { FINGERS } from './colors'
import { CHORD_WINDOW, SPANS } from './infer'
import type { Finger, FingerMap } from './types'

export type HandShift = {
  /** The key where the finger was, or would have been, before the shift. Includes transposition. */
  fromMidi: number
  /** Distance in white keys. A move that starts or ends on a black key is rounded up. */
  keys: number
}

// White keys have whole numbers. Black keys are halfway between their neighbors.
const KEY_POSITIONS = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6]
const WHITE_KEYS = [0, 2, 4, 5, 7, 9, 11]
const getKeyPosition = (midi: number) => Math.floor(midi / 12) * 7 + KEY_POSITIONS[midi % 12]
const getWhiteKey = (position: number) =>
  Math.floor(position / 7) * 12 + WHITE_KEYS[((position % 7) + 7) % 7]
const countKeys = (from: number, to: number) =>
  Math.ceil(Math.abs(getKeyPosition(to) - getKeyPosition(from)))

type Played = { note: SongNote; finger: Finger; midi: number }

function groupChords(played: Played[]): Played[][] {
  const groups: Played[][] = []
  for (const item of [...played].sort((a, b) => a.note.time - b.note.time)) {
    const group = groups[groups.length - 1]
    if (group && item.note.time - group[0].note.time <= CHORD_WINDOW) group.push(item)
    else groups.push([item])
  }
  return groups
}

/**
 * Finds where a hand moves to a new position. The result has one note per shift: the one whose
 * finger leads the way, which is the thumb if it takes part.
 */
export function getHandShifts(fingers: FingerMap, transpose = 0): Map<SongNote, HandShift> {
  const shifts = new Map<SongNote, HandShift>()
  for (const hand of ['left', 'right'] as const) {
    const direction = hand === 'right' ? 1 : -1
    const played: Played[] = []
    for (const [note, assignment] of fingers) {
      if (assignment.hand !== hand) continue
      played.push({ note, finger: assignment.finger, midi: note.midiNote + transpose })
    }

    // The keys of the fingers that were used since the last shift.
    let position = new Map<Finger, number>()
    const getNearest = (finger: Finger) =>
      FINGERS.filter((f) => position.has(f)).sort(
        (a, b) => Math.abs(a - finger) - Math.abs(b - finger),
      )[0]

    /** Semitones from another finger. Negative means that the fingers cross. */
    const getReach = ({ finger, midi }: Played, other: Finger) => {
      return (midi - position.get(other)!) * direction * Math.sign(finger - other)
    }
    /** The nearest finger that can't have stayed on its key while this one plays. */
    const getConflict = (item: Played, isThumbStaying: boolean) => {
      const { finger } = item
      const nearest = getNearest(finger)
      // While the thumb stays, the others can spread out.
      const others = isThumbStaying
        ? [nearest]
        : FINGERS.filter((f) => position.has(f) && f !== finger)
      return others
        .sort((a, b) => Math.abs(a - finger) - Math.abs(b - finger))
        .find((other) => {
          const span = SPANS[`${Math.min(finger, other)}${Math.max(finger, other)}`]
          const reach = getReach(item, other)
          return reach < 0 || reach > span[5]
        })
    }
    const isThumbStaying = (group: Played[]) =>
      group.some((n) => n.finger === 1 && n.midi === position.get(1))
    const isShift = (item: Played, group: Played[]) => {
      const { finger, midi } = item
      const known = position.get(finger)
      if (known !== undefined) {
        if (finger === 1) return known !== midi
        // The others can stretch by a key, or further while the thumb stays where it is.
        return !isThumbStaying(group) && countKeys(known, midi) > 1
      }
      return getConflict(item, isThumbStaying(group)) !== undefined
    }
    const getOrigin = (item: Played, group: Played[]) => {
      const { finger } = item
      const known = position.get(finger)
      if (known !== undefined) return known
      const other = getConflict(item, isThumbStaying(group)) ?? getNearest(finger)
      const otherPosition = Math.floor(getKeyPosition(position.get(other)!))
      return getWhiteKey(otherPosition + (finger - other) * direction)
    }

    const addShift = (lead: Played, fromMidi: number) => {
      const keys = countKeys(fromMidi, lead.midi)
      if (keys > 0) shifts.set(lead.note, { fromMidi, keys })
    }
    const groups = groupChords(played)
    // Where the fingers were before they took turns on the same key.
    let beforeTurns: Map<Finger, number> | undefined
    groups.forEach((group, i) => {
      let isNewPosition = false
      if (position.size > 0) {
        const moved = group.filter((item) => isShift(item, group))
        if (moved.length > 0) {
          const lead = moved.reduce((a, b) => (b.finger < a.finger ? b : a))
          addShift(lead, getOrigin(lead, group))
          isNewPosition = true
          beforeTurns = undefined
        } else {
          // Changing the finger on the same key moves the hand, too.
          isNewPosition = group.some(
            (n) => !position.has(n.finger) && getReach(n, getNearest(n.finger)) === 0,
          )
          if (isNewPosition) beforeTurns ??= position
        }
      }
      if (isNewPosition) position = new Map()
      for (const { finger, midi } of group) {
        if (!position.has(finger)) position.set(finger, midi)
      }
      // While the key repeats, the hand isn't going anywhere yet. The last one shows the way.
      const isRepeating = groups[i + 1]?.every(({ midi }) => group.some((n) => n.midi === midi))
      if (beforeTurns && !isRepeating) {
        if (i < groups.length - 1) {
          const lead = group.reduce((a, b) => (b.finger < a.finger ? b : a))
          const after = position
          position = beforeTurns
          addShift(lead, getOrigin(lead, group))
          position = after
        }
        beforeTurns = undefined
      }
    })
  }
  return shifts
}
