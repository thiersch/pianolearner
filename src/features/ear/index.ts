import Storage from '@/features/persist/storage'
import type { EarProgress } from './ear'

export * from './ear'

export const EAR_KEY = 'ear/progress'

export const loadEarProgress = () => Storage.get<EarProgress>(EAR_KEY) ?? {}

export const saveEarProgress = (progress: EarProgress) => Storage.set(EAR_KEY, progress)
