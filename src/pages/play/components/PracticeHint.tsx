import type { PracticeStep } from '@/features/song-progress'
import { X } from 'lucide-react'

type Measures = Pick<PracticeStep, 'from' | 'to'>

export const describeMeasures = ({ from, to }: Measures) =>
  from === to ? `Measure ${from}` : `Measures ${from}–${to}`

/** Both hands go without saying, and some songs only have one. */
const describeHand = ({ hand }: PracticeStep) => (hand === 'both' ? '' : ` with the ${hand} hand`)

export const getStepLabel = (step: PracticeStep, previous?: PracticeStep) =>
  `Practice ${describeMeasures(step).toLowerCase()}${
    step.hand === 'both' && previous && previous.hand !== 'both'
      ? ' with both hands'
      : describeHand(step)
  }`

type PracticeHintProps = {
  /** The step that was just finished, if any. */
  done?: PracticeStep
  /** What to practice now. Missing if no measure is hard. */
  next?: PracticeStep
  onPractice: (step: PracticeStep) => void
  onPlaySong: () => void
  onClose: () => void
}

/** Suggests what to practice in a song, and what comes after it. */
export function PracticeHint({ done, next, onPractice, onPlaySong, onClose }: PracticeHintProps) {
  return (
    // Below the finger legend and the notice about the tempo
    <div className="pointer-events-none absolute inset-x-0 top-42 z-10 flex justify-center px-4 md:top-16">
      <div
        role="status"
        className="pointer-events-auto relative max-w-sm rounded-lg bg-white p-4 pr-10 text-sm text-gray-800 shadow-lg ring-1 ring-gray-200"
      >
        <p>
          {done
            ? `${describeMeasures(done)}${describeHand(done)}: done!`
            : next && `${describeMeasures(next)} didn't go well yet.`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {next && (
            <button
              type="button"
              className="cursor-pointer rounded-md bg-violet-600 px-3 py-2 font-medium text-white hover:bg-violet-700"
              onClick={() => onPractice(next)}
            >
              {getStepLabel(next, done)}
            </button>
          )}
          {done && (
            <button
              type="button"
              className="cursor-pointer rounded-md border border-gray-300 px-3 py-2 font-medium text-gray-700 hover:bg-gray-50"
              onClick={onPlaySong}
            >
              Play the whole song
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Close"
          className="absolute top-2 right-2 cursor-pointer rounded p-1 text-gray-500 hover:bg-gray-100"
          onClick={onClose}
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  )
}
