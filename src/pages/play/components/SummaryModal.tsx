import Modal from '@/components/Modal'
import { getExercisePath } from '@/features/exercises'
import {
  Finger,
  FINGER_COLORS,
  FINGER_NAMES,
  getFingerTextColor,
  HandFinger,
} from '@/features/fingering'
import { usePersistedState } from '@/features/persist'
import type { PracticeSummary } from '@/features/summary'
import { useNavigate } from 'react-router'

type SummaryModalProps = {
  summary: PracticeSummary
  exerciseId?: string
  canSlowDown: boolean
  onClose: () => void
  onRepeat: () => void
  onRepeatSlower: () => void
  onPracticePassage: (from: number, to: number) => void
}

function getHeadline(accuracy: number) {
  if (accuracy === 100) return 'Perfect!'
  if (accuracy >= 90) return 'Very good!'
  if (accuracy >= 70) return 'Well done!'
  return 'Keep going!'
}

export function SummaryModal({
  summary,
  exerciseId,
  canSlowDown,
  onClose,
  onRepeat,
  onRepeatSlower,
  onPracticePassage,
}: SummaryModalProps) {
  const navigate = useNavigate()
  const [hasRandomPart] = usePersistedState('exercises/random-part', false)
  const { total, correct, missed, wrongKeys, fingers, passage, recommendation } = summary
  // Only perfect if nothing went wrong, so don't round up.
  const accuracy = Math.floor((100 * correct) / total)
  const isSameExercise = recommendation?.exercise.id === exerciseId

  return (
    <Modal show onClose={onClose}>
      <div className="flex flex-col gap-5 p-6">
        <div className="pr-8">
          <h2 className="text-xl font-semibold text-gray-900">{getHeadline(accuracy)}</h2>
          <p className="mt-1 text-sm text-gray-600">
            {correct} of {total} notes right the first time ({accuracy}%)
            {missed > 0 && ` · ${missed} missed`}
            {wrongKeys > 0 && ` · ${wrongKeys} wrong ${wrongKeys === 1 ? 'key' : 'keys'}`}
          </p>
        </div>

        {fingers.length > 0 && (
          <div>
            <h3 className="text-sm font-medium text-gray-900">Most mistakes</h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {fingers.map(({ key, mistakes }) => (
                <FingerRow key={key} finger={key} mistakes={mistakes} />
              ))}
            </ul>
          </div>
        )}

        <div className="rounded-lg bg-violet-50 p-4 text-sm text-gray-800">
          <h3 className="font-medium text-violet-900">Tip</h3>
          {recommendation ? (
            <>
              <p className="mt-1">
                {isSameExercise ? 'Repeat this exercise, a bit slower' : 'Practice '}
                {!isSameExercise && <strong>{recommendation.exercise.title}</strong>}. It trains{' '}
                {recommendation.reason}.
              </p>
              {!isSameExercise && (
                <button
                  className="mt-3 cursor-pointer rounded-md bg-violet-600 px-4 py-2 font-medium text-white hover:bg-violet-700"
                  onClick={() => {
                    const seed = hasRandomPart ? Date.now() % 1_000_000 : undefined
                    navigate(getExercisePath(recommendation.exercise, seed))
                  }}
                >
                  Open this exercise
                </button>
              )}
            </>
          ) : (
            <p className="mt-1">No mistakes. Try it a bit faster, or move on to something new.</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <ActionButton onClick={onRepeat}>Play again</ActionButton>
          {recommendation && canSlowDown && (
            <ActionButton onClick={onRepeatSlower}>Again, slower</ActionButton>
          )}
          {passage && (
            <ActionButton onClick={() => onPracticePassage(passage.from, passage.to)}>
              {passage.from === passage.to
                ? `Loop measure ${passage.from}`
                : `Loop measures ${passage.from}–${passage.to}`}
            </ActionButton>
          )}
        </div>
      </div>
    </Modal>
  )
}

function FingerRow({ finger: key, mistakes }: { finger: HandFinger; mistakes: number }) {
  const [hand, number] = key.split('-') as ['left' | 'right', string]
  const finger = Number(number) as Finger
  return (
    <li className="flex items-center gap-2 text-sm text-gray-700">
      <span
        className="flex size-6 items-center justify-center rounded-full text-xs font-bold"
        style={{ backgroundColor: FINGER_COLORS[hand][finger], color: getFingerTextColor(hand) }}
      >
        {finger}
      </span>
      {FINGER_NAMES[finger]}, {hand} hand
      <span className="ml-auto tabular-nums">
        {mistakes} {mistakes === 1 ? 'note' : 'notes'}
      </span>
    </li>
  )
}

function ActionButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      className="cursor-pointer rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
      onClick={onClick}
    >
      {children}
    </button>
  )
}
