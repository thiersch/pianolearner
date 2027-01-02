import type { Song, SongNote } from '@/types'
import {
  getNextStep,
  getPracticeStep,
  getSongStatus,
  getStepRange,
  isStepDone,
  mergeSongsProgress,
  parseSongsProgress,
  recordPass,
  type Pass,
  type SongProgress,
} from './song-progress'

const TRACKS = { left: 1, right: 0 }
const MEASURES = 10
/** Four notes per measure and hand, each measure takes two seconds. */
const notes: SongNote[] = Array.from({ length: MEASURES * 4 }, (_, i) =>
  [0, 1].map((track) => ({
    type: 'note' as const,
    midiNote: 60 - track * 12,
    track,
    time: i / 2,
    duration: 0.5,
    measure: Math.floor(i / 4) + 1,
  })),
).flat()
const song = {
  notes,
  measures: Array.from({ length: MEASURES }, (_, i) => ({
    type: 'measure',
    number: i + 1,
    time: i * 2,
    duration: 2,
  })),
} as unknown as Song

type Options = Partial<Pick<Pass, 'hand' | 'speed' | 'waiting'>> & { from?: number; to?: number }
const right =
  (...measures: number[]) =>
  (note: SongNote) =>
    note.track === 0 && measures.includes(note.measure)
const left =
  (...measures: number[]) =>
  (note: SongNote) =>
    note.track === 1 && measures.includes(note.measure)
const none = () => false

function play(
  before: SongProgress | undefined,
  isMissed: (note: SongNote) => boolean,
  { hand = 'both', speed = 1, waiting = false, from = 1, to = MEASURES }: Options = {},
) {
  const played = notes.filter(
    (note) =>
      note.measure >= from &&
      note.measure <= to &&
      (hand === 'both' || note.track === TRACKS[hand]),
  )
  const missed = new Set(played.filter(isMissed))
  return recordPass(before, { played, missed, wrong: new Set(), hand, speed, waiting }, TRACKS, 5)!
}
const getStep = (progress: SongProgress) => getPracticeStep(progress, song, TRACKS)

describe('the progress of a song', () => {
  it('suggests the measures with mistakes, and the hand that made them', () => {
    const progress = play(undefined, right(5, 6))
    expect(getSongStatus(progress)).toEqual({ type: 'hard', measures: 2 })
    const step = getStep(progress)!
    expect(step).toEqual({ from: 5, to: 6, hand: 'right', speed: 0.8, targetSpeed: 1 })
    expect(getStepRange(step, song)).toEqual({ start: 8, end: 12 })
  })

  it('suggests nothing without mistakes, or before anything was played', () => {
    expect(getStep(play(undefined, none))).toBeUndefined()
    expect(getPracticeStep(undefined, song, TRACKS)).toBeUndefined()
  })

  it('ignores a single slip among many notes', () => {
    const slip = notes.find(right(3))!
    const progress = play(undefined, none)
    expect(getStep(play(progress, (note) => note === slip))).toBeUndefined()
  })

  it('goes from one hand to the other, to both, and then to other measures', () => {
    const isMissed = (note: SongNote) =>
      right(5)(note) || (left(5)(note) && note.time % 1 === 0) || right(9)(note)
    let progress = play(undefined, (note) => isMissed(note) && note !== notes.find(right(9)))
    const loop = { from: 5, to: 5 }
    let step = getStep(progress)!
    expect(step).toMatchObject({ ...loop, hand: 'right' })

    progress = play(progress, none, { ...loop, hand: 'right', speed: 0.8 })
    // Not yet at the tempo where it went wrong
    expect(isStepDone(progress, step)).toBe(false)
    progress = play(progress, none, { ...loop, hand: 'right' })
    expect(isStepDone(progress, step)).toBe(true)
    step = getNextStep(progress, step, song, TRACKS)!
    expect(step).toMatchObject({ ...loop, hand: 'left' })

    progress = play(progress, none, { ...loop, hand: 'left' })
    step = getNextStep(progress, step, song, TRACKS)!
    expect(step).toMatchObject({ ...loop, hand: 'both' })

    for (let i = 0; i < 3; i++) {
      expect(isStepDone(progress, step)).toBe(false)
      progress = play(progress, none, loop)
    }
    expect(isStepDone(progress, step)).toBe(true)
    expect(getNextStep(progress, step, song, TRACKS)).toMatchObject({ from: 9, to: 9 })
  })

  it('forgets the mistakes after clean runs', () => {
    let progress = play(undefined, right(5, 6))
    for (let i = 0; i < 3; i++) progress = play(progress, none)
    expect(getStep(progress)).toBeUndefined()
    expect(getSongStatus(progress)).toEqual({ type: 'good', speed: 1 })
  })

  it('does not count a slower tempo or waiting as solved', () => {
    const before = play(undefined, right(5))
    let progress = before
    for (let i = 0; i < 5; i++) {
      progress = play(progress, none, { speed: 0.8 })
      progress = play(progress, none, { waiting: true })
    }
    expect(progress).toEqual(before)
  })

  it('works for someone who always lets the app wait', () => {
    let progress = play(undefined, right(5), { waiting: true })
    expect(getStep(progress)).toMatchObject({ from: 5, targetSpeed: 1, speed: 0.8 })
    for (let i = 0; i < 3; i++) progress = play(progress, none, { waiting: true })
    expect(getSongStatus(progress)).toEqual({ type: 'good', speed: 0 })
  })

  it('ignores mistakes above the tempo of the song', () => {
    const progress = play(play(undefined, none), right(5), { speed: 1.2 })
    expect(getStep(progress)).toBeUndefined()
  })

  it('ignores where the user was only listening', () => {
    // Stopped playing after measure 4, and never used the left hand
    const progress = play(undefined, (note) => note.track === 1 || note.measure > 4)
    expect(Object.keys(progress.measures)).toEqual(['1', '2', '3', '4'])
    expect(getStep(progress)).toBeUndefined()
    expect(recordPass(undefined, { ...pass(), missed: new Set(notes) }, TRACKS, 5)).toBeUndefined()
  })
  const pass = (): Pass => ({
    played: notes,
    missed: new Set(),
    wrong: new Set(),
    hand: 'both',
    speed: 1,
    waiting: false,
  })

  it('suggests both hands at once if only one has notes there', () => {
    const only = { ...song, notes: notes.filter((note) => note.track === 0) }
    const progress = play(undefined, right(5))
    expect(getPracticeStep(progress, only, TRACKS)).toMatchObject({ hand: 'both' })
  })

  it('keeps the loop short, and inside of the song', () => {
    const progress = play(undefined, (note) => note.track === 0 && note.midiNote === 60, {
      to: 7,
    })
    expect(progress.measures[1].together?.right).toBeUndefined()
    const many = play(undefined, (note) => note.measure % 10 > 1 && note.time % 1 === 0)
    const step = getStep(many)!
    expect(step.to - step.from).toBe(3)
    const shorter = { ...song, measures: song.measures.slice(0, 4) }
    expect(getPracticeStep(play(undefined, right(5)), shorter, TRACKS)).toBeUndefined()
  })

  it('knows when the hands were only played alone', () => {
    expect(getSongStatus(play(undefined, none, { hand: 'left' }))).toEqual({ type: 'hands-alone' })
  })

  it('merges by song and keeps measures that only one of them knows', () => {
    const older = { ...play(undefined, right(1), { to: 2 }), lastPlayed: 1 }
    const newer = { ...play(undefined, none, { from: 2, to: 3 }), lastPlayed: 2 }
    const merged = { a: { lastPlayed: 2, measures: { ...older.measures, ...newer.measures } } }
    expect(mergeSongsProgress({ a: older }, { a: newer })).toEqual(merged)
    expect(mergeSongsProgress({ a: newer }, { a: older })).toEqual(merged)
    expect(mergeSongsProgress({ a: older }, { b: newer })).toEqual({ a: older, b: newer })
  })

  it('checks progress from a file', () => {
    const songs = { a: play(undefined, right(5)) }
    expect(parseSongsProgress(JSON.parse(JSON.stringify(songs)))).toEqual(songs)
    for (const broken of [
      null,
      [],
      { a: null },
      { a: { lastPlayed: 1 } },
      { a: { lastPlayed: 'now', measures: {} } },
      { a: { lastPlayed: 1, measures: { x: {} } } },
      { a: { lastPlayed: 1, measures: { 1: { together: { left: { mistakes: 2, speed: 1 } } } } } },
      { a: { lastPlayed: 1, measures: { 1: { alone: [] } } } },
    ]) {
      expect(parseSongsProgress(broken)).toBeUndefined()
    }
  })
})
