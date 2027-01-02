import { exercises } from '@/features/exercises'
import { getExerciseText } from '@/features/exercises/texts'
import { LANGUAGES, TEXTS } from '@/features/i18n'
import { formatFingerText, getFingerNumber } from './numbering'

describe('finger numbers', () => {
  it('count from 1 or from 0', () => {
    expect(getFingerNumber(1, false)).toBe(1)
    expect(getFingerNumber(5, false)).toBe(5)
    expect(getFingerNumber(1, true)).toBe(0)
    expect(getFingerNumber(5, true)).toBe(4)
  })

  it('are replaced in texts, but other numbers are not', () => {
    const text = 'Finger {3} plays on 1 and 4, then {1}-{5}.'
    expect(formatFingerText(text, false)).toBe('Finger 3 plays on 1 and 4, then 1-5.')
    expect(formatFingerText(text, true)).toBe('Finger 2 plays on 1 and 4, then 0-4.')
  })

  it('are marked in all texts of the exercises', () => {
    for (const exercise of exercises) {
      for (const language of LANGUAGES) {
        const { title, description } = getExerciseText(exercise, language)
        for (const text of [title, description]) {
          expect(text).not.toMatch(/fingern? \d|fingers \d|\d-\d/i)
          expect(formatFingerText(text, true)).not.toMatch(/[{}]/)
        }
      }
    }
  })

  it('are the same in all languages', () => {
    const getMarks = (text: string) => text.match(/\{\d\}/g)?.sort()
    for (const exercise of exercises) {
      const english = getExerciseText(exercise, 'en')
      const german = getExerciseText(exercise, 'de')
      expect(getMarks(german.title)).toEqual(getMarks(english.title))
      expect(getMarks(german.description)).toEqual(getMarks(english.description))
    }
  })

  it('are marked in what an exercise trains', () => {
    for (const { skill } of Object.values(TEXTS)) {
      const thumb = skill({ type: 'thumb-under', hand: 'right', fingers: [1, 3] })
      expect(thumb).toContain('{3}')
      const chord = skill({ type: 'together', hand: 'left', fingers: [1, 3, 5] })
      expect(chord.match(/\{\d\}/g)).toEqual(['{1}', '{3}', '{5}'])
    }
  })
})
