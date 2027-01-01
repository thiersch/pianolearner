import { exercises } from '@/features/exercises'
import { PRACTICE_PATHS } from './paths'
import {
  getAdvice,
  getNextExercise,
  getReviews,
  getStatus,
  getSuggestion,
  recordRun,
  type Progress,
  type Run,
} from './progress'

const DAY = 24 * 60 * 60 * 1000
const [FIRST, SECOND, THIRD] = PRACTICE_PATHS[0].exercises.map(({ id }) => id)
const clean: Run = { accuracy: 95, speed: 1, waiting: false }
const failed: Run = { ...clean, accuracy: 50 }

const play = (id: string, runs: Run[], progress: Progress = {}, now = 0) =>
  runs.reduce((all, run) => recordRun(all, id, run, now), progress)
/** The advice after the last run. */
const advise = (runs: Run[], progress?: Progress) =>
  getAdvice(play(FIRST, runs, progress), FIRST, runs[runs.length - 1])

describe('practice paths', () => {
  it('contain every exercise exactly once', () => {
    const ids = PRACTICE_PATHS.flatMap((path) => path.exercises.map(({ id }) => id))
    expect(ids.sort()).toEqual(exercises.map(({ id }) => id).sort())
  })
})

describe('progress', () => {
  it('needs two clean runs in a row at full speed', () => {
    expect(getStatus({}, FIRST, 0)).toBe('new')
    expect(getStatus(play(FIRST, [clean]), FIRST, 0)).toBe('practicing')
    expect(getStatus(play(FIRST, [clean, failed, clean]), FIRST, 0)).toBe('practicing')
    expect(getStatus(play(FIRST, [clean, clean]), FIRST, 0)).toBe('mastered')
  })

  it('does not count slow runs or runs with waiting', () => {
    const slow = { ...clean, speed: 0.8 }
    const waiting = { ...clean, waiting: true }
    expect(getStatus(play(FIRST, [slow, slow, waiting, waiting]), FIRST, 0)).toBe('practicing')
  })

  it('asks for a refresh after a week or after a bad run', () => {
    const progress = play(FIRST, [clean, clean])
    expect(getStatus(progress, FIRST, 6 * DAY)).toBe('mastered')
    expect(getStatus(progress, FIRST, 7 * DAY)).toBe('review')
    expect(getReviews(progress, 7 * DAY).map(({ id }) => id)).toEqual([FIRST])

    const shaky = play(FIRST, [failed], progress)
    expect(getStatus(shaky, FIRST, 0)).toBe('review')
    expect(getStatus(play(FIRST, [clean], shaky), FIRST, 0)).toBe('mastered')
  })

  it('ignores mistakes when trying it faster', () => {
    const fast = { ...failed, speed: 1.2 }
    const progress = play(FIRST, [clean, clean, fast, fast, fast])
    expect(getStatus(progress, FIRST, 0)).toBe('mastered')
    expect(getAdvice(progress, FIRST, fast).type).toBe('move-on')
  })
})

describe('getAdvice', () => {
  it('leads to the next exercise step by step', () => {
    expect(advise([failed]).type).toBe('repeat')
    expect(advise([{ ...clean, waiting: true }]).type).toBe('stop-waiting')
    expect(advise([{ ...clean, speed: 0.6 }]).type).toBe('faster')
    expect(advise([clean]).type).toBe('once-more')
    const advice = advise([clean, clean])
    expect(advice).toMatchObject({ type: 'move-on', next: { id: SECOND } })
  })

  it('suggests something else after three bad runs', () => {
    expect(advise([failed, failed]).type).toBe('repeat')
    expect(advise([failed, failed, failed])).toMatchObject({
      type: 'change',
      next: { id: SECOND },
    })
  })
})

describe('getNextExercise', () => {
  it('goes back to what was started before', () => {
    const progress = play(THIRD, [clean, clean], play(FIRST, [failed]))
    expect(getNextExercise(progress, THIRD)?.id).toBe(FIRST)
  })

  it('does not go back to exercises that were skipped', () => {
    const progress = play(SECOND, [clean, clean])
    expect(getNextExercise(progress, SECOND)?.id).toBe(THIRD)
  })

  it('continues with the next path, and ends when everything is mastered', () => {
    let progress: Progress = {}
    for (const { id } of PRACTICE_PATHS[0].exercises) progress = play(id, [clean, clean], progress)
    const last = PRACTICE_PATHS[0].exercises.at(-1)!
    expect(getNextExercise(progress, last.id)).toBe(PRACTICE_PATHS[1].exercises[0])

    for (const { id } of exercises) progress = play(id, [clean, clean], progress)
    expect(getNextExercise(progress, last.id)).toBeUndefined()
    expect(getSuggestion(progress)).toBeUndefined()
  })
})

describe('getSuggestion', () => {
  it('starts with the first exercise, continues it and then moves on', () => {
    expect(getSuggestion({})).toMatchObject({ kind: 'start', exercise: { id: FIRST } })
    expect(getSuggestion(play(FIRST, [clean]))).toMatchObject({
      kind: 'continue',
      exercise: { id: FIRST },
    })
    expect(getSuggestion(play(FIRST, [clean, clean]))).toMatchObject({
      kind: 'next',
      exercise: { id: SECOND },
    })
    expect(getSuggestion(play(FIRST, [failed, failed, failed]))?.exercise.id).toBe(SECOND)
  })
})
