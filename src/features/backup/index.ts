import Storage from '@/features/persist/storage'
import { createBackup, restoreBackup, type RestoreResult } from './backup'

export type { RestoreResult }

const store = {
  get: (key: string) => Storage.get<unknown>(key),
  keys: () => Storage.keys(),
  set: (key: string, value: unknown) => Storage.set(key, value),
}

/** Lets the browser download a file with everything worth keeping. */
export function downloadBackup() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const url = URL.createObjectURL(
    new Blob([createBackup(store, now)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `pianolearner-backup-${date}.json`
  link.click()
  // Some browsers start the download later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function loadBackup(file: File): Promise<RestoreResult> {
  let text: string
  try {
    text = await file.text()
  } catch {
    return 'invalid'
  }
  return restoreBackup(text, store)
}
