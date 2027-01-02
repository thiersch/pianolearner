import type { Language } from '@/features/i18n/language'
import {
  getAlter,
  getFixedDoNoteFromKey,
  getKey,
  getOctave,
  type KEY_SIGNATURE,
  type NOTE_LABELS,
} from './key-signature'

/** German names of a white key that may be raised (1) or lowered (-1): B is H, and B♭ is B. */
export function getGermanName(step: string, alter: number): string {
  if (step === 'B') return ['B', 'H', 'His'][alter + 1]
  if (alter === 0) return step
  if (alter > 0) return `${step}is`
  return step === 'E' || step === 'A' ? `${step}s` : `${step}es`
}

/** E.g. 'F#', or 'Fis' in German. */
export function getNoteName(
  note: number,
  language: Language,
  keySignature: KEY_SIGNATURE = 'C',
): string {
  // The key omits accidentals that are part of the signature, so B could also mean B♭.
  const step = getKey(note, keySignature)[0]
  const alter = getAlter(note, step)
  return language === 'de' ? getGermanName(step, alter) : step + ['♭', '', '#'][alter + 1]
}

/** E.g. 'F#4' or 'Fis4' */
export const getNoteNameWithOctave = (note: number, language: Language): string =>
  getNoteName(note, language).replace('#', '♯') + getOctave(note)

/** The label for a note, or only for its step if there is an accidental in front of it. */
export function getNoteLabel(
  note: number,
  labels: Exclude<NOTE_LABELS, 'none'>,
  language: Language,
  keySignature: KEY_SIGNATURE,
  isStepOnly = false,
): string {
  const name = getNoteName(note, 'en', keySignature)
  if (labels === 'fixed-do') return getFixedDoNoteFromKey(isStepOnly ? name[0] : name)
  // In German, the accidental changes the name of the step.
  if (language === 'de') return getNoteName(note, language, keySignature)
  return isStepOnly ? name[0] : name
}
