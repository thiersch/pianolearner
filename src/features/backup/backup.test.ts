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
    keys: () => [...values.keys()],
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

describe('the progress of songs in the backup', () => {
  it('is restored', () => {
    const songs = {
      'ode-to-joy.mid': {
        lastPlayed: 1,
        measures: { 3: { together: { left: { mistakes: 0.5, speed: 1 } } } },
      },
    }
    const from = createStore()
    from.set('songs/progress', songs)
    const store = createStore()
    expect(restoreBackup(createBackup(from, NOW), store)).toBe('restored')
    expect(store.get('songs/progress')).toEqual(songs)
  })
})

describe('the progress of reading notes in the backup', () => {
  it('is restored', () => {
    const notes = { 'treble/F#4': { answers: 3, lastPlayed: 1, mistakes: 0.5, time: 1200 } }
    const from = createStore()
    from.set('reading/progress', notes)
    const store = createStore()
    expect(restoreBackup(createBackup(from, NOW), store)).toBe('restored')
    expect(store.get('reading/progress')).toEqual(notes)
  })
})

describe('song settings in the backup', () => {
  const song = 'ode-to-joy.mid/settings'
  const track = { track: { name: 'Piano' }, hand: 'left', sound: true, instrument: 'violin' }
  const settings = {
    left: true,
    transpose: 0,
    loop: { enabled: false, range: { start: 0, end: 31 } },
    fingerOverrides: {},
    tracks: { 0: track },
  }
  const fill = (values: Record<string, unknown>) => {
    const store = createStore()
    for (const [key, value] of Object.entries(values)) store.set(key, value)
    return store
  }
  const move = (from: unknown, to: unknown) => {
    const store = fill({ [song]: to })
    const result = restoreBackup(createBackup(fill({ [song]: from }), NOW), store)
    return { result, settings: store.get(song) as any }
  }

  it('restores corrected fingers, but leaves out what is in the MIDI file', () => {
    const own = { ...settings, changedAt: 5, fingerOverrides: { '0:60:0': 3 } }
    const { track: _, ...saved } = track
    const loaded = move(own, null)
    expect(loaded.result).toBe('restored')
    expect(loaded.settings).toEqual({ ...own, tracks: { 0: saved } })
    expect(move(own, own).result).toBe('unchanged')
  })

  it('does not replace settings with those of a song that was only opened', () => {
    const own = { ...settings, changedAt: 5, transpose: 2, fingerOverrides: { '0:60:0': 3 } }
    expect(move(settings, own)).toEqual({ result: 'unchanged', settings: own })
    expect(move(own, settings).settings).toEqual(own)
  })

  it('keeps the corrected fingers of both, and the newer one of the same note', () => {
    const older = { ...settings, changedAt: 1, transpose: 1, fingerOverrides: { a: 1, b: 1 } }
    const newer = { ...settings, changedAt: 2, transpose: 2, fingerOverrides: { b: 2, c: 2 } }
    const merged = { ...newer, fingerOverrides: { a: 1, b: 2, c: 2 } }
    expect(move(older, newer).settings).toEqual(merged)
    expect(move(newer, older).settings).toEqual(merged)
  })

  it('changes nothing if the settings of one song are broken', () => {
    const text = createBackup(fill({ [KEY]: { a: played }, [song]: settings }), NOW)
    for (const broken of [
      text.replace('"hand": "left"', '"hand": "foot"'),
      text.replace('"fingerOverrides": {}', '"fingerOverrides": { "a": 6 }'),
      text.replace('"end": 31', '"end": "31"'),
    ]) {
      expect(broken).not.toBe(text)
      const store = createStore()
      expect(restoreBackup(broken, store)).toBe('invalid')
      expect(store.keys()).toEqual([])
    }
  })

  it('leaves out recordings', () => {
    const store = fill({ [`${'x'.repeat(1000)}/settings`]: settings })
    expect(JSON.parse(createBackup(store, NOW)).data).toEqual({})
  })
})
