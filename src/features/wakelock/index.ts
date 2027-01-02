import { isBrowser } from '@/utils'

type WakeLock = { release: () => void }
let wakeLock: WakeLock | null = null
let isWanted = false

function supportsWakeLock() {
  return isBrowser() && (navigator as any).wakeLock
}

export async function lock() {
  isWanted = true
  if (!supportsWakeLock()) {
    return
  }

  try {
    const newLock: WakeLock = await (navigator as any).wakeLock.request()
    // Going from page to page unlocks and locks again, maybe before the browser has answered.
    wakeLock?.release()
    wakeLock = newLock
    if (!isWanted) unlock()
  } catch (e) {
    console.error(e)
  }
}

export function unlock() {
  isWanted = false
  wakeLock?.release()
  wakeLock = null
}

// The browser releases the lock when the tab is hidden.
function handleVisibilityChange() {
  if (isWanted && document.visibilityState === 'visible') {
    lock()
  }
}

if (supportsWakeLock()) {
  document.addEventListener('visibilitychange', handleVisibilityChange)
}
