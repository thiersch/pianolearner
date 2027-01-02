import type { Finger } from '@/features/fingering/types'

/** What an exercise trains. Described in the texts of the interface. */
export type Skill = {
  type: 'finger' | 'together' | 'thumb-under' | 'crossing' | 'stretch' | 'same-finger' | 'change'
  hand: 'left' | 'right'
  fingers: Finger[]
}
