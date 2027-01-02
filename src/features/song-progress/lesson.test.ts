import { readFileSync } from 'node:fs'
import path from 'node:path'
import { getNextSpeed } from '@/features/player/auto-tempo'
import manifest from '@/manifest.json'
import type { Song, SongNote } from '@/types'
import { parseMidi, parserInferHands } from '../parsers'
import { getLessonStep, isLessonStepDone, type LessonStep } from './lesson'
import { getSongStatus, recordPass, type HandTracks, type SongProgress } from './song-progress'

const TRACKS = { left: 1, right: 0 }

/** Two notes per measure for each hand that plays in it. */
function createSong(measures: number, hasNotes = (_measure: number, _track: number) => true): Song {
  const numbers = Array.from({ length: measures }, (_, i) => i + 1)
  const notes = numbers.flatMap((measure) =>
    [0, 0.5].flatMap((beat) =>
      [0, 1]
        .filter((track) => hasNotes(measure, track))
        .map((track) => ({ type: 'note', midiNote: 60, track, time: measure - 1 + beat, measure })),
    ),
  )
  const all = numbers.map((number) => ({ type: 'measure', number, time: number - 1, duration: 1 }))
  return { notes, measures: all } as unknown as Song
}

type Options = { speed?: number; tracks?: HandTracks; isMissed?: (note: SongNote) => boolean }

/** One pass through the measures of a step. */
function play(
  progress: SongProgress | undefined,
  song: Song,
  step: Pick<LessonStep, 'from' | 'to' | 'hand' | 'speed'>,
  { speed = step.speed, tracks = TRACKS, isMissed = () => false }: Options = {},
) {
  const played = song.notes.filter(
    ({ measure, track }) =>
      measure >= step.from &&
      measure <= step.to &&
      (step.hand === 'both' ? Object.values(tracks) : [tracks[step.hand]]).includes(track),
  )
  const missed = new Set(played.filter(isMissed))
  const pass = { played, missed, wrong: new Set(), hand: step.hand, speed, waiting: false }
  return recordPass(progress, pass, tracks, 5)
}

/** Plays without mistakes until the end and returns all steps. */
function learn(song: Song, tracks: HandTracks = TRACKS, progress?: SongProgress) {
  const steps: LessonStep[] = []
  let step = getLessonStep(progress, song, tracks)
  while (step) {
    if (steps.length > 2 * step.lesson.total) throw new Error(`Stuck at ${JSON.stringify(step)}`)
    steps.push(step)
    let { speed } = step
    for (let pass = 0; !isLessonStepDone(progress, step, song, tracks); pass++) {
      if (pass > 10) throw new Error(`Stuck at ${JSON.stringify(step)}`)
      progress = play(progress, song, step, { speed, tracks })
      // Only loops have the automatic tempo.
      if (step.lesson.kind === 'song') break
      speed = getNextSpeed(speed, 100)
    }
    step = getLessonStep(progress, song, tracks)
  }
  return { steps, progress: progress! }
}
const describeStep = ({ from, to, hand, lesson }: LessonStep) =>
  `${lesson.kind} ${from}-${to} ${hand}`

describe('learning a song', () => {
  it('goes from hands and sections to the whole song', () => {
    const { steps, progress } = learn(createSong(12))
    expect(steps.map(describeStep)).toEqual([
      'section 1-4 right',
      'section 1-4 left',
      'section 1-4 both',
      'section 5-8 right',
      'section 5-8 left',
      'section 5-8 both',
      'join 1-8 both',
      'section 9-12 right',
      'section 9-12 left',
      'section 9-12 both',
      'join 5-12 both',
      'song 1-12 both',
    ])
    expect(steps.map(({ lesson }) => lesson.number)).toEqual(steps.map((_, i) => i + 1))
    expect(steps.every(({ lesson }) => lesson.total === 12)).toBe(true)
    expect(steps.at(-1)).toMatchObject({ speed: 1, targetSpeed: 1 })
    expect(getSongStatus(progress)).toEqual({ type: 'good', speed: 1 })
  })

  it('leaves out hands and measures without notes', () => {
    // The left hand only starts after the first section, and the last two measures are empty.
    const song = createSong(10, (measure, track) => measure <= 8 && (track === 0 || measure > 4))
    expect(learn(song).steps.map(describeStep)).toEqual([
      'section 1-4 both',
      'section 5-8 right',
      'section 5-8 left',
      'section 5-8 both',
      'join 1-8 both',
      'song 1-8 both',
    ])
    expect(
      getLessonStep(
        undefined,
        createSong(4, () => false),
        TRACKS,
      ),
    ).toBeUndefined()
  })

  it('skips what already works', () => {
    const song = createSong(8)
    const whole = { from: 1, to: 8, hand: 'both' as const, speed: 1 }
    expect(getLessonStep(play(undefined, song, whole), song, TRACKS)).toBeUndefined()

    const isMissed = ({ measure, track }: SongNote) => measure === 6 && track === 1
    const progress = play(undefined, song, whole, { isMissed })
    expect(getLessonStep(progress, song, TRACKS)).toMatchObject({ from: 5, to: 8, hand: 'left' })
  })

  it('goes on at the tempo of the last time', () => {
    const song = createSong(8)
    const first = getLessonStep(undefined, song, TRACKS)!
    expect(first).toMatchObject({ speed: 0.7, targetSpeed: 0.8 })
    const progress = play(undefined, song, first, { speed: 0.75 })
    expect(getLessonStep(progress, song, TRACKS)).toMatchObject({ hand: 'right', speed: 0.75 })
  })

  it('gets faster from run to run if there is nothing to join', () => {
    const { steps } = learn(createSong(4))
    expect(steps.map(({ lesson, speed }) => [lesson.kind, speed])).toEqual([
      ['section', 0.7],
      ['section', 0.7],
      ['section', 0.6],
      ['song', 0.9],
      ['song', 1],
    ])
  })

  it('goes back to a section with mistakes, until they are gone at the same tempo', () => {
    const song = createSong(8)
    const { progress } = learn(song)
    const whole = { from: 1, to: 8, hand: 'both' as const, speed: 1 }
    const isMissed = ({ measure }: SongNote) => measure === 2
    const worse = play(progress, song, whole, { isMissed })
    const step = getLessonStep(worse, song, TRACKS)!
    expect(step).toMatchObject({ from: 1, to: 4, speed: 0.8, targetSpeed: 1 })
    expect(isLessonStepDone(play(worse, song, step), step, song, TRACKS)).toBe(false)
    expect(getLessonStep(learn(song, TRACKS, worse).progress, song, TRACKS)).toBeUndefined()
  })

  it('has an end in every built-in song', () => {
    for (const { file } of manifest.filter(({ file }) => file.startsWith('music/songs/'))) {
      const song = parseMidi(new Uint8Array(readFileSync(path.join('public', file))).buffer as any)
      const { steps } = learn(song, parserInferHands(song))
      expect(steps.at(-1)?.lesson).toMatchObject({
        kind: 'song',
        number: steps.length,
        total: steps.length,
      })
    }
  })
})
