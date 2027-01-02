import Storage from '@/features/persist/storage'
import type { ReadingProgress } from './reading'

export * from './reading'

export const READING_KEY = 'reading/progress'

export const loadReadingProgress = () => Storage.get<ReadingProgress>(READING_KEY) ?? {}

export const saveReadingProgress = (progress: ReadingProgress) => Storage.set(READING_KEY, progress)
