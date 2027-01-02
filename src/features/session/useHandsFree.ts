import { enabledInputIdsAtom } from '@/features/midi'
import { usePersistedState } from '@/features/persist'
import { atom, useAtom, useAtomValue } from 'jotai'

/**
 * Whether the user has started the session since the page was loaded. Browsers only allow sound after
 * a click, so nothing may start by itself after a reload.
 */
const startedAtom = atom(false)

export function useHandsFree() {
  const [isWanted, setWanted] = usePersistedState('practice/hands-free', false)
  const hasKeyboard = useAtomValue(enabledInputIdsAtom).size > 0
  const [isStarted, setStarted] = useAtom(startedAtom)
  return { isWanted, setWanted, hasKeyboard, isOn: isWanted && hasKeyboard, isStarted, setStarted }
}
