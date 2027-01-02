import { getSettingsId, migrateLocalSongSettings } from './song-settings'

const FOLDER = '123e4567-e89b-12d3-a456-426614174000'

function createStorage(values: Record<string, unknown>) {
  const map = new Map(Object.entries(values).map(([key, value]) => [key, JSON.stringify(value)]))
  return {
    map,
    get length() {
      return map.size
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  }
}

it('identifies local songs by their file name', () => {
  expect(getSettingsId(`${FOLDER}/a.mid`, 'local')).toBe('local/a.mid')
  expect(getSettingsId('a.mid', 'builtin')).toBe('a.mid')
})

it('moves the settings of local songs and keeps all corrected fingers', () => {
  const storage = createStorage({
    [`${FOLDER}/a.mid/settings`]: { transpose: 1, fingerOverrides: { x: 1 } },
    'local/a.mid/settings': { transpose: 2, changedAt: 1, fingerOverrides: { y: 2 } },
    [`${FOLDER}/b.mid/settings`]: { transpose: 3 },
    'five.mid/random/settings': { transpose: 4 },
  })
  migrateLocalSongSettings(storage)
  const result = Object.fromEntries([...storage.map].map(([k, v]) => [k, JSON.parse(v)]))
  expect(result).toEqual({
    'local/a.mid/settings': {
      transpose: 2,
      changedAt: 1,
      fingerOverrides: { x: 1, y: 2 },
      tracks: {},
    },
    'local/b.mid/settings': { transpose: 3 },
    'five.mid/random/settings': { transpose: 4 },
  })
})
