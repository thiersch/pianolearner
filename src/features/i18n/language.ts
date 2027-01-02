import Storage from '@/features/persist/storage'
import { isBrowser } from '@/utils'
import { atom, useAtom, useAtomValue } from 'jotai'

export const LANGUAGES = ['en', 'de'] as const
export type Language = (typeof LANGUAGES)[number]

const LANGUAGE_KEY = 'language'

const isLanguage = (value: unknown): value is Language => LANGUAGES.includes(value as Language)

/** The first language of the browser that the app speaks. */
export function pickLanguage(preferred: readonly string[]): Language {
  return preferred.map((tag) => tag.toLowerCase().split('-')[0]).find(isLanguage) ?? 'en'
}

function getInitialLanguage(): Language {
  const saved = Storage.get(LANGUAGE_KEY)
  if (isLanguage(saved)) return saved
  return isBrowser() ? pickLanguage(globalThis.navigator?.languages ?? []) : 'en'
}

const savedAtom = atom(getInitialLanguage())
export const languageAtom = atom(
  (get) => get(savedAtom),
  (_get, set, language: Language) => {
    set(savedAtom, language)
    Storage.set(LANGUAGE_KEY, language)
  },
)

export const useLanguage = () => useAtomValue(languageAtom)
export const useLanguageState = () => useAtom(languageAtom)

/** For numbers and sorting. Keeps the region of the browser if it's the same language. */
export function getLocale(language: Language): string {
  const tags = globalThis.navigator?.languages ?? []
  return (
    tags.find((tag) => pickLanguage([tag]) === language && tag.startsWith(language)) ?? language
  )
}
