import { exercises, getExercise, getExerciseFingering } from '@/features/exercises'
import { createExerciseMidi } from '@/features/exercises/midi'
import { getFingerMap } from '@/features/fingering'
import { parseMidi, parserInferHands } from '@/features/parsers'
import type { Attempt } from '@/features/player'
import type { SongNote } from '@/types'
import { summarize } from '.'

function setup(id: string) {
  const exercise = getExercise(`${id}.mid`)!
  const song = {
    ...parseMidi(createExerciseMidi(exercise)),
    fingering: getExerciseFingering(exercise),
  }
  const { left, right } = parserInferHands(song)
  const fingers = getFingerMap(song, { [left]: { hand: 'left' }, [right]: { hand: 'right' } })
  const attempt = (isMissed: (note: SongNote, index: number) => boolean): Attempt => ({
    played: new Set(song.notes),
    missed: new Set(song.notes.filter(isMissed)),
    hits: new Map(),
    wrong: new Map(),
    wrongKeys: 0,
  })
  return { song, fingers, attempt }
}

describe('summarize', () => {
  it('has no advice if there are no mistakes', () => {
    const { song, fingers, attempt } = setup('five-fingers-right')
    const summary = summarize(
      attempt(() => false),
      fingers,
    )
    expect(summary.correct).toBe(song.notes.length)
    expect(summary.fingers).toEqual([])
    expect(summary.recommendation).toBeUndefined()
  })

  it('counts a note with a wrong key as a mistake, but only once', () => {
    const { song, fingers, attempt } = setup('five-fingers-right')
    const note = song.notes[4]
    const summary = summarize(
      { ...attempt((n) => n === note), wrong: new Map([[note, 2]]), wrongKeys: 2 },
      fingers,
    )
    expect(summary.correct).toBe(song.notes.length - 1)
    expect(summary.fingers).toEqual([{ key: 'right-5', mistakes: 1 }])
    expect(summary.passage).toEqual({ from: 2, to: 2 })
  })

  it('recommends passing the thumb under if that fails in a scale', () => {
    const { fingers, attempt } = setup('scale-c-major-two-octaves')
    const thumbs = attempt(
      (n) => n.time > 0 && fingers.get(n)!.hand === 'right' && fingers.get(n)!.finger === 1,
    )
    const { recommendation } = summarize(thumbs, fingers)
    expect(recommendation!.exercise.id).toBe('thumb-under.mid')
    expect(recommendation!.reason).toContain('passing the thumb under')
    // With marks, because the user chooses how to count the fingers.
    expect(recommendation!.reason).toMatch(/under finger \{[34]\}/)
  })

  it('recommends an exercise for the weak fingers', () => {
    const { fingers, attempt } = setup('hanon-1')
    const weak = attempt((n) => [4, 5].includes(fingers.get(n)!.finger))
    const { exercise } = summarize(weak, fingers).recommendation!
    expect(exercise.id).toBe('weak-fingers.mid')
  })

  it('recommends a chord exercise if chords fail', () => {
    const { fingers, attempt } = setup('left-pattern-wave')
    const chords = attempt((n) => fingers.get(n)!.hand === 'right')
    expect(summarize(chords, fingers).recommendation!.exercise.group).toBe('Chords and arpeggios')
  })

  it('always finds an exercise', () => {
    for (const { id } of exercises) {
      const { fingers, attempt } = setup(id.replace('.mid', ''))
      const { recommendation, passage } = summarize(
        attempt((_, i) => i % 5 === 0),
        fingers,
      )
      expect(recommendation).toBeDefined()
      expect(passage!.from).toBeGreaterThan(0)
    }
  })
})
