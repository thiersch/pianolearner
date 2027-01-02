import { getPianoRollMeasurements } from '@/features/drawing'
import { useLanguage, useTexts } from '@/features/i18n'
import midiState from '@/features/midi'
import { getNote, getNoteNameWithOctave, getOctave, isBlack } from '@/features/theory'
import { useSize } from '@/hooks'
import type { Clef } from '@/types'
import clsx from 'clsx'

const KEYS: Record<Clef, { low: number; high: number }> = {
  treble: { low: getNote('C4'), high: getNote('C6') },
  bass: { low: getNote('C2'), high: getNote('C4') },
}
const MIN_WIDTH_FOR_ALL_KEYS = 640
const VELOCITY = 64

type PianoProps = {
  clefs: Clef[]
  /** The clef of the current note: small screens only have room for its keys. */
  clef: Clef
  rightKey?: number
  wrongKey?: number
}

/** A piano for the mouse or touch. Its keys arrive like those of a MIDI keyboard. */
export function Piano({ clefs, clef, rightKey, wrongKey }: PianoProps) {
  const texts = useTexts()
  const language = useLanguage()
  const { width, measureRef } = useSize()
  const ranges = (width < MIN_WIDTH_FOR_ALL_KEYS ? [clef] : clefs).map((clef) => KEYS[clef])
  const { lanes, whiteHeight, blackHeight } = getPianoRollMeasurements(width, {
    startNote: Math.min(...ranges.map(({ low }) => low)),
    endNote: Math.max(...ranges.map(({ high }) => high)),
  })
  const keys = Object.keys(lanes).map(Number)
  return (
    <div
      ref={measureRef}
      role="group"
      aria-label={texts.notes.piano}
      className="relative w-full touch-none select-none"
      style={{ height: whiteHeight }}
    >
      {/* The black keys come last because they are on top. */}
      {[...keys.filter((key) => !isBlack(key)), ...keys.filter(isBlack)].map((key) => (
        <button
          key={key}
          type="button"
          tabIndex={-1}
          aria-label={getNoteNameWithOctave(key, language)}
          onPointerDown={(e) => press(key, e.pointerId)}
          className={clsx(
            'absolute top-0 flex items-end justify-center rounded-b border border-gray-500 pb-1 text-[10px] text-gray-500',
            key === rightKey
              ? 'bg-green-500'
              : key === wrongKey
                ? 'bg-red-500'
                : isBlack(key)
                  ? 'bg-gray-900 active:bg-gray-600'
                  : 'bg-white active:bg-violet-200',
          )}
          style={{
            left: lanes[key].left,
            width: lanes[key].width,
            height: isBlack(key) ? blackHeight : whiteHeight,
          }}
        >
          {key % 12 === 0 && `C${getOctave(key)}`}
        </button>
      ))}
    </div>
  )
}

function press(key: number, pointerId: number) {
  // On the window, because the key may be gone before it is released.
  const controller = new AbortController()
  const release = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return
    controller.abort()
    midiState.release(key)
  }
  window.addEventListener('pointerup', release, { signal: controller.signal })
  window.addEventListener('pointercancel', release, { signal: controller.signal })
  midiState.press(key, VELOCITY)
}
