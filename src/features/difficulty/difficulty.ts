// Since this is called from scripts as well, we need to use relative paths.
import type { Song, SongNote } from '../../types'
import { CHORD_WINDOW } from '../fingering/infer'
import { parserInferHands } from '../parsers/utils'
import { isBlack } from '../theory'

/** Long enough that a single fast run doesn't decide. */
const WINDOW_SECONDS = 4
/** The harder parts of a song count, but not only the hardest one. */
const PERCENTILE = 0.8
/** Semitones that the hand reaches without moving. */
const REACH = 7
const MAX_JUMP = 12
/** Shorter songs are easier to learn, up to this length. */
const LONG_SECONDS = 180

type Group = { time: number; pitches: number[] }

/** Keys that go down together. */
function groupNotes(notes: SongNote[]): Group[] {
  const groups: Group[] = []
  for (const { time, midiNote } of [...notes].sort((a, b) => a.time - b.time)) {
    const last = groups[groups.length - 1]
    if (last && time - last.time <= CHORD_WINDOW) last.pitches.push(midiNote)
    else groups.push({ time, pitches: [midiNote] })
  }
  return groups
}

/** How far the hand has to move, beyond what it reaches anyway. */
function getJump(from: Group, to: Group): number {
  const low = Math.min(...from.pitches, ...to.pitches)
  const high = Math.max(...from.pitches, ...to.pitches)
  return Math.min(MAX_JUMP, Math.max(0, high - low - REACH))
}

/** What makes the harder parts of a song hard, mostly per second. */
export function getFeatures(
  { notes, duration }: Pick<Song, 'notes' | 'duration'>,
  tracks: number[],
) {
  const windows = Array.from({ length: Math.ceil(duration / WINDOW_SECONDS) || 1 }, () => ({
    strokes: 0,
    extraKeys: 0,
    jumps: 0,
    blackKeys: 0,
    /** One hand plays while the other one holds or rests. */
    apart: 0,
  }))
  const getWindow = (time: number) =>
    windows[Math.min(windows.length - 1, Math.floor(time / WINDOW_SECONDS))]
  const hands = tracks.map((track) => groupNotes(notes.filter((note) => note.track === track)))
  hands.forEach((groups, hand) => {
    const others = hands.filter((_, other) => other !== hand).flat()
    const otherTimes = new Set(others.map(({ time }) => Math.round(time / CHORD_WINDOW)))
    groups.forEach((group, i) => {
      const window = getWindow(group.time)
      window.strokes++
      window.extraKeys += new Set(group.pitches).size - 1
      window.blackKeys += group.pitches.filter(isBlack).length
      if (i > 0) window.jumps += getJump(groups[i - 1], group)
      const slot = Math.round(group.time / CHORD_WINDOW)
      const isTogether = [slot - 1, slot, slot + 1].some((time) => otherTimes.has(time))
      if (others.length > 0 && !isTogether) window.apart++
    })
  })
  const get = (name: keyof (typeof windows)[number]) => {
    const values = windows.map((window) => window[name] / WINDOW_SECONDS).sort((a, b) => a - b)
    return values[Math.floor(PERCENTILE * (values.length - 1))]
  }
  return {
    strokes: get('strokes'),
    extraKeys: get('extraKeys'),
    jumps: get('jumps'),
    blackKeys: get('blackKeys'),
    apart: get('apart'),
    length: Math.min(1, duration / LONG_SECONDS),
  }
}

const MAX_DIFFICULTY = 10

/** From just above 0 to 10, or 0 if there is nothing to play. */
export function getDifficulty(song: Pick<Song, 'notes' | 'duration' | 'tracks'>): number {
  // Only one hand plays in some songs, and the other tracks are played by the app.
  const { left, right } = parserInferHands(song as Song)
  const tracks = [left, right].filter((track) => song.notes.some((note) => note.track === track))
  if (tracks.length === 0) return 0
  const { strokes, extraKeys, jumps, blackKeys, apart, length } = getFeatures(song, tracks)
  const difficulty =
    0.35 * strokes +
    0.5 * extraKeys +
    // Twice as many jumps aren't twice as hard.
    0.5 * Math.sqrt(jumps) +
    0.3 * blackKeys +
    0.35 * apart +
    length
  return Math.min(MAX_DIFFICULTY, Math.max(0.1, Math.round(difficulty * 10) / 10))
}

export const DIFFICULTY_LEVELS = ['very-easy', 'easy', 'medium', 'hard', 'very-hard'] as const
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number]
/** Where the next level starts. Chosen so that the levels fit the built-in songs. */
const LIMITS = [2.5, 3.8, 5.5, 8]

/** Undefined if the difficulty is unknown. */
export function getDifficultyLevel(difficulty: number | undefined): DifficultyLevel | undefined {
  if (!difficulty) return undefined
  return DIFFICULTY_LEVELS[LIMITS.filter((limit) => difficulty >= limit).length]
}
