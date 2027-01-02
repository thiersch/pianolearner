import { useFingerNumbers } from '@/features/fingering/numbering'
import { useLanguage, type Language } from '@/features/i18n/language'
import type { Exercise } from './exercises'
import { GERMAN_EXERCISES } from './texts.de'

export type ExerciseText = { title: string; description: string }

/** With marks for the fingers. The English texts are part of the exercises. */
export function getExerciseText(exercise: Exercise, language: Language): ExerciseText {
  const german = language === 'de' ? GERMAN_EXERCISES[exercise.id.replace('.mid', '')] : undefined
  return german ?? { title: exercise.title, description: exercise.description }
}

/** The texts to show, in the language of the user and with the fingers as the user counts them. */
export function useExerciseTexts(): (exercise: Exercise) => ExerciseText {
  const language = useLanguage()
  const { formatText } = useFingerNumbers()
  return (exercise) => {
    const { title, description } = getExerciseText(exercise, language)
    return { title: formatText(title), description: formatText(description) }
  }
}
