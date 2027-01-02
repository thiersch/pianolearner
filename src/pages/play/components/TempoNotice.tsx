import { useTexts, type Texts } from '@/features/i18n'
import { usePlayer } from '@/features/player'
import { isClean, type TempoChange } from '@/features/player/auto-tempo'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { useEffect, useState } from 'react'

const VISIBLE_MS = 4000
const percent = (speed: number) => Math.round(speed * 100)

function describe({ accuracy, from, to }: TempoChange, { tempo }: Texts): string {
  if (to > from) return tempo.faster(percent(from), percent(to))
  if (to < from) return tempo.slower(percent(from), percent(to))
  return isClean(accuracy) ? tempo.clean(percent(to)) : tempo.onceMore(percent(to))
}

/** Tells what the automatic tempo did after a pass through the loop. */
export function TempoNotice() {
  const texts = useTexts()
  const change = useAtomValue(usePlayer().tempoChange)
  const [hidden, setHidden] = useState<TempoChange | null>(null)
  useEffect(() => {
    if (!change) return
    const timeout = setTimeout(() => setHidden(change), VISIBLE_MS)
    return () => clearTimeout(timeout)
  }, [change])

  const isVisible = change !== null && change !== hidden
  return (
    <div
      role="status"
      // Below the finger legend on small screens
      className="pointer-events-none absolute inset-x-0 top-30 z-10 flex justify-center px-4 md:top-4"
    >
      {isVisible && (
        <div
          className={clsx(
            'rounded-full px-4 py-2 text-sm font-semibold text-white shadow-lg',
            change.to >= 1 && isClean(change.accuracy) ? 'bg-green-700' : 'bg-violet-700',
          )}
        >
          {describe(change, texts)}
          <span className="ml-2 font-normal text-white/80">
            {texts.tempo.accuracy(change.accuracy)}
          </span>
        </div>
      )}
    </div>
  )
}
