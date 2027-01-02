import Modal from '@/components/Modal'
import { getExercisePath, type Exercise } from '@/features/exercises'
import {
  Finger,
  FINGER_COLORS,
  FINGER_NAMES,
  getFingerTextColor,
  HandFinger,
  useFingerNumbers,
} from '@/features/fingering'
import { usePersistedState } from '@/features/persist'
import { CLEAN_ACCURACY, type Advice } from '@/features/progress'
import type { PracticeStep } from '@/features/song-progress'
import {
  getAccuracy,
  type PracticeSummary,
  type RhythmFinding,
  type TouchFinding,
} from '@/features/summary'
import { useNavigate } from 'react-router'
import { describeMeasures, getStepLabel } from './PracticeHint'

type SessionStep = {
  part: number
  parts: number
  run: number
  runs: number
  onNext: () => void
}

type SummaryModalProps = {
  summary: PracticeSummary
  exerciseId?: string
  /** Only for complete runs through an exercise. */
  advice?: Advice
  /** Only if this is the current part of the daily session. */
  session?: SessionStep
  canSlowDown: boolean
  onClose: () => void
  onRepeat: () => void
  onRepeatSlower: () => void
  onRepeatFaster: () => void
  onRepeatWithoutWaiting: () => void
  onPracticePassage: (from: number, to: number) => void
  /** The hardest measures of a song, also from earlier runs. */
  practiceStep?: PracticeStep
  onPracticeStep: (step: PracticeStep) => void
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
  advice,
  session,
  canSlowDown,
  onClose,
  onRepeat,
  onRepeatSlower,
  onRepeatFaster,
  onRepeatWithoutWaiting,
  onPracticePassage,
  practiceStep,
  onPracticeStep,
}: SummaryModalProps) {
  const navigate = useNavigate()
  const { formatText } = useFingerNumbers()
  const [hasRandomPart] = usePersistedState('exercises/random-part', false)
  const { total, correct, missed, wrongKeys, fingers, passage, recommendation, rhythm, touch } =
    summary
  const accuracy = getAccuracy(summary)
  const isSameExercise = recommendation?.exercise.id === exerciseId
  const openExercise = (exercise: Exercise) => {
    const seed = hasRandomPart ? Date.now() % 1_000_000 : undefined
    navigate(getExercisePath(exercise, seed))
  }
  // The session already decides what comes next.
  const next = !session && advice && 'next' in advice ? advice.next : undefined
  const isPartDone =
    !!session &&
    (session.run >= session.runs || advice?.type === 'move-on' || advice?.type === 'change')
  const nextLabel = session && (session.part === session.parts ? 'Finish session' : 'Next part')
  // One button is enough if both lead to the same exercise.
  const hasOwnTip =
    !session && recommendation && !isSameExercise && recommendation.exercise !== next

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

        <Findings title="Rhythm" texts={rhythm.map(describeRhythm)} />
        <Findings title="Touch" texts={touch.map(describeTouch)} />

        <div className="rounded-lg bg-violet-50 p-4 text-sm text-gray-800">
          <h3 className="font-medium text-violet-900">{advice ? 'What next?' : 'Tip'}</h3>
          {advice ? (
            <>
              <p className="mt-1">{describeAdvice(advice, !!session)}</p>
              {next && (
                <TipButton onClick={() => openExercise(next)}>
                  Open {formatText(next.title)}
                </TipButton>
              )}
              {advice.type === 'faster' && (
                <TipButton onClick={onRepeatFaster}>Again, faster</TipButton>
              )}
              {advice.type === 'stop-waiting' && (
                <TipButton onClick={onRepeatWithoutWaiting}>Again, without waiting</TipButton>
              )}
              {hasOwnTip && (
                <p className="mt-3">
                  For your mistakes:{' '}
                  <button
                    className="cursor-pointer font-medium text-violet-700 underline"
                    onClick={() => openExercise(recommendation.exercise)}
                  >
                    {formatText(recommendation.exercise.title)}
                  </button>{' '}
                  trains {formatText(recommendation.reason)}.
                </p>
              )}
            </>
          ) : recommendation ? (
            <>
              <p className="mt-1">
                {isSameExercise ? 'Repeat this exercise, a bit slower' : 'Practice '}
                {!isSameExercise && <strong>{formatText(recommendation.exercise.title)}</strong>}.
                It trains {formatText(recommendation.reason)}.
              </p>
              {!isSameExercise && !session && (
                <TipButton onClick={() => openExercise(recommendation.exercise)}>
                  Open this exercise
                </TipButton>
              )}
            </>
          ) : (
            <p className="mt-1">
              No mistakes.{' '}
              {session
                ? 'Once more, or go on with your session.'
                : 'Try it a bit faster, or move on to something new.'}
            </p>
          )}
          {exerciseId && !advice && (
            <p className="mt-3 text-gray-600">
              This run doesn't count as progress, because you didn't play all notes of the exercise.
            </p>
          )}
        </div>

        {practiceStep && (
          <div className="rounded-lg border border-violet-200 p-4 text-sm text-gray-800">
            <h3 className="font-medium text-violet-900">Hard measures</h3>
            <p className="mt-1">
              {describeMeasures(practiceStep)} didn't go well yet.
              {practiceStep.hand !== 'both' && ' Start with one hand.'} The tempo rises when it
              works.
            </p>
            <TipButton onClick={() => onPracticeStep(practiceStep)}>
              {getStepLabel(practiceStep)}
            </TipButton>
          </div>
        )}

        {session && (
          <div className="rounded-lg border border-violet-200 p-4 text-sm text-gray-800">
            <h3 className="font-medium text-violet-900">
              Daily session: part {session.part} of {session.parts}
            </h3>
            <p className="mt-1">
              {isPartDone
                ? 'This part is done.'
                : `Run ${session.run} of ${session.runs}. You can also go on right away.`}
            </p>
            {isPartDone ? (
              <TipButton onClick={session.onNext}>{nextLabel}</TipButton>
            ) : (
              <div className="mt-3">
                <ActionButton onClick={session.onNext}>{nextLabel}</ActionButton>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <ActionButton onClick={onRepeat}>Play again</ActionButton>
          {recommendation && canSlowDown && (
            <ActionButton onClick={onRepeatSlower}>Again, slower</ActionButton>
          )}
          {passage && !practiceStep && (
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

function describeAdvice(advice: Advice, isInSession: boolean): string {
  switch (advice.type) {
    case 'move-on':
      if (isInSession) return 'You have mastered this exercise.'
      return advice.next
        ? 'You have mastered this exercise and can move on.'
        : 'You have mastered this exercise and all others. Time for a new song!'
    case 'change':
      if (isInSession) return 'This one is still too hard. Go on and come back to it later.'
      return advice.next
        ? 'This one is still too hard. Practice something else first and come back later.'
        : 'This one is still hard. Play it much slower, or one hand at a time.'
    case 'repeat':
      return `Repeat this exercise, a bit slower, until at least ${CLEAN_ACCURACY}% of the notes are right.`
    case 'stop-waiting':
      return 'The notes are right. Now play in time, without the app waiting for you.'
    case 'faster':
      return 'That was clean. Now go up to the full speed step by step.'
    case 'once-more':
      return 'That was clean. Do it once more at full speed, then move on.'
  }
}

function describeRhythm(finding: RhythmFinding): string {
  switch (finding.type) {
    case 'uneven':
      return `Your timing is uneven: the notes are about ${finding.ms} ms too early or too late. Play slower, or turn on the metronome.`
    case 'hands': {
      const second = finding.first === 'left' ? 'right' : 'left'
      return `Your ${finding.first} hand plays about ${finding.ms} ms before your ${second} hand.`
    }
    case 'finger':
      return `Your ${getFingerName(finding)} is about ${finding.ms} ms ${finding.direction}, compared with the other fingers of this hand.`
    case 'shift':
      return `You play about ${finding.ms} ms too ${finding.direction} throughout.${
        finding.direction === 'late'
          ? ' If that happens every time, it may be the delay of your keyboard.'
          : ''
      }`
    case 'steady':
      return 'Your timing is nice and even.'
  }
}

function describeTouch(finding: TouchFinding): string {
  return `Your ${getFingerName(finding)} plays about ${finding.percent}% ${finding.direction} than the other fingers of this hand.`
}

function getFingerName({ hand, finger }: { hand: 'left' | 'right'; finger: Finger }): string {
  const name = FINGER_NAMES[finger].toLowerCase()
  return `${hand} ${finger === 1 ? name : `${name} finger`}`
}

function Findings({ title, texts }: { title: string; texts: string[] }) {
  if (texts.length === 0) return null
  return (
    <div>
      <h3 className="text-sm font-medium text-gray-900">{title}</h3>
      {texts.map((text) => (
        <p key={text} className="mt-1 text-sm text-gray-700">
          {text}
        </p>
      ))}
    </div>
  )
}

function TipButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      className="mt-3 block cursor-pointer rounded-md bg-violet-600 px-4 py-2 font-medium text-white hover:bg-violet-700"
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function FingerRow({ finger: key, mistakes }: { finger: HandFinger; mistakes: number }) {
  const [hand, number] = key.split('-') as ['left' | 'right', string]
  const finger = Number(number) as Finger
  const { getNumber } = useFingerNumbers()
  return (
    <li className="flex items-center gap-2 text-sm text-gray-700">
      <span
        className="flex size-6 items-center justify-center rounded-full text-xs font-bold"
        style={{ backgroundColor: FINGER_COLORS[hand][finger], color: getFingerTextColor(hand) }}
      >
        {getNumber(finger)}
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
