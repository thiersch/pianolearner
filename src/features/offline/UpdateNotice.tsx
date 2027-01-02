import { useTexts } from '@/features/i18n'
import { X } from '@/icons'
import { useAtomValue } from 'jotai'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { startNewVersion, startOfflineSupport, waitingVersionAtom } from './updates'

/** Offers to switch to a new version of the app. Not while playing, that can wait. */
export function UpdateNotice() {
  const texts = useTexts()
  const { pathname } = useLocation()
  const version = useAtomValue(waitingVersionAtom)
  const [dismissed, setDismissed] = useState<ServiceWorker | null>(null)
  useEffect(startOfflineSupport, [])

  const isPlaying = pathname.endsWith('/play') || pathname.endsWith('/freeplay')
  const isVisible = version !== null && version !== dismissed && !isPlaying
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
    >
      {isVisible && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl bg-gray-900 py-2 pr-2 pl-4 text-sm text-white shadow-lg">
          {texts.update.available}
          <button
            type="button"
            onClick={() => startNewVersion(version)}
            className="cursor-pointer rounded-md bg-violet-600 px-3 py-1.5 font-medium whitespace-nowrap transition-colors hover:bg-violet-700"
          >
            {texts.update.start}
          </button>
          <button
            type="button"
            aria-label={texts.common.close}
            onClick={() => setDismissed(version)}
            className="cursor-pointer rounded-md p-1.5 text-white/70 transition-colors hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
