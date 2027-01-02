import type { ExerciseText } from './texts'

const scale = (name: string, hint: string): ExerciseText => ({
  title: `${name}-Tonleiter`,
  description: `Eine Oktave: rechte Hand, linke Hand, dann beide. ${hint}`,
})

const position = (name: string, hint: string): ExerciseText => ({
  title: `Fünf Finger in ${name}`,
  description: `${hint} Rechte Hand, linke Hand, dann beide gespiegelt.`,
})

const rhythm = (number: number, beats: string): ExerciseText => ({
  title: `Rhythmus ${number}: auf ${beats}`,
  description: `Eine Hand spielt jeden Schlag, die andere nur auf ${beats}. Dann tauschen sie. Zähle laut mit.`,
})

/** By the id without '.mid'. Fingers are written as {1} to {5}, as in the English texts. */
export const GERMAN_EXERCISES: Record<string, ExerciseText> = {
  'five-fingers-right': {
    title: 'Fünf Finger, rechte Hand',
    description: 'Ein Finger pro Taste von C bis G. Halte die Hand ruhig.',
  },
  'five-fingers-left': {
    title: 'Fünf Finger, linke Hand',
    description: 'Dieselben Noten mit der linken Hand, die mit dem kleinen Finger beginnt.',
  },
  'five-fingers-mirrored': {
    title: 'Beide Hände gespiegelt',
    description:
      'Beide Hände benutzen gleichzeitig denselben Finger. So spielt es sich am leichtesten zusammen.',
  },
  'five-fingers-parallel': {
    title: 'Beide Hände parallel',
    description: 'Beide Hände spielen dieselben Noten, aber mit verschiedenen Fingern.',
  },
  'long-and-short': {
    title: 'Lange und kurze Noten',
    description:
      'Noten mit vier, zwei und einem Schlag. Zähle laut mit. Rechte Hand, linke Hand, dann beide.',
  },
  'steps-and-skips': {
    title: 'Schritte und Sprünge',
    description:
      'Von Finger {1} zu jedem anderen Finger, dann von Finger {5} aus. Spüre den Abstand, bevor du spielst.',
  },
  'question-and-answer': {
    title: 'Frage und Antwort',
    description:
      'Die linke Hand wiederholt, was die rechte spielt. Später wechseln sie sich doppelt so schnell ab.',
  },
  'moving-hand': {
    title: 'Die Hand versetzen',
    description:
      'Von C nach F und G und zurück. Schau voraus und bewege die Hand in der Pause. Rechte Hand, linke Hand, dann beide.',
  },
  'hands-held-thumbs': {
    title: 'Die Daumen bleiben liegen',
    description:
      'Halte beide Daumen gedrückt. Die anderen Finger spielen gespiegelt und ruhen auf ihren Tasten.',
  },
  'hands-held-pinkies': {
    title: 'Die kleinen Finger bleiben liegen',
    description:
      'Halte beide kleinen Finger gedrückt, während die anderen Finger gespiegelt spielen.',
  },
  'hands-right-double': {
    title: 'Rechte Hand doppelt so schnell',
    description: 'Zwei Noten in der rechten Hand für jede Note in der linken.',
  },
  'hands-left-double': {
    title: 'Linke Hand doppelt so schnell',
    description: 'Zwei Noten in der linken Hand für jede Note in der rechten.',
  },
  'hands-right-four': {
    title: 'Rechte Hand viermal so schnell',
    description:
      'Vier Noten in der rechten Hand für jede Note in der linken. Beginne sehr langsam.',
  },
  'hands-left-four': {
    title: 'Linke Hand viermal so schnell',
    description:
      'Vier Noten in der linken Hand für jede Note in der rechten. Beginne sehr langsam.',
  },
  'hands-right-skips': {
    title: 'Rechte Hand springt, linke geht',
    description: 'Die rechte Hand spielt {1}-{3}-{5}-{3}, die linke läuft auf und ab.',
  },
  'hands-left-skips': {
    title: 'Linke Hand springt, rechte geht',
    description: 'Die linke Hand spielt {5}-{3}-{1}-{3}, die rechte läuft auf und ab.',
  },
  'finger-pairs': {
    title: 'Benachbarte Finger',
    description:
      '{1}-{2}, {2}-{3}, {3}-{4} und {4}-{5} nacheinander. Spiele alle Noten gleich laut.',
  },
  'finger-pairs-wide': {
    title: 'Weiter entfernte Finger',
    description:
      '{1}-{3}, {2}-{4}, {3}-{5}, {1}-{4}, {2}-{5} und {1}-{5}. Hebe jeden Finger sauber an.',
  },
  'weak-fingers': {
    title: 'Finger {3}, {4} und {5}',
    description: 'Für die schwächere Seite der Hand. Hör auf, wenn es wehtut.',
  },
  'held-finger': {
    title: 'Ein Finger bleibt liegen',
    description:
      'Halte eine Taste, während die anderen Finger spielen. Rechte Hand, linke Hand, dann beide.',
  },
  'repeated-notes': {
    title: 'Fingerwechsel auf einer Taste',
    description:
      'Spiele jede Taste viermal mit {4}-{3}-{2}-{1}. Rechte Hand, linke Hand, dann beide.',
  },
  'hanon-1': {
    title: 'Hanon Nr. 1',
    description: 'Der Klassiker für gleichmäßige Finger, über zwei Oktaven. Beginne langsam.',
  },
  'thumb-under': {
    title: 'Den Daumen untersetzen',
    description:
      'Der Schlüssel zu jeder Tonleiter: Der Daumen geht unter Finger {3} hindurch, dann unter Finger {4}.',
  },
  'scale-c-major': scale('C-Dur', 'Nur weiße Tasten.'),
  'scale-c-major-contrary': {
    title: 'C-Dur in Gegenbewegung',
    description: 'Die Hände gehen mit denselben Fingern auseinander und wieder zusammen.',
  },
  'scale-c-major-two-octaves': {
    title: 'C-Dur über zwei Oktaven',
    description: 'Beide Hände. Die Daumen setzen zu verschiedenen Zeiten unter.',
  },
  'scale-g-major': scale('G-Dur', 'Eine schwarze Taste: Fis.'),
  'scale-d-major': scale('D-Dur', 'Zwei schwarze Tasten: Fis und Cis.'),
  'scale-f-major': scale(
    'F-Dur',
    'Eine schwarze Taste: B. Der rechte Daumen geht unter Finger {4} hindurch.',
  ),
  'scale-a-minor': scale('a-Moll', 'Harmonisches Moll, mit Gis.'),
  'scale-e-minor': scale('e-Moll', 'Harmonisches Moll, mit Fis und Dis.'),
  'scale-d-minor': scale('d-Moll', 'Harmonisches Moll, mit B und Cis.'),
  'scale-chromatic': {
    title: 'Chromatische Tonleiter',
    description: 'Finger {3} spielt die schwarzen Tasten. Rechte Hand, linke Hand, dann beide.',
  },
  'black-groups-two': {
    title: 'Zweiergruppen der schwarzen Tasten',
    description:
      'Finde Cis und Dis in drei Oktaven mit {2} und {3}. Versetze die Hand während der langen Note. Rechte Hand, linke Hand, dann beide.',
  },
  'black-groups-three': {
    title: 'Dreiergruppen der schwarzen Tasten',
    description:
      'Fis, Gis und Ais mit {2}, {3} und {4} in zwei Oktaven. Rechte Hand, linke Hand, dann beide.',
  },
  'black-neighbors': {
    title: 'Zwischen Weiß und Schwarz',
    description:
      'Jedes Paar benachbarter Finger auf einer weißen und einer schwarzen Taste. Spiele nah an den schwarzen Tasten, damit die Hand ruhig bleibt.',
  },
  'black-melody': {
    title: 'Melodie auf schwarzen Tasten',
    description:
      'Fünf Finger auf den fünf schwarzen Tasten von Fis bis Dis. Rechte Hand, linke Hand, dann beide.',
  },
  'black-melody-fifth': {
    title: 'Schwarze Melodie über einer Quinte',
    description:
      'Die linke Hand hält Fis und Cis unter der Melodie. Beim zweiten Mal spielt sie die beiden nacheinander.',
  },
  'five-fingers-d-major': position('D-Dur', 'Finger {3} liegt auf Fis.'),
  'five-fingers-a-major': position('A-Dur', 'Finger {3} liegt auf Cis.'),
  'five-fingers-e-major': position('E-Dur', 'Zwei schwarze Tasten: Fis und Gis.'),
  'five-fingers-c-minor': position('c-Moll', 'Finger {3} liegt auf Es.'),
  'five-fingers-b-major': position('H-Dur', 'Drei schwarze Tasten: Cis, Dis und Fis.'),
  'black-chords-sharps': {
    title: 'Die Akkorde A, D und E',
    description:
      'Finger {3} spielt eine schwarze Taste. Erst Ton für Ton, dann zusammen. Rechte Hand, linke Hand, dann beide.',
  },
  'black-chords-flats': {
    title: 'Die Akkorde Es, As und B',
    description:
      'In Akkorden darf auch der Daumen auf schwarze Tasten. Schiebe die ganze Hand zu ihnen hin. Rechte Hand, linke Hand, dann beide.',
  },
  'black-thumb-under': {
    title: 'Daumenuntersatz nach einer schwarzen Taste',
    description:
      'Der Daumen geht unter Finger {3} hindurch, dann unter Finger {4}, und landet immer auf einer weißen Taste. Rechte Hand, linke Hand, dann beide.',
  },
  'scale-a-major': scale('A-Dur', 'Drei schwarze Tasten: Fis, Cis und Gis.'),
  'scale-e-major': scale('E-Dur', 'Vier schwarze Tasten: Fis, Cis, Gis und Dis.'),
  'scale-b-major': scale(
    'H-Dur',
    'Alle fünf schwarzen Tasten. Sie liegt sehr bequem in der Hand. Die linke Hand beginnt mit Finger {4}.',
  ),
  'scale-b-flat-major': scale(
    'B-Dur',
    'Zwei schwarze Tasten: B und Es. Die rechte Hand beginnt mit Finger {2}, die linke mit {3}.',
  ),
  'scale-e-flat-major': scale(
    'Es-Dur',
    'Drei schwarze Tasten: B, Es und As. Beide Hände beginnen mit Finger {3}.',
  ),
  'broken-chords': {
    title: 'Gebrochene Akkorde',
    description: 'C, F, G und C mit {1}-{3}-{5}, beide Hände zusammen.',
  },
  arpeggios: {
    title: 'Arpeggien über eine Oktave',
    description: 'C, F, G und C. Lass das Handgelenk der Hand folgen.',
  },
  'major-and-minor': {
    title: 'Dur und Moll',
    description:
      'C, G, D und A. Nur der Mittelfinger bewegt sich. Rechte Hand, linke Hand, dann beide.',
  },
  'chord-inversions': {
    title: 'Umkehrungen',
    description: 'C-Dur in allen Lagen. Rechte Hand, linke Hand, dann beide.',
  },
  cadence: {
    title: 'Akkordfolge C–F–C–G–C',
    description: 'Die Akkorde unzähliger Lieder, mit kleinen Bewegungen dazwischen.',
  },
  'cadence-minor': {
    title: 'Akkordfolge Am–Dm–Am–E–Am',
    description: 'Dieselben Bewegungen in a-Moll. Achte auf das Gis im E-Dur-Akkord.',
  },
  thirds: {
    title: 'Zwei Finger zugleich',
    description:
      '{1}-{3}, {2}-{4} und {3}-{5} genau gleichzeitig. Rechte Hand, linke Hand, dann beide.',
  },
  'two-against-one': {
    title: 'Zwei Noten gegen eine',
    description: 'Eine Hand spielt doppelt so schnell wie die andere, dann tauschen sie.',
  },
  'three-against-two': {
    title: 'Drei Noten gegen zwei',
    description:
      'Erst Triolen über einzelnen Schlägen, dann über zwei Noten pro Schlag. Die Hände tauschen die Rollen.',
  },
  'alberti-bass': {
    title: 'Melodie über einem Alberti-Bass',
    description: 'Die linke Hand begleitet gleichmäßig und leise, die rechte singt.',
  },
  'rhythm-1': rhythm(1, '1'),
  'rhythm-2': rhythm(2, '1 und 3'),
  'rhythm-3': rhythm(3, '1, 2 und 3'),
  'rhythm-4': rhythm(4, '1 und 2'),
  'rhythm-5': rhythm(5, '1 und 4'),
  'rhythm-6': rhythm(6, '1, 2 und 4'),
  'rhythm-7': rhythm(7, '1, 3 und 4'),
  'rhythm-changing-1': {
    title: 'Linke Hand wechselt die Note',
    description: 'Rhythmus 1: Die linke Hand spielt nur auf 1, aber jedes Mal eine neue Note.',
  },
  'rhythm-changing-5': {
    title: 'Wechselnde Noten mit Rhythmus 5',
    description: 'Die linke Hand spielt auf 1 und 4 und wechselt mit jedem Takt die Note.',
  },
  'rhythm-changing-7': {
    title: 'Wechselnde Noten mit Rhythmus 7',
    description:
      'Die linke Hand spielt jeden Schlag und wechselt die Note, die rechte lässt die 2 aus.',
  },
  'rhythm-mix': {
    title: 'Rhythmus 5 und 7 gemischt',
    description: 'Die rechte Hand wechselt mit jedem Takt den Rhythmus, die linke Hand ihre Note.',
  },
  'rhythm-eighths': {
    title: 'Viertel und Achtel',
    description:
      'Die linke Hand hält den Takt. Zähle „1 und 2 und“ für die Achtel in der rechten Hand.',
  },
  'rhythm-dotted': {
    title: 'Punktierte Viertel',
    description: 'Eine lange Note und eine kurze. Die kurze kommt nach Schlag 2 oder 4, auf „und“.',
  },
  'rhythm-syncopation': {
    title: 'Synkopen',
    description:
      'Die rechte Hand spielt zwischen den Schlägen. Die linke darf sich nicht mitziehen lassen.',
  },
  'left-pattern-wave': {
    title: 'Den Akkord auf und ab',
    description:
      'C, G, Am und F mit {5}-{3}-{1}-{3}. Erst die linke Hand allein, dann mit Akkorden.',
  },
  'left-pattern-waltz': {
    title: 'Walzer',
    description:
      'Ein Basston auf 1, der Akkord leicht auf 2 und 3. Dann kommt die rechte Hand mit ihren Akkorden dazu.',
  },
  'left-pattern-octaves': {
    title: 'Gebrochene Oktaven',
    description:
      'Kleiner Finger und Daumen im Wechsel. Lass den Unterarm pendeln und hör auf, wenn es wehtut.',
  },
  'left-pattern-wide': {
    title: 'Weit und fließend',
    description:
      'Die linke Hand dreht sich über Finger {2}, um über die Oktave hinauszureichen. Bleib locker.',
  },
  'left-pattern-driving': {
    title: 'Außen, Mitte',
    description:
      'Oktave und Quinte im Wechsel, für schwungvolle Lieder. Halte das Handgelenk locker.',
  },
  'left-pattern-story': {
    title: 'Alle drei Muster',
    description: 'Dieselben Akkorde mit jedem Muster nacheinander, von ruhig bis lebhaft.',
  },
}
