import { applyStep, getBreakKey, getOtherStep, isLoopOver, planStep } from './hands-free'
import { getCurrentPart, type PartKind, type Session } from './session'

const NOW = 1_800_000_000_000
const create = (kinds: PartKind[], index = 0, runsDone = 1): Session => ({
  startedAt: NOW,
  minutes: 10,
  index,
  parts: kinds.map((kind, i) => ({
    id: `${i}.mid`,
    source: 'builtin',
    kind,
    minutes: 2,
    runs: 3,
    runsDone: i === index ? runsDone : 0,
  })),
})
const KINDS: PartKind[] = ['review', 'new', 'reading', 'song']
const plan = (more: Partial<Parameters<typeof planStep>[0]> = {}) =>
  planStep({
    session: create(KINDS),
    accuracy: 80,
    speed: 1,
    waiting: false,
    canSlowDown: true,
    isTimeUp: false,
    ...more,
  })

describe('the step after a run', () => {
  it('repeats until the planned runs are done', () => {
    expect(plan()).toBe('repeat')
    expect(plan({ session: create(KINDS, 0, 3) })).toBe('next-part')
    expect(plan({ session: create(KINDS, 3, 3) })).toBe('finish')
  })

  it('goes on early if the exercise is mastered or too hard, or all notes are known', () => {
    expect(plan({ advice: { type: 'move-on' } })).toBe('next-part')
    expect(plan({ advice: { type: 'change' }, accuracy: 20 })).toBe('next-part')
    expect(plan({ session: create(KINDS, 2), isLevelKnown: true })).toBe('next-part')
  })

  it('adjusts the tempo', () => {
    expect(plan({ accuracy: 69, advice: { type: 'repeat' } })).toBe('slower')
    expect(plan({ accuracy: 69, canSlowDown: false })).toBe('repeat')
    expect(plan({ accuracy: 90, speed: 0.8, advice: { type: 'faster' } })).toBe('faster')
    expect(plan({ accuracy: 90 })).toBe('repeat')
    expect(plan({ accuracy: undefined })).toBe('repeat')
  })

  it('leaves the tempo alone while waiting for the right keys', () => {
    expect(plan({ waiting: true, accuracy: 20 })).toBe('repeat')
    expect(plan({ waiting: true, accuracy: 95, speed: 0.6 })).toBe('repeat')
    expect(plan({ waiting: true, accuracy: 95, advice: { type: 'stop-waiting' } })).toBe(
      'without-waiting',
    )
  })

  it('goes to the song when the time is up, or finishes', () => {
    expect(plan({ isTimeUp: true })).toBe('song')
    expect(plan({ isTimeUp: true, session: create(KINDS, 3) })).toBe('finish')
    expect(plan({ isTimeUp: true, session: create(['review', 'new']) })).toBe('finish')
  })

  it('goes on learning the song until its time is over', () => {
    const song = create(KINDS, 3)
    expect(plan({ session: song, hasLesson: true, accuracy: 20 })).toBe('lesson')
    expect(plan({ session: create(KINDS, 3, 3), hasLesson: true })).toBe('finish')
    expect(getOtherStep(song, 'lesson')).toBe('finish')

    const loop = (loopSeconds: number): Session => {
      const session = create(KINDS, 3, 0)
      return { ...session, parts: session.parts.map((part) => ({ ...part, loopSeconds })) }
    }
    expect(isLoopOver(loop(70), false)).toBe(false)
    expect(isLoopOver(loop(120), false)).toBe(true)
    // Even if the other parts took too long, there is some time for the song.
    expect(isLoopOver(loop(50), true)).toBe(false)
    expect(isLoopOver(loop(70), true)).toBe(true)
  })

  it('has an alternative', () => {
    expect(getOtherStep(create(KINDS), 'slower')).toBe('next-part')
    expect(getOtherStep(create(KINDS, 3), 'repeat')).toBe('finish')
    expect(getOtherStep(create(KINDS), 'song')).toBe('repeat')
  })

  it('changes the session', () => {
    const session = create(KINDS)
    expect(applyStep(session, 'faster', NOW)).toBe(session)
    expect(getCurrentPart(applyStep(session, 'next-part', NOW))?.kind).toBe('new')
    expect(getCurrentPart(applyStep(session, 'song', NOW))?.kind).toBe('song')
    expect(applyStep(session, 'finish', NOW)).toMatchObject({ index: 4, finishedAt: NOW })
  })
})

describe('the keys in the break', () => {
  it('are the outer ones of every keyboard with 49 keys or more', () => {
    const keyboards = [
      [36, 84],
      [36, 96],
      [28, 103],
      [21, 108],
    ]
    for (const [lowest, highest] of keyboards) {
      expect(getBreakKey(lowest)).toBe('lowest')
      expect(getBreakKey(highest)).toBe('highest')
    }
    expect(getBreakKey(60)).toBeUndefined()
  })
})
