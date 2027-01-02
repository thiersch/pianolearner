import type { Advice } from '@/features/progress'
import { goToNextPart, goToPart, isPartDone, type Session } from './session'

/** How long the result is shown before the next run starts. */
export const BREAK_SECONDS = 10
/** Every keyboard with at least 49 keys has C2 and C6, and its outer keys are at least as far out. */
const LOWEST_KEYS = 36
const HIGHEST_KEYS = 84

const SLOWER_BELOW = 70
const FASTER_FROM = 90
const MIN_LOOP_SECONDS = 60

/**
 * What comes after a run. 'song' skips the other parts, because the time is up. 'lesson' is the next
 * step of learning the song.
 */
export type HandsFreeStep =
  | 'repeat'
  | 'faster'
  | 'slower'
  | 'without-waiting'
  | 'lesson'
  | 'next-part'
  | 'song'
  | 'finish'

type Result = {
  session: Session
  /** Only for complete runs through an exercise. */
  advice?: Advice
  /** All notes of the level are known. */
  isLevelKnown?: boolean
  /** In percent. Missing if the tempo doesn't matter. */
  accuracy?: number
  speed: number
  waiting: boolean
  canSlowDown: boolean
  isTimeUp: boolean
  /** There is more to learn in the song, step by step. */
  hasLesson?: boolean
}

const getSongIndex = ({ parts, index }: Session) =>
  parts.findIndex((part, i) => i > index && part.kind === 'song')

const isLastPart = ({ parts, index }: Session) => index >= parts.length - 1

/** Whether to stop looping. When the time is up, a song still gets a few passes. */
export function isLoopOver(session: Session, isTimeUp: boolean): boolean {
  const part = session.parts[session.index]
  if (!part) return true
  return isPartDone(part, {}) || (isTimeUp && (part.loopSeconds ?? 0) >= MIN_LOOP_SECONDS)
}

/** Decides what to play after a run. Expects the session after the run was counted. */
export function planStep(result: Result): HandsFreeStep {
  const { session, advice, isLevelKnown, accuracy, speed, waiting } = result
  if (result.isTimeUp) return getSongIndex(session) < 0 ? 'finish' : 'song'
  const part = session.parts[session.index]
  if (!part || isPartDone(part, { advice, isLevelKnown })) {
    return isLastPart(session) ? 'finish' : 'next-part'
  }
  if (result.hasLesson) return 'lesson'
  if (advice?.type === 'stop-waiting') return 'without-waiting'
  // While waiting for the right keys, the tempo says nothing.
  if (accuracy === undefined || waiting) return 'repeat'
  if (accuracy < SLOWER_BELOW && result.canSlowDown) return 'slower'
  if (accuracy >= FASTER_FROM && speed < 1) return 'faster'
  return 'repeat'
}

const leavesPart = (step: HandsFreeStep) =>
  step === 'next-part' || step === 'song' || step === 'finish'

/** What the user can choose instead. */
export function getOtherStep(session: Session, step: HandsFreeStep): HandsFreeStep {
  if (leavesPart(step)) return 'repeat'
  return isLastPart(session) ? 'finish' : 'next-part'
}

/** The session after the step. Unchanged if the same part is played again. */
export function applyStep(session: Session, step: HandsFreeStep, now: number): Session {
  switch (step) {
    case 'next-part':
      return goToNextPart(session, now)
    case 'song':
      return goToPart(session, getSongIndex(session), now)
    case 'finish':
      return goToPart(session, session.parts.length, now)
    default:
      return session
  }
}

/** Only the outer keys, which are easy to find and rarely needed by accident. */
export function getBreakKey(midiNote: number): 'lowest' | 'highest' | undefined {
  if (midiNote <= LOWEST_KEYS) return 'lowest'
  if (midiNote >= HIGHEST_KEYS) return 'highest'
  return undefined
}
