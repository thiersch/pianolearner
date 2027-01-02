import { exercises } from '@/features/exercises'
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
    for (const { title, description } of exercises) {
      for (const text of [title, description]) {
        expect(text).not.toMatch(/fingers? \d|\d-\d/i)
        expect(formatFingerText(text, true)).not.toMatch(/[{}]/)
      }
    }
  })
})
