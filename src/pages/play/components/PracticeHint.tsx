import { useTexts } from '@/features/i18n'
import { isLessonStep, type LessonStep, type PracticeStep } from '@/features/song-progress'
import { X } from 'lucide-react'

const PRIMARY =
  'cursor-pointer rounded-md bg-violet-600 px-3 py-2 font-medium text-white hover:bg-violet-700'
const SECONDARY =
  'cursor-pointer rounded-md border border-gray-300 px-3 py-2 font-medium text-gray-700 hover:bg-gray-50'

type PracticeHintProps = {
  /** The step that was just finished, if any. */
  done?: PracticeStep
  /** What to practice now. Missing if no measure is hard and the whole song is learned. */
  next?: PracticeStep
  /** The other way to practice, if the next step is only about hard measures. */
  lesson?: LessonStep
  /** Only if this part of the daily session is done. */
  sessionNext?: { label: string; onClick: () => void }
  onPractice: (step: PracticeStep) => void
  onPlaySong: () => void
  onClose: () => void
}

/** Suggests what to practice in a song, and what comes after it. */
export function PracticeHint({
  done,
  next,
  lesson,
  sessionNext,
  onPractice,
  onPlaySong,
  onClose,
}: PracticeHintProps) {
  const texts = useTexts()
  const hasOtherWay = lesson && next && !isLessonStep(next)
  return (
    // Below the finger legend and the notice about the tempo
    <div className="pointer-events-none absolute inset-x-0 top-42 z-10 flex justify-center px-4 md:top-16">
      <div
        role="status"
        className="pointer-events-auto relative max-w-sm rounded-lg bg-white p-4 pr-10 text-sm text-gray-800 shadow-lg ring-1 ring-gray-200"
      >
        {done && (
          <p className="font-medium">
            {isLessonStep(done) ? texts.lesson.done(done) : texts.hint.done(done)}
          </p>
        )}
        {sessionNext && <p className="mt-1">{texts.summary.partDone}</p>}
        {isLessonStep(next) ? (
          <>
            {!done && <p className="font-medium">{texts.lesson.title}</p>}
            {!done && next.lesson.number === 1 && <p className="mt-1">{texts.lesson.intro}</p>}
            <LessonText step={next} />
          </>
        ) : next ? (
          !done && <p>{texts.hint.hard(next)}</p>
        ) : (
          isLessonStep(done) && <p className="mt-1">{texts.lesson.learned}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {sessionNext && (
            <button type="button" className={PRIMARY} onClick={sessionNext.onClick}>
              {sessionNext.label}
            </button>
          )}
          {next && (
            <button
              type="button"
              className={sessionNext ? SECONDARY : PRIMARY}
              onClick={() => onPractice(next)}
            >
              {!isLessonStep(next)
                ? texts.hint.practice(next, done)
                : done
                  ? texts.lesson.next
                  : texts.lesson.start}
            </button>
          )}
          {hasOtherWay && (
            <button type="button" className={SECONDARY} onClick={() => onPractice(lesson)}>
              {texts.lesson.stepByStep}
            </button>
          )}
          {done && (
            <button type="button" className={SECONDARY} onClick={onPlaySong}>
              {texts.hint.playSong}
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label={texts.common.close}
          className="absolute top-2 right-2 cursor-pointer rounded p-1 text-gray-500 hover:bg-gray-100"
          onClick={onClose}
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  )
}

/** E.g. 'Step 3 of 12: Measures 1–4' */
export function LessonText({ step }: { step: LessonStep }) {
  const texts = useTexts().lesson
  const { number, total } = step.lesson
  return (
    <p className="mt-1">
      {texts.progress(number, total)}: {texts.describe(step)}
    </p>
  )
}
