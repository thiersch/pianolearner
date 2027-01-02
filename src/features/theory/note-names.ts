import type { Language } from '@/features/i18n/language'
import {
  getFixedDoNoteFromKey,
  getKey,
  getNote,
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
  const key = getKey(note, keySignature)
  if (language !== 'de') return key
  // The key omits accidentals that are part of the signature, so B could also mean B♭.
  const step = key[0]
  const distance = (note - getNote(`${step}4`) + 120) % 12
  return getGermanName(step, distance > 6 ? distance - 12 : distance)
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
  const key = getKey(note, keySignature)
  if (labels === 'fixed-do') return getFixedDoNoteFromKey(isStepOnly ? key[0] : key)
  // In German, the accidental changes the name of the step.
  if (language === 'de') return getNoteName(note, language, keySignature)
  return isStepOnly ? key[0] : key
}
