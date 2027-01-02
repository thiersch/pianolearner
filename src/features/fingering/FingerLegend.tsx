import { useTexts } from '@/features/i18n'
import type { Hand, Song } from '@/types'
import clsx from 'clsx'
import { useEffect, useRef } from 'react'
import { FINGER_COLORS, FINGERS, getFingerTextColor } from './colors'
import { useFingerNumbers } from './numbering'
import type { FingerMap, HandFinger } from './types'

// From the thumb to the little finger.
const FINGER_HEIGHTS = { 1: 30, 2: 50, 3: 56, 4: 51, 5: 39 }

type FingerLegendProps = {
  song: Song
  fingers: FingerMap
  hand: Hand
  isColored: boolean
  getTime: () => number
  /** If not empty, the other fingers are dimmed. */
  practiceFingers?: HandFinger[]
}

/** Both hands with numbered fingers. The fingers which are playing right now light up. */
export function FingerLegend(props: FingerLegendProps) {
  const { song, fingers, hand, isColored, getTime, practiceFingers = [] } = props
  const ref = useRef<HTMLDivElement>(null)
  const { getNumber } = useFingerNumbers()
  const texts = useTexts()

  useEffect(() => {
    let frame = 0
    let lastActive = ''
    const update = () => {
      frame = requestAnimationFrame(update)
      const time = getTime()
      const active = new Set<string>()
      for (const note of song.notes) {
        if (note.time > time + 0.01) break
        if (time < note.time + note.duration) {
          const assignment = fingers.get(note)
          if (assignment) active.add(`${assignment.hand}-${assignment.finger}`)
        }
      }
      const key = [...active].join()
      if (key === lastActive) return
      lastActive = key
      ref.current?.querySelectorAll<HTMLElement>('[data-finger]').forEach((el) => {
        el.dataset.active = String(active.has(el.dataset.finger!))
      })
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [song, fingers, getTime])

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute top-3 left-3 z-10 flex gap-5 rounded-xl bg-[#17161d]/90 px-4 pt-2 pb-2 shadow-lg"
    >
      {(['left', 'right'] as const).map((side) => (
        <div key={side} className={clsx(hand !== 'both' && hand !== side && 'opacity-25')}>
          <div className="flex h-[64px] items-end gap-1">
            {(side === 'left' ? [...FINGERS].reverse() : FINGERS).map((finger) => (
              <div
                key={finger}
                data-finger={`${side}-${finger}`}
                title={texts.fingers[finger]}
                className={clsx(
                  'flex w-5 origin-bottom justify-center rounded-t-full rounded-b-md pt-1 text-xs font-bold transition-transform duration-75',
                  practiceFingers.length > 0 && !practiceFingers.includes(`${side}-${finger}`)
                    ? 'opacity-15'
                    : 'opacity-60 data-[active=true]:scale-110 data-[active=true]:opacity-100 data-[active=true]:ring-2 data-[active=true]:ring-white',
                )}
                style={{
                  height: FINGER_HEIGHTS[finger],
                  backgroundColor: isColored ? FINGER_COLORS[side][finger] : '#d4d4d8',
                  color: isColored ? getFingerTextColor(side) : '#111111',
                }}
              >
                {getNumber(finger)}
              </div>
            ))}
          </div>
          <div className="mt-1 text-center text-[10px] font-medium text-gray-300">
            {texts.hands[side]}
          </div>
        </div>
      ))}
    </div>
  )
}
