import type { SongNote } from '../../types'
import type { Finger } from './types'

/**
 * Suggests a fingering for one hand.
 *
 * MIDI files contain no fingering, so it is derived from the distance between keys: notes that
 * start together form a chord, every chord has a handful of possible finger combinations, and
 * dynamic programming finds the cheapest path through the piece. The spans and rules follow the
 * ergonomic model of Parncutt et al. (1997), "An ergonomic model of keyboard fingering for
 * melodic fragments", with an extra rule for notes that are still held down.
 */

// Notes starting within this many seconds of each other are played as one chord.
export const CHORD_WINDOW = 0.03
// Moving the hand gets easier during a rest. At this length it is free.
const FREE_MOVE_GAP = 1.2
const MAX_CHORD_NOTES = 5
const IMPOSSIBLE = 60
// Sliding one finger to another key breaks the legato.
const SAME_FINGER_COST = 14
// Between separate keys the hand can open up and travel, so wide steps don't cost more than this.
const MAX_STRETCH_COST = 11

type Span = [
  minPractical: number,
  minComfort: number,
  minRelaxed: number,
  maxRelaxed: number,
  maxComfort: number,
  maxPractical: number,
]
// Semitones from the lower-numbered to the higher-numbered finger of a right hand.
export const SPANS: Record<string, Span> = {
  '12': [-5, -3, 1, 5, 8, 10],
  '13': [-4, -2, 3, 7, 10, 12],
  '14': [-3, -1, 5, 9, 12, 14],
  '15': [-1, 1, 7, 10, 13, 15],
  '23': [1, 1, 1, 2, 3, 5],
  '24': [1, 1, 3, 4, 5, 7],
  '25': [2, 2, 5, 6, 8, 10],
  '34': [1, 1, 1, 2, 2, 4],
  '35': [1, 1, 3, 4, 5, 7],
  '45': [1, 1, 1, 2, 3, 5],
}

type Group = { notes: SongNote[]; pitches: number[]; start: number; end: number }
type Option = { fingers: Finger[]; cost: number }

const isBlackKey = (pitch: number) => [1, 3, 6, 8, 10].includes(((pitch % 12) + 12) % 12)

/** Combinations of `size` fingers in ascending order. */
function combinations(size: number, from = 1): Finger[][] {
  if (size === 0) return [[]]
  const result: Finger[][] = []
  for (let f = from; f <= 6 - size; f++) {
    for (const rest of combinations(size - 1, f + 1)) result.push([f as Finger, ...rest])
  }
  return result
}
const COMBINATIONS = [0, 1, 2, 3, 4, 5].map((size) => combinations(size))

/** Cost of playing pitch p1 with finger f1 and p2 with f2. Pitches are mirrored for the left. */
function pairCost(f1: Finger, p1: number, f2: Finger, p2: number, simultaneous: boolean): number {
  if (f1 === f2) {
    return p1 === p2 ? 0 : SAME_FINGER_COST + Math.min(Math.abs(p2 - p1), 12) * 0.5
  }
  // Same key with another finger: possible, but pointless.
  if (p1 === p2) return 3

  const [low, high] = f1 < f2 ? [f1, f2] : [f2, f1]
  const distance = f1 < f2 ? p2 - p1 : p1 - p2
  const span = SPANS[`${low}${high}`]
  const withThumb = low === 1
  let cost = 0

  if (distance < span[0]) cost += 10 + (span[0] - distance)
  if (distance > span[5]) cost += 10 + (distance - span[5])
  if (distance < span[1]) cost += 2 * (span[1] - distance)
  if (distance > span[4]) cost += 2 * (distance - span[4])
  if (distance < span[2]) cost += (withThumb ? 1 : 2) * (span[2] - distance)
  if (distance > span[3]) cost += (withThumb ? 1 : 2) * (distance - span[3])

  // Fingers can't cross inside a chord.
  if (simultaneous) return distance < 0 ? IMPOSSIBLE : cost
  if (distance > 0) cost = Math.min(cost, MAX_STRETCH_COST + distance * 0.1)

  if (low === 3 && high === 4) cost += 1
  if ((f1 === 3 && f2 === 4) || (f1 === 4 && f2 === 3)) {
    const [p3, p4] = f1 === 3 ? [p1, p2] : [p2, p1]
    if (!isBlackKey(p3) && isBlackKey(p4)) cost += 0.5
  }
  // Passing the thumb under the hand, or the hand over the thumb.
  if (withThumb && distance < 0) {
    const thumb = f1 === 1 ? p1 : p2
    const other = f1 === 1 ? p2 : p1
    cost += isBlackKey(thumb) ? (isBlackKey(other) ? 1 : 3) : isBlackKey(other) ? 0 : 1
  }
  return cost
}

function singleCost(f: Finger, pitch: number, neighbors: number[]): number {
  let cost = f === 4 ? 0.4 : f === 5 ? 0.3 : 0
  if (isBlackKey(pitch) && (f === 1 || f === 5)) {
    cost += 1
    if (neighbors.some((p) => !isBlackKey(p))) cost += 1
  }
  return cost
}

/** Cost of the movement between two consecutive chords. */
function moveCost(a: Group, aFingers: Finger[], b: Group, bFingers: Finger[]): number {
  let sum = 0
  let weight = 0
  let held = 0
  for (let i = 0; i < a.pitches.length; i++) {
    // Overlaps of a few milliseconds are just legato playing.
    const overlap = a.notes[i].time + a.notes[i].duration - b.start
    const isHeld = overlap > Math.min(0.08, a.notes[i].duration / 3)
    for (let j = 0; j < b.pitches.length; j++) {
      const samePitch = a.pitches[i] === b.pitches[j]
      if (isHeld && !samePitch) {
        // The finger is busy. The others have to reach from the held key.
        held +=
          aFingers[i] === bFingers[j]
            ? IMPOSSIBLE
            : pairCost(aFingers[i], a.pitches[i], bFingers[j], b.pitches[j], true)
      }
      sum += pairCost(aFingers[i], a.pitches[i], bFingers[j], b.pitches[j], false)
      weight++
    }
  }
  const gap = Math.max(0, b.start - a.end)
  const ease = Math.max(0, 1 - gap / FREE_MOVE_GAP)
  return (sum / weight) * ease + Math.min(held, IMPOSSIBLE)
}

/** Cost of the hand shifting its position across three consecutive single notes. */
function shiftCost(a: Group, fa: Finger[], b: Group, fb: Finger[], c: Group, fc: Finger[]) {
  if (a.pitches.length > 1 || b.pitches.length > 1 || c.pitches.length > 1) return 0
  if (c.start - a.end > FREE_MOVE_GAP) return 0
  const [pa, pb, pc] = [a.pitches[0], b.pitches[0], c.pitches[0]]
  // Coming back to a key with another finger.
  if (pa === pc) return fa[0] === fc[0] ? 0 : 1
  // A different key with the same finger means that the hand jumped.
  if (fa[0] === fc[0]) return 2
  const [low, high] = fa[0] < fc[0] ? [fa[0], fc[0]] : [fc[0], fa[0]]
  const distance = fa[0] < fc[0] ? pc - pa : pa - pc
  const span = SPANS[`${low}${high}`]
  const isFullShift =
    fb[0] === 1 && (pb - pa) * (pc - pb) > 0 && (distance < span[0] || distance > span[5])
  let cost = isFullShift ? 1 : 0
  if (distance < span[1]) cost += 1 + 0.5 * Math.min(span[1] - distance, 6)
  if (distance > span[4]) cost += 1 + 0.5 * Math.min(distance - span[4], 6)
  // 3, 4 and 5 in a row are tiring.
  if (fa[0] >= 3 && fb[0] >= 3 && fc[0] >= 3) cost += 0.2
  return cost
}

function groupNotes(notes: SongNote[], toPitch: (note: SongNote) => number): Group[] {
  const sorted = [...notes].sort((a, b) => a.time - b.time || toPitch(a) - toPitch(b))
  const groups: SongNote[][] = []
  for (const note of sorted) {
    const group = groups[groups.length - 1]
    if (group && note.time - group[0].time <= CHORD_WINDOW) group.push(note)
    else groups.push([note])
  }
  return groups.map((group) => {
    group.sort((a, b) => toPitch(a) - toPitch(b))
    return {
      notes: group,
      pitches: group.map(toPitch),
      start: group[0].time,
      end: Math.max(...group.map((n) => n.time + n.duration)),
    }
  })
}

function getOptions(
  group: Group,
  neighbors: number[],
  getFixed: (note: SongNote) => Finger | undefined,
): Option[] {
  const fixed = group.notes.map(getFixed)
  let candidates = COMBINATIONS[group.pitches.length]
  if (fixed.some(Boolean)) {
    const matching = candidates.filter((c) => fixed.every((f, i) => !f || c[i] === f))
    // Manual fingers always win, even when they cross.
    candidates =
      matching.length > 0
        ? matching
        : candidates.map((c) => c.map((finger, i) => fixed[i] ?? finger) as Finger[])
  }
  return candidates.map((fingers) => {
    let cost = 0
    fingers.forEach((finger, i) => {
      cost += singleCost(finger, group.pitches[i], group.pitches.length > 1 ? [] : neighbors)
      if (i > 0) {
        cost += pairCost(fingers[i - 1], group.pitches[i - 1], finger, group.pitches[i], true)
      }
    })
    if (fingers.length > 2) {
      const last = fingers.length - 1
      cost += pairCost(fingers[0], group.pitches[0], fingers[last], group.pitches[last], true)
    }
    return { fingers, cost }
  })
}

/**
 * @param transpose semitones, because black and white keys trade places when transposing
 * @param getFixed returns the finger for notes which were corrected by hand
 */
export function inferFingering(
  notes: SongNote[],
  hand: 'left' | 'right',
  transpose = 0,
  getFixed: (note: SongNote) => Finger | undefined = () => undefined,
): Map<SongNote, Finger> {
  const result = new Map<SongNote, Finger>()
  // The left hand is a mirrored right hand. Mirroring around D keeps black keys black.
  const toPitch = (note: SongNote) =>
    hand === 'right' ? note.midiNote + transpose : 124 - (note.midiNote + transpose)

  const groups = groupNotes(notes, toPitch)
  for (const group of groups) {
    // Two notes on the same key are one finger.
    const extra = group.notes.filter((_, i) => i > 0 && group.pitches[i] === group.pitches[i - 1])
    if (extra.length > 0) {
      group.notes = group.notes.filter((n) => !extra.includes(n))
      group.pitches = group.notes.map(toPitch)
    }
    // More keys than fingers: nobody can play this, so leave the middle ones unassigned.
    while (group.notes.length > MAX_CHORD_NOTES) {
      const middle = Math.floor(group.notes.length / 2)
      group.notes.splice(middle, 1)
      group.pitches.splice(middle, 1)
    }
  }
  if (groups.length === 0) return result

  const options = groups.map((group, i) => {
    const neighbors = [groups[i - 1], groups[i + 1]].flatMap((g) => g?.pitches ?? [])
    return getOptions(group, neighbors, getFixed)
  })

  // costs[p][c]: cheapest way to end with option p for the previous chord and c for the current.
  let costs: number[][] = [options[0].map((o) => o.cost)]
  const parents: number[][][] = []
  for (let i = 1; i < groups.length; i++) {
    const [prev, curr] = [options[i - 1], options[i]]
    const before = i > 1 ? options[i - 2] : [null]
    const nextCosts = prev.map(() => new Array<number>(curr.length).fill(Infinity))
    const nextParents = prev.map(() => new Array<number>(curr.length).fill(0))
    for (let p = 0; p < prev.length; p++) {
      for (let c = 0; c < curr.length; c++) {
        const base =
          curr[c].cost + moveCost(groups[i - 1], prev[p].fingers, groups[i], curr[c].fingers)
        for (let b = 0; b < before.length; b++) {
          const option = before[b]
          const shift = option
            ? shiftCost(
                groups[i - 2],
                option.fingers,
                groups[i - 1],
                prev[p].fingers,
                groups[i],
                curr[c].fingers,
              )
            : 0
          const total = costs[b][p] + base + shift
          if (total < nextCosts[p][c]) {
            nextCosts[p][c] = total
            nextParents[p][c] = b
          }
        }
      }
    }
    costs = nextCosts
    parents[i] = nextParents
  }

  // Walk back from the cheapest end.
  let bestPrev = 0
  let best = 0
  costs.forEach((row, p) =>
    row.forEach((cost, c) => {
      if (cost < costs[bestPrev][best]) [bestPrev, best] = [p, c]
    }),
  )
  for (let i = groups.length - 1; i >= 0; i--) {
    groups[i].notes.forEach((note, n) => result.set(note, options[i][best].fingers[n]))
    if (i === 0) break
    const before = parents[i][bestPrev][best]
    best = bestPrev
    bestPrev = before
  }

  // Duplicated keys share the finger of their twin.
  const byKey = new Map<string, Finger>()
  for (const [note, finger] of result) {
    byKey.set(`${note.midiNote}:${Math.round(note.time / CHORD_WINDOW)}`, finger)
  }
  for (const note of notes) {
    if (result.has(note)) continue
    const twin = byKey.get(`${note.midiNote}:${Math.round(note.time / CHORD_WINDOW)}`)
    const finger = getFixed(note) ?? twin
    if (finger) result.set(note, finger)
  }
  return result
}
