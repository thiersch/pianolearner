import Storage from '@/features/persist/storage'
import { atom, useAtom } from 'jotai'

const SHOW_STAFF_KEY = 'falling-notes/show-staff'

const savedAtom = atom(Storage.get<boolean>(SHOW_STAFF_KEY) !== false)
const showStaffAtom = atom(
  (get) => get(savedAtom),
  (_get, set, showStaff: boolean) => {
    set(savedAtom, showStaff)
    Storage.set(SHOW_STAFF_KEY, showStaff)
  },
)

/** Whether there is a small staff next to the falling notes. For the whole app. */
export const useShowStaff = () => useAtom(showStaffAtom)
