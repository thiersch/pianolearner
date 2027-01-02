import Modal from '@/components/Modal'
import { getExercisePath, type Exercise } from '@/features/exercises'
import { useExerciseTexts } from '@/features/exercises/texts'
import {
  Finger,
  FINGER_COLORS,
  getFingerTextColor,
  HandFinger,
  useFingerNumbers,
} from '@/features/fingering'
import { useTexts, type Texts } from '@/features/i18n'
import { usePersistedState } from '@/features/persist'
import { CLEAN_ACCURACY, type Advice } from '@/features/progress'
import { GOOD_MELODIES, type LevelProgress, type SightLevel } from '@/features/sight'
import { isLessonStep, type PracticeStep } from '@/features/song-progress'
import { getAccuracy, type PracticeSummary } from '@/features/summary'
import clsx from 'clsx'
import { useNavigate } from 'react-router'
import { LessonText } from './PracticeHint'

type SessionStep = {
  part: number
  parts: number
  run: number
  runs: number
  isDone: boolean
  onNext: () => void
}

type SightResult = {
  level: SightLevel
  /** Missing if the melody wasn't played completely. */
  progress?: LevelProgress
  nextLevel?: SightLevel
  onPlay: (level: SightLevel) => void
}

type SummaryModalProps = {
  summary: PracticeSummary
  exerciseId?: string
  /** Only for complete runs through an exercise. */
  advice?: Advice
  /** Only for a melody to play at sight. */
  sight?: SightResult
  /** Only if this is the current part of the daily session. */
  session?: SessionStep
  /** Only hands-free: what comes next, above everything else. */
  handsFreeBreak?: React.ReactNode
  canSlowDown: boolean
  onClose: () => void
  onRepeat: () => void
  onRepeatSlower: () => void
  onRepeatFaster: () => void
  onRepeatWithoutWaiting: () => void
  onPracticePassage: (from: number, to: number) => void
  /** The hardest measures of a song, also from earlier runs, or the next step of learning it. */
  practiceStep?: PracticeStep
  /** The user has just finished the last step of learning the song. */
  isSongLearned: boolean
  onPracticeStep: (step: PracticeStep) => void
}

export function SummaryModal({
  summary,
  exerciseId,
  advice,
  sight,
  session,
  handsFreeBreak,
  canSlowDown,
  onClose,
  onRepeat,
  onRepeatSlower,
  onRepeatFaster,
  onRepeatWithoutWaiting,
  onPracticePassage,
  practiceStep,
  isSongLearned,
  onPracticeStep,
}: SummaryModalProps) {
  const navigate = useNavigate()
  const allTexts = useTexts()
  const texts = allTexts.summary
  const getText = useExerciseTexts()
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
  const nextLabel =
    session &&
    (session.part === session.parts ? allTexts.session.finish : allTexts.session.nextPart)
  // One button is enough if both lead to the same exercise.
  const hasOwnTip =
    !session && recommendation && !isSameExercise && recommendation.exercise !== next
  const skill = recommendation && formatText(allTexts.skill(recommendation.skill))

  return (
    <Modal show onClose={onClose} modalClassName={handsFreeBreak ? 'max-w-2xl' : undefined}>
      <div className="flex flex-col gap-5 p-6">
        <div className="pr-8">
          <h2
            className={clsx(
              'font-semibold text-gray-900',
              // To be read from the piano
              handsFreeBreak ? 'text-4xl' : 'text-xl',
            )}
          >
            {texts.headline(accuracy)}
          </h2>
          <p className={clsx('mt-1 text-gray-600', handsFreeBreak ? 'text-xl' : 'text-sm')}>
            {texts.result(correct, total, accuracy)}
            {missed > 0 && ` · ${texts.missed(missed)}`}
            {wrongKeys > 0 && ` · ${texts.wrongKeys(wrongKeys)}`}
          </p>
        </div>

        {handsFreeBreak}

        {fingers.length > 0 && (
          <div>
            <h3 className="text-sm font-medium text-gray-900">{texts.mostMistakes}</h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {fingers.map(({ key, mistakes }) => (
                <FingerRow key={key} finger={key} mistakes={mistakes} />
              ))}
            </ul>
          </div>
        )}

        <Findings title={texts.rhythm} texts={rhythm.map(allTexts.rhythm)} />
        <Findings title={texts.touch} texts={touch.map(allTexts.touch)} />

        {sight && <SightNext {...sight} />}

        <div className="rounded-lg bg-violet-50 p-4 text-sm text-gray-800">
          <h3 className="font-medium text-violet-900">{advice ? texts.whatNext : texts.tip}</h3>
          {advice ? (
            <>
              <p className="mt-1">{describeAdvice(advice, !!session, allTexts)}</p>
              {next && (
                <TipButton onClick={() => openExercise(next)}>
                  {texts.open(getText(next).title)}
                </TipButton>
              )}
              {advice.type === 'faster' && (
                <TipButton onClick={onRepeatFaster}>{texts.againFaster}</TipButton>
              )}
              {advice.type === 'stop-waiting' && (
                <TipButton onClick={onRepeatWithoutWaiting}>{texts.againWithoutWaiting}</TipButton>
              )}
              {hasOwnTip && skill && (
                <p className="mt-3">
                  {texts.forMistakes(
                    <button
                      className="cursor-pointer font-medium text-violet-700 underline"
                      onClick={() => openExercise(recommendation.exercise)}
                    >
                      {getText(recommendation.exercise).title}
                    </button>,
                    skill,
                  )}
                </p>
              )}
            </>
          ) : recommendation && skill ? (
            <>
              <p className="mt-1">
                {isSameExercise
                  ? texts.repeatTip(skill)
                  : texts.practiceTip(
                      <strong>{getText(recommendation.exercise).title}</strong>,
                      skill,
                    )}
              </p>
              {!isSameExercise && !session && (
                <TipButton onClick={() => openExercise(recommendation.exercise)}>
                  {texts.openExercise}
                </TipButton>
              )}
            </>
          ) : (
            <p className="mt-1">
              {sight
                ? allTexts.sight.noMistakes
                : session
                  ? texts.noMistakesInSession
                  : texts.noMistakes}
            </p>
          )}
          {exerciseId && !advice && <p className="mt-3 text-gray-600">{texts.incomplete}</p>}
        </div>

        {isSongLearned && (
          <p className="rounded-lg bg-green-50 p-4 font-medium text-green-900">
            {allTexts.lesson.learned}
          </p>
        )}

        {isLessonStep(practiceStep) ? (
          <div className="rounded-lg border border-violet-200 p-4 text-sm text-gray-800">
            <h3 className="font-medium text-violet-900">{allTexts.lesson.stepByStep}</h3>
            <LessonText step={practiceStep} />
            <TipButton onClick={() => onPracticeStep(practiceStep)}>
              {allTexts.lesson.next}
            </TipButton>
          </div>
        ) : (
          practiceStep && (
            <div className="rounded-lg border border-violet-200 p-4 text-sm text-gray-800">
              <h3 className="font-medium text-violet-900">{texts.hardMeasures}</h3>
              <p className="mt-1">{texts.hardMeasuresText(practiceStep)}</p>
              <TipButton onClick={() => onPracticeStep(practiceStep)}>
                {allTexts.hint.practice(practiceStep)}
              </TipButton>
            </div>
          )
        )}

        {session && (
          <div className="rounded-lg border border-violet-200 p-4 text-sm text-gray-800">
            <h3 className="font-medium text-violet-900">
              {texts.session(session.part, session.parts)}
            </h3>
            <p className="mt-1">
              {session.isDone ? texts.partDone : texts.run(session.run, session.runs)}
            </p>
            {session.isDone ? (
              <TipButton onClick={session.onNext}>{nextLabel}</TipButton>
            ) : (
              <div className="mt-3">
                <ActionButton onClick={session.onNext}>{nextLabel}</ActionButton>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <ActionButton onClick={onRepeat}>{allTexts.common.playAgain}</ActionButton>
          {recommendation && canSlowDown && (
            <ActionButton onClick={onRepeatSlower}>{texts.againSlower}</ActionButton>
          )}
          {passage && (!practiceStep || isLessonStep(practiceStep)) && (
            <ActionButton onClick={() => onPracticePassage(passage.from, passage.to)}>
              {texts.loop(passage.from, passage.to)}
            </ActionButton>
          )}
        </div>
      </div>
    </Modal>
  )
}

/** Playing the same melody again is no longer playing at sight, so a new one comes first. */
function SightNext({ level, progress, nextLevel, onPlay }: SightResult) {
  const texts = useTexts().sight
  const next = progress?.mastered ? nextLevel : undefined
  return (
    <div className="rounded-lg border border-violet-200 p-4 text-sm text-gray-800">
      <h3 className="font-medium text-violet-900">{texts.levels[level.id].title}</h3>
      <p className="mt-1">
        {!progress
          ? texts.incomplete
          : progress.mastered
            ? texts.mastered
            : texts.streak(progress.streak, GOOD_MELODIES)}
      </p>
      <div className="flex flex-wrap items-center gap-x-4">
        {next && (
          <TipButton onClick={() => onPlay(next)}>
            {texts.nextLevel(texts.levels[next.id].title)}
          </TipButton>
        )}
        <TipButton onClick={() => onPlay(level)}>{texts.newMelody}</TipButton>
      </div>
    </div>
  )
}

function describeAdvice(advice: Advice, isInSession: boolean, { advice: texts }: Texts): string {
  switch (advice.type) {
    case 'move-on':
      if (isInSession) return texts.mastered
      return advice.next ? texts.moveOn : texts.allMastered
    case 'change':
      if (isInSession) return texts.changeInSession
      return advice.next ? texts.change : texts.hard
    case 'repeat':
      return texts.repeat(CLEAN_ACCURACY)
    case 'stop-waiting':
      return texts.stopWaiting
    case 'faster':
      return texts.faster
    case 'once-more':
      return texts.onceMore
  }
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
  const texts = useTexts()
  const { getNumber } = useFingerNumbers()
  return (
    <li className="flex items-center gap-2 text-sm text-gray-700">
      <span
        className="flex size-6 items-center justify-center rounded-full text-xs font-bold"
        style={{ backgroundColor: FINGER_COLORS[hand][finger], color: getFingerTextColor(hand) }}
      >
        {getNumber(finger)}
      </span>
      {texts.fingerRow({ hand, finger })}
      <span className="ml-auto tabular-nums">{texts.summary.notes(mistakes)}</span>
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
