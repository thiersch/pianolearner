import type { Language } from '@/features/i18n/language'
import type { SongMetadata } from '@/types'

/** Only those that differ from the English ones. */
const GERMAN_TITLES: Record<string, string> = {
  'aida-triumphal-march.mid': 'Triumphmarsch aus Aida - Giuseppe Verdi',
  'alle-meine-entchen.mid': 'Alle meine Entchen - Traditionell',
  'amazing-grace.mid': 'Amazing Grace - Traditionell',
  'auld-lang-syne.mid': 'Nehmt Abschied, Brüder (Auld Lang Syne) - Traditionell',
  'bella-ciao.mid': 'Bella Ciao - Traditionell',
  'brahms-lullaby.mid': 'Guten Abend, gut’ Nacht - Johannes Brahms',
  'canon-in-d.mid': 'Kanon in D - Johann Pachelbel',
  'coming-round-the-mountain.mid': 'Von den blauen Bergen kommen wir - Traditionell',
  'frere-jacques.mid': 'Bruder Jakob - Traditionell',
  'fur-elise.mid': 'Für Elise - Ludwig van Beethoven',
  'glory-glory-hallelujah.mid': 'Glory, Glory, Hallelujah - Traditionell',
  'greensleeves.mid': 'Greensleeves - Unbekannt',
  'gymnopedie-no1.mid': 'Gymnopédie Nr. 1 - Erik Satie',
  'hejo-spann-den-wagen-an.mid': 'Hejo, spann den Wagen an - Traditionell',
  'heinrich-der-vogler.mid': 'Heinrich der Vogler - Carl Loewe',
  'in-the-hall-of-the-mountain-king.mid': 'In der Halle des Bergkönigs - Edvard Grieg',
  'klein-haeschen.mid': 'Klein Häschen wollt spazieren gehn - Traditionell',
  'kuckuck.mid': 'Kuckuck, Kuckuck, ruft’s aus dem Wald - Traditionell',
  'la-cucaracha.mid': 'La Cucaracha - Unbekannt',
  'largo-new-world.mid': 'Largo aus der Sinfonie „Aus der Neuen Welt“ - Antonín Dvořák',
  'lightly-row.mid': 'Hänschen klein - Traditionell',
  'march-in-d-major.mid': 'Marsch in D-Dur - Johann Sebastian Bach',
  'mary-had-a-little-lamb.mid': 'Mary Had a Little Lamb - Traditionell',
  'minuet-in-g-major.mid': 'Menuett in G-Dur - Christian Petzold',
  'moonlight-sonata.mid': 'Mondscheinsonate - Ludwig van Beethoven',
  'ode-to-joy.mid': 'Ode an die Freude - Ludwig van Beethoven',
  'silent-night.mid': 'Stille Nacht - Franz Xaver Gruber',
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
