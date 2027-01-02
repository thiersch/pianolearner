import type { Language } from '@/features/i18n/language'
import type { SongMetadata } from '@/types'

/** Only those that differ from the English ones. */
const GERMAN_TITLES: Record<string, string> = {
  'aida-triumphal-march.mid': 'Triumphmarsch aus Aida - Giuseppe Verdi',
  'canon-in-d.mid': 'Kanon in D - Johann Pachelbel',
  'coming-round-the-mountain.mid': 'Von den blauen Bergen kommen wir - Traditionell',
  'frere-jacques.mid': 'Bruder Jakob - Traditionell',
  'fur-elise.mid': 'Für Elise - Ludwig van Beethoven',
  'glory-glory-hallelujah.mid': 'Glory, Glory, Hallelujah - Traditionell',
  'greensleeves.mid': 'Greensleeves - Unbekannt',
  'gymnopedie-no1.mid': 'Gymnopédie Nr. 1 - Erik Satie',
  'hejo-spann-den-wagen-an.mid': 'Hejo, spann den Wagen an - Traditionell',
  'in-the-hall-of-the-mountain-king.mid': 'In der Halle des Bergkönigs - Edvard Grieg',
  'kuckuck.mid': 'Kuckuck, Kuckuck, ruft’s aus dem Wald - Traditionell',
  'la-cucaracha.mid': 'La Cucaracha - Unbekannt',
  'march-in-d-major.mid': 'Marsch in D-Dur - Johann Sebastian Bach',
  'minuet-in-g-major.mid': 'Menuett in G-Dur - Christian Petzold',
  'moonlight-sonata.mid': 'Mondscheinsonate - Ludwig van Beethoven',
  'ode-to-joy.mid': 'Ode an die Freude - Ludwig van Beethoven',
  'sonata-no-11.mid': 'Klaviersonate Nr. 11 - Wolfgang Amadeus Mozart',
  'swan-lake.mid': 'Schwanensee - Pjotr Iljitsch Tschaikowski',
  'toreador.mid': 'Auf in den Kampf, Torero - Georges Bizet',
  'twinkle-twinkle-little-star.mid': 'Funkel, funkel, kleiner Stern',
  'when-the-saints-go-marching-in.mid': 'When the Saints Go Marching In - Traditionell',
}

export function translateTitle(song: SongMetadata, language: Language): SongMetadata {
  const title = language === 'de' && song.source === 'builtin' ? GERMAN_TITLES[song.id] : undefined
  return title ? { ...song, title } : song
}
