import { exercises } from '@/features/exercises'
import { getExerciseText } from '@/features/exercises/texts'
import { GERMAN_EXERCISES } from '@/features/exercises/texts.de'
import { getInstrumentLabel } from '@/features/synth/instrument-names'
import type { InstrumentName } from '@/features/synth/types'
import { pickLanguage, TEXTS } from '.'

describe('the language', () => {
  it('follows the browser', () => {
    expect(pickLanguage(['de-AT', 'en'])).toBe('de')
    expect(pickLanguage(['en-GB', 'de'])).toBe('en')
    expect(pickLanguage(['fr-FR', 'de'])).toBe('de')
    expect(pickLanguage(['fr'])).toBe('en')
    expect(pickLanguage([])).toBe('en')
  })
})

describe('German texts', () => {
  it('exist for every exercise, and only for those', () => {
    const ids = exercises.map(({ id }) => id.replace('.mid', ''))
    expect(Object.keys(GERMAN_EXERCISES).sort()).toEqual(ids.sort())
    const titles = exercises.map((exercise) => getExerciseText(exercise, 'de').title)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('name the same beats as the English ones', () => {
    const getBeats = (text: string) => text.match(/\d/g)
    for (const exercise of exercises.filter(({ id }) => /^rhythm-\d/.test(id))) {
      expect(getBeats(getExerciseText(exercise, 'de').title)).toEqual(getBeats(exercise.title))
    }
  })

  it('are missing nowhere', () => {
    // Words that are the same in both languages
    const SAME = ['Dialog', 'Hardware', 'Instrument', 'Auto', 'LH', 'RH', '127', 'Tempo']
    const collect = (value: unknown): string[] =>
      typeof value === 'string'
        ? [value]
        : typeof value === 'object' && value !== null
          ? Object.values(value).flatMap(collect)
          : []
    const english = new Set(collect(TEXTS.en))
    expect(collect(TEXTS.de).filter((text) => english.has(text) && !SAME.includes(text))).toEqual(
      [],
    )
  })

  it('name the instruments of MIDI files', () => {
    const getLabel = (name: string) => getInstrumentLabel(name as InstrumentName, 'de')
    expect(getLabel('acoustic_grand_piano')).toBe('Konzertflügel')
    expect(getLabel('acoustic grand piano')).toBe('Konzertflügel')
    expect(getLabel('lead 8 (bass + lead)')).toBe('Lead 8 (Bass)')
  })

  it('use the right number and case', () => {
    const { hint, songs, tempo } = TEXTS.de
    expect(hint.hard({ from: 3, to: 3, hand: 'both' })).toBe('Takt 3 klappt noch nicht.')
    expect(hint.practice({ from: 3, to: 4, hand: 'left' })).toBe(
      'Takte 3–4 mit der linken Hand üben',
    )
    expect(songs.status({ type: 'hard', measures: 1 })).toBe('1 schwieriger Takt')
    expect(tempo.clean(100)).toBe('Sauber in vollem Tempo!')
  })
})
