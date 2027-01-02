import type { ExerciseProgress, Progress } from '@/features/progress'
import { createBackup, restoreBackup } from './backup'

const KEY = 'exercises/progress'
const NOW = new Date('2027-01-02T12:00:00Z')
const played: ExerciseProgress = {
  runs: 3,
  lastPlayed: 100,
  lastAccuracy: 95,
  cleanRuns: 2,
  failedRuns: 0,
  mastered: true,
}

function createStore(progress?: unknown) {
  const values = new Map<string, unknown>(progress === undefined ? [] : [[KEY, progress]])
  return {
    get: (key: string) => values.get(key) ?? null,
    set: (key: string, value: unknown) => void values.set(key, value),
  }
}
const backupOf = (progress?: unknown) => createBackup(createStore(progress), NOW)

describe('backup', () => {
  it('restores everything after the browser data was deleted', () => {
    const progress: Progress = { a: played, b: { ...played, mastered: false } }
    const store = createStore()
    expect(restoreBackup(backupOf(progress), store)).toBe('restored')
    expect(store.get(KEY)).toEqual(progress)
    expect(restoreBackup(backupOf(progress), store)).toBe('unchanged')
  })

  it('keeps the newer state of every exercise, and what is mastered', () => {
    const newer = { ...played, lastPlayed: 200, cleanRuns: 0, mastered: false }
    const store = createStore({ a: played, b: newer, own: played })
    expect(restoreBackup(backupOf({ a: newer, b: played, other: played }), store)).toBe('restored')
    expect(store.get(KEY)).toEqual({
      a: { ...newer, mastered: true },
      b: { ...newer, mastered: true },
      own: played,
      other: played,
    })
  })

  it('accepts a backup without any progress', () => {
    const store = createStore({ a: played })
    expect(restoreBackup(backupOf(), store)).toBe('unchanged')
    expect(store.get(KEY)).toEqual({ a: played })
  })

  it('changes nothing if the file is broken', () => {
    const broken = [
      '',
      'null',
      '[]',
      '{}',
      backupOf({ a: played }).slice(0, -5),
      backupOf({ a: played }).replace('pianolearner', 'other'),
      backupOf([played]),
      backupOf({ b: played, a: { ...played, runs: 'many' } }),
      backupOf({ b: played, a: { ...played, lastPlayed: undefined } }),
      backupOf({ b: played, a: { ...played, lastAccuracy: 101 } }),
      backupOf({ b: played, a: null }),
    ]
    for (const text of broken) {
      const store = createStore({ a: played })
      expect(restoreBackup(text, store)).toBe('invalid')
      expect(store.get(KEY)).toEqual({ a: played })
    }
  })

  it('refuses files from a newer version', () => {
    const store = createStore()
    const text = backupOf({ a: played }).replace('"version": 1', '"version": 2')
    expect(restoreBackup(text, store)).toBe('too-new')
    expect(store.get(KEY)).toBeNull()
  })
})
