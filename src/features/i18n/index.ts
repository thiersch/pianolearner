import { de } from './de'
import { en, type Texts } from './en'
import { useLanguage, type Language } from './language'

export * from './language'
export type { Texts } from './en'

/** English decides which texts exist. The compiler complains if one is missing in German. */
export const TEXTS: Record<Language, Texts> = { en, de }

/** All texts of the interface in the language of the user. */
export const useTexts = (): Texts => TEXTS[useLanguage()]
