import type { Song, SongMeasure } from '@/types'
import type { HandTracks } from './song-progress'

export type Section = { from: number; to: number }

/** How far a section of this many measures is from the usual length. */
const LENGTH_COSTS: Record<number, number> = { 1: 3, 2: 1.2, 3: 0.8, 4: 0, 5: 0.8, 6: 1.2, 7: 2 }
const MAX_LENGTH = Math.max(...Object.keys(LENGTH_COSTS).map(Number))
/** In a phrase with a pickup, the melody starts at most this much of a measure before the bar line. */
const MAX_PICKUP = 0.5
/** If a measure is empty for longer than this, it only has the pickup for the next one. */
const MAX_REST = 0.5
/** Two measures in a row are enough to recognize the start of a phrase that comes again. */
const MIN_REPEATED = 2
const REPEATED_BONUS = 0.6
/** So many measures in a row are a whole verse. */
const VERSE = 8
const VERSE_BONUS = 1.2
/** Nothing is cut in two if the melody rests or a note starts at the bar line. */
const CLEAN_BONUS = 0.2
/** Notes start at multiples of this part of a measure, which includes triplets. */
const GRID = 48
/** Longer notes don't make the end of a phrase any clearer. */
const MAX_GAP = 1

/** The times are counted in measures, starting with the first one. */
type MelodyNote = { start: number; end: number; midiNote: number }

/** The highest notes of the right hand, or of the left hand where the right one has none. */
function getMelody(song: Song, tracks: HandTracks, measures: SongMeasure[]): MelodyNote[] {
  const indices = new Map(measures.map(({ number }, i) => [number, i]))
  const hasRight = new Set(
    song.notes.filter(({ track }) => track === tracks.right).map(({ measure }) => measure),
  )
  const melody = new Map<number, MelodyNote>()
  for (const { track, measure, time, duration, midiNote } of song.notes) {
    const i = indices.get(measure)
    if (i === undefined || track !== (hasRight.has(measure) ? tracks.right : tracks.left)) continue
    const start = i + Math.round((GRID * (time - measures[i].time)) / measures[i].duration) / GRID
    const highest = melody.get(start)
    if (!highest || highest.midiNote < midiNote) {
      melody.set(start, { start, end: start + duration / measures[i].duration, midiNote })
    }
  }
  return [...melody.values()].sort((a, b) => a.start - b.start)
}

/** For each bar line, how long the melody pauses there, more than it does on average. */
function getGaps(melody: MelodyNote[], count: number): number[] {
  const gaps = Array.from({ length: count }, (_, bar) => {
    let longest = 0
    for (let i = 1; i < melody.length; i++) {
      const [last, next] = [melody[i - 1], melody[i]]
      const isClean = last.end <= bar + 0.02 && next.start >= bar
      const hasPickup = next.start <= bar && next.start >= bar - MAX_PICKUP
      if (last.start >= bar || (!isClean && !hasPickup)) continue
      const gap = Math.min(MAX_GAP, next.start - last.start)
      longest = Math.max(longest, gap + (isClean ? CLEAN_BONUS : 0))
    }
    return longest
  })
  const average = gaps.slice(1).reduce((sum, gap) => sum + gap, 0) / Math.max(1, count - 1)
  return gaps.map((gap) => gap - average)
}

const isPickup = (start: number) => start % 1 > MAX_REST

/** For each measure, a bonus if a part of the melody starts there that also comes elsewhere. */
function getRepeatedBonuses(melody: MelodyNote[], count: number): number[] {
  const texts = Array.from({ length: count }, () => '')
  for (const { start, midiNote } of melody) {
    const i = Math.floor(start)
    texts[i] += `${Math.round(GRID * (start - i))}:${midiNote} `
  }
  const isSame = (a: number, b: number) => !!texts[a] && texts[a] === texts[b]
  const bonuses = texts.map((_, i): number => {
    // A measure that is only repeated right away says nothing.
    if (isSame(i, i - 1)) return 0
    const lengths = texts.map((_, other) => {
      if (other === i || isSame(i - 1, other - 1)) return 0
      let length = 0
      while (length < VERSE && isSame(i + length, other + length)) length++
      return length
    })
    const longest = Math.max(...lengths)
    return longest < MIN_REPEATED ? 0 : longest < VERSE ? REPEATED_BONUS : VERSE_BONUS
  })
  // A phrase with a pickup starts with the measure after it.
  for (let i = count - 1; i > 0; i--) {
    const first = melody.find(({ start }) => start >= i - 1)
    if (!first || first.start >= i || !isPickup(first.start)) continue
    bonuses[i] = Math.max(bonuses[i], bonuses[i - 1])
    bonuses[i - 1] = 0
  }
  return bonuses
}

/**
 * Divides a song into sections of about four measures that start where a phrase starts. They always
 * consist of whole measures, so a pickup belongs to the section before, which leads back to the
 * start when it is repeated.
 *
 * Empty measures at the start and the end are left out.
 */
export function getSections(song: Song, tracks: HandTracks): Section[] {
  const hands = [tracks.left, tracks.right]
  const played = new Set(
    song.notes.filter(({ track }) => hands.includes(track)).map(({ measure }) => measure),
  )
  const first = song.measures.findIndex(({ number }) => played.has(number))
  if (first < 0) return []
  const measures = song.measures.slice(
    first,
    song.measures.findLastIndex(({ number }) => played.has(number)) + 1,
  )
  const count = measures.length
  const melody = getMelody(song, tracks, measures)
  const gaps = getGaps(melody, count)
  const bonuses = getRepeatedBonuses(melody, count)
  const start = melody[0]?.start ?? 0
  const pickup = start < 1 && isPickup(start) ? 1 : 0

  // The cheapest way to divide the measures before each bar line.
  const best: { cost: number; from: number }[] = [{ cost: 0, from: 0 }]
  for (let to = 1; to <= count; to++) {
    best[to] = { cost: Infinity, from: 0 }
    for (let from = Math.max(0, to - MAX_LENGTH - 1); from < to; from++) {
      const length = to - from - (from === 0 ? pickup : 0)
      const lengthCost = LENGTH_COSTS[length]
      if (lengthCost === undefined && count > 1) continue
      const bonus = from === 0 ? 0 : gaps[from] + bonuses[from]
      const cost = best[from].cost + (lengthCost ?? 0) - bonus
      if (cost < best[to].cost) best[to] = { cost, from }
    }
  }
  const sections: Section[] = []
  for (let to = count; to > 0; to = best[to].from) {
    sections.unshift({ from: measures[best[to].from].number, to: measures[to - 1].number })
  }
  return sections
}
