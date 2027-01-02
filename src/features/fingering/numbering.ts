import Storage from '@/features/persist/storage'
import { atom, useAtom } from 'jotai'
import { useMemo } from 'react'
import type { Finger } from './types'

const COUNT_FROM_ZERO_KEY = 'fingering/count-from-zero'

const savedAtom = atom(Storage.get<boolean>(COUNT_FROM_ZERO_KEY) === true)
const countFromZeroAtom = atom(
  (get) => get(savedAtom),
  (_get, set, countFromZero: boolean) => {
    set(savedAtom, countFromZero)
    Storage.set(COUNT_FROM_ZERO_KEY, countFromZero)
  },
)

/** Whether the user counts the fingers from 0 to 4 instead of 1 to 5. For the whole app. */
export const useCountFromZero = () => useAtom(countFromZeroAtom)

/** The number to show for a finger. Everything else, also what is saved, uses 1 to 5. */
export function getFingerNumber(finger: Finger, countFromZero: boolean): number {
  return countFromZero ? finger - 1 : finger
}

/**
 * Replaces the fingers in a text. They are written as {1} to {5}, e.g. 'under finger {3}', because
 * other numbers in the same text may be beats.
 */
export function formatFingerText(text: string, countFromZero: boolean): string {
  return text.replace(/\{([1-5])\}/g, (_, finger) =>
    String(getFingerNumber(Number(finger) as Finger, countFromZero)),
  )
}

/** Both functions with the setting of the user. */
export function useFingerNumbers() {
  const [countFromZero] = useCountFromZero()
  return useMemo(
    () => ({
      getNumber: (finger: Finger) => getFingerNumber(finger, countFromZero),
      formatText: (text: string) => formatFingerText(text, countFromZero),
    }),
    [countFromZero],
  )
}
