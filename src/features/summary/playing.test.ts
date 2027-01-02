import { getExercise, getExerciseFingering } from '@/features/exercises'
import { createExerciseMidi } from '@/features/exercises/midi'
import { getFingerMap, type FingerAssignment } from '@/features/fingering'
import { parseMidi, parserInferHands } from '@/features/parsers'
import type { Attempt, Hit } from '@/features/player'
import { getRhythm, getTouch } from './playing'

function play(
  id: string,
  getHit: (assignment: FingerAssignment, noise: number, index: number) => Hit,
) {
  const exercise = getExercise(`${id}.mid`)!
  const song = {
    ...parseMidi(createExerciseMidi(exercise)),
    fingering: getExerciseFingering(exercise),
  }
  const { left, right } = parserInferHands(song)
  const fingers = getFingerMap(song, { [left]: { hand: 'left' }, [right]: { hand: 'right' } })
  const attempt: Attempt = {
    played: new Set(song.notes),
    missed: new Set(),
    // The noise is between -1 and 1, and the same in every test run.
    hits: new Map(
      song.notes.map((note, i) => {
        const noise = (((i * 7919) % 101) - 50) / 50
        return [note, getHit(fingers.get(note)!, noise, i)]
      }),
    ),
    wrong: new Map(),
    wrongKeys: 0,
  }
  return { song, attempt, fingers }
}
type GetOffset = (assignment: FingerAssignment, noise: number) => number
const rhythm = (id: string, getOffset: GetOffset) => {
  const { attempt, fingers } = play(id, (a, noise) => ({ offset: getOffset(a, noise) }))
  return getRhythm(attempt, fingers)
}
const touch = (id: string, getVelocity: GetOffset) => {
  const { attempt, fingers } = play(id, (a, noise) => ({ velocity: getVelocity(a, noise) }))
  return getTouch(attempt, fingers)
}

describe('the rhythm', () => {
  it('praises even timing', () => {
    expect(rhythm('hanon-1', (_, noise) => 20 * noise)).toEqual([{ type: 'steady' }])
  })

  it('recognizes that everything is early or late', () => {
    for (const [sign, direction] of [
      [-1, 'early'],
      [1, 'late'],
    ] as const) {
      const findings = rhythm('hanon-1', (_, noise) => sign * 100 + 20 * noise)
      expect(findings).toEqual([{ type: 'steady' }, { type: 'shift', direction, ms: 100 }])
    }
  })

  it('recognizes uneven timing', () => {
    const findings = rhythm('hanon-1', (_, noise) => 150 * noise)
    expect(findings.map(({ type }) => type)).toEqual(['uneven'])
  })

  it('recognizes the hand that is ahead, whatever the delay of the keyboard', () => {
    for (const delay of [-50, 0, 50]) {
      const [first] = rhythm(
        'hanon-1',
        ({ hand }, noise) => delay + (hand === 'left' ? -40 : 0) + 20 * noise,
      )
      expect(first).toMatchObject({ type: 'hands', first: 'left' })
      expect(Math.abs((first as { ms: number }).ms - 40)).toBeLessThan(5)
    }
  })

  it('recognizes a finger that is early, even in a short exercise', () => {
    const findings = rhythm(
      'five-fingers-right',
      ({ finger }, noise) => (finger === 4 ? -60 : 0) + 15 * noise,
    )
    expect(findings).toMatchObject([
      { type: 'finger', hand: 'right', finger: 4, direction: 'early' },
    ])
  })

  it('says nothing without enough notes or while waiting', () => {
    const { song, attempt, fingers } = play('hanon-1', () => ({ offset: 200 }))
    const few = new Map(song.notes.slice(0, 10).map((note) => [note, { offset: 200 }]))
    expect(getRhythm({ ...attempt, hits: few }, fingers)).toEqual([])
    const waiting = play('hanon-1', () => ({ velocity: 80 }))
    expect(getRhythm(waiting.attempt, waiting.fingers)).toEqual([])
  })

  it('ignores notes that were corrected after a wrong key', () => {
    const { song, attempt, fingers } = play('hanon-1', (_a, _n, i) => ({
      offset: i % 3 === 0 ? 250 : 0,
    }))
    const wrong = new Map(song.notes.filter((_, i) => i % 3 === 0).map((note) => [note, 1]))
    expect(getRhythm({ ...attempt, wrong }, fingers)).toEqual([{ type: 'steady' }])
  })
})

describe('the touch', () => {
  it('recognizes a weak ring finger', () => {
    for (const id of ['hanon-1', 'five-fingers-left']) {
      const findings = touch(
        id,
        ({ hand, finger }, noise) =>
          70 + Math.round(6 * noise) - (hand === 'left' && finger === 4 ? 25 : 0),
      )
      expect(findings).toMatchObject([{ hand: 'left', finger: 4, direction: 'softer' }])
    }
  })

  it('recognizes a loud thumb', () => {
    const findings = touch(
      'five-fingers-right',
      ({ finger }, noise) => 60 + Math.round(5 * noise) + (finger === 1 ? 30 : 0),
    )
    // The thumb only plays three times here, which is not enough.
    expect(findings).toEqual([])
    expect(
      touch('hanon-1', ({ finger }, noise) => 60 + Math.round(5 * noise) + (finger === 1 ? 30 : 0)),
    ).toMatchObject([
      { hand: 'left', finger: 1, direction: 'louder' },
      { hand: 'right', finger: 1, direction: 'louder' },
    ])
  })

  it('says nothing about an even touch or ordinary variation', () => {
    expect(touch('hanon-1', (_, noise) => 70 + Math.round(20 * noise))).toEqual([])
  })

  it('says nothing if the velocity is always the same or unknown', () => {
    expect(touch('hanon-1', () => 80)).toEqual([])
    // A mix of computer keyboard and mouse
    expect(touch('hanon-1', ({ finger }) => (finger === 4 ? 63.5 : 80))).toEqual([])
    const unknown = play('hanon-1', () => ({ offset: 0 }))
    expect(getTouch(unknown.attempt, unknown.fingers)).toEqual([])
  })
})
