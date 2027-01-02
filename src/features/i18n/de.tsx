import type { Finger } from '@/features/fingering/types'
import type { Texts } from './en'

type HandName = 'left' | 'right'
type FingerOfHand = { hand: HandName; finger: Finger }

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
const list = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} und ${items.at(-1)}` : items.join()
/** With a space that doesn't break. */
const percent = (value: number) => `${value}\u00a0%`

const fingers: Record<Finger, string> = {
  1: 'Daumen',
  2: 'Zeigefinger',
  3: 'Mittelfinger',
  4: 'Ringfinger',
  5: 'Kleiner Finger',
}
/** E.g. 'linker Ringfinger' */
const fingerOf = ({ hand, finger }: FingerOfHand) =>
  `${hand === 'left' ? 'linker' : 'rechter'} ${finger === 5 ? 'kleiner Finger' : fingers[finger]}`
const handOf = { left: 'der linken Hand', right: 'der rechten Hand' }

type Step = { from: number; to: number; hand: HandName | 'both' }
const measures = ({ from, to }: Pick<Step, 'from' | 'to'>) =>
  from === to ? `Takt ${from}` : `Takte ${from}–${to}`
const withHand = ({ hand }: Step) => (hand === 'both' ? '' : ` mit ${handOf[hand]}`)
const notYet = ({ from, to }: Step) =>
  from === to ? `Takt ${from} klappt noch nicht.` : `Die Takte ${from}–${to} klappen noch nicht.`

/** Nach der Zahl der Halbtöne */
const INTERVALS = [
  'Prime',
  'kleine Sekunde',
  'große Sekunde',
  'kleine Terz',
  'große Terz',
  'Quarte',
  'Tritonus',
  'Quinte',
  'kleine Sexte',
  'große Sexte',
  'kleine Septime',
  'große Septime',
  'Oktave',
]

export const de: Texts = {
  common: {
    close: 'Schließen',
    back: 'Zurück',
    playAgain: 'Noch einmal',
    dialog: 'Dialog',
    notifications: 'Meldungen ({hotkey})',
    percent,
  },
  update: {
    available: 'Eine neue Version ist bereit.',
    start: 'Jetzt aktualisieren',
  },

  nav: {
    songs: 'Lieder',
    exercises: 'Übungen',
    notes: 'Noten lesen',
    freeplay: 'Freies Spiel',
    about: 'Über',
    openMenu: 'Menü öffnen',
  },
  footer: 'Fußzeile',
  rights: 'Alle Rechte vorbehalten.',

  home: {
    title: 'Hier beginnt dein Weg zum Klavier',
    subtitle: 'Keyboard anschließen und direkt im Browser lernen',
    why: 'Warum Sightread',
    reasons: 'Ein paar Gründe, es auszuprobieren.',
    ownMusic: 'Deine eigene Musik',
    ownMusicText:
      'Funktioniert mit jeder MIDI-Datei. Welche Spur zu welcher Hand gehört, wird automatisch erkannt.',
    ownPace: 'Lerne in deinem Tempo',
    ownPaceText:
      'Mit einstellbarem Tempo und Wartemodus spielst du langsamer und achtest auf die richtigen Töne.',
    modes: 'Mehrere Ansichten',
    modesText: 'Fallende Noten oder laufendes Notenblatt: Wähle, womit du am besten lernst.',
    preview: 'Vorschau',
    play: 'Vorschau abspielen',
    pause: 'Vorschau anhalten',
    song: 'Lied',
  },

  songs: {
    pageTitle: 'Lied auswählen',
    title: 'Ein Lied lernen',
    intro: 'Wähle ein Lied und die Einstellungen, und leg los',
    search: 'Titel suchen',
    folders: 'Ordner',
    table: 'Lieder',
    columnTitle: 'Titel',
    columnLevel: 'Stufe',
    columnLength: 'Länge',
    levels: {
      'very-easy': 'Sehr leicht',
      easy: 'Leicht',
      medium: 'Mittel',
      hard: 'Schwer',
      'very-hard': 'Sehr schwer',
    },
    unknownLevel: 'Unbekannt',
    noResults: 'Nichts gefunden',
    count: (count) => plural(count, 'Lied', 'Lieder'),
    status: (status) => {
      switch (status.type) {
        case 'hard':
          return plural(status.measures, 'schwieriger Takt', 'schwierige Takte')
        case 'hands-alone':
          return 'Hände einzeln klappen'
        case 'good':
          if (status.speed === 0) return 'Töne sitzen, noch nicht im Takt'
          return status.speed < 1
            ? `Klappt gut bei ${percent(Math.round(status.speed * 100))} Tempo`
            : 'Klappt gut'
      }
    },
  },

  folders: {
    addTitle: 'Musikordner hinzufügen',
    unsupported: 'Browser nicht unterstützt',
    unsupportedText:
      'Ordner lassen sich nur in Browsern wie Chrome und Edge einbinden, weil andere die nötige Schnittstelle (File System Access API) nicht haben. Bitte wechsle zu einem dieser Browser.',
    title: 'Ordner verwalten',
    subtitle: 'Ordne deine Musiksammlung',
    heading: (count) => `Ordner (${count})`,
    scan: 'Neu einlesen',
    add: 'Ordner hinzufügen',
    needsPermission: 'Bitte lies die Ordner neu ein, um den Zugriff auf deine Musik zu erlauben.',
    empty: 'Noch keine Ordner',
    emptyText: 'Füge einen Ordner hinzu, um loszulegen',
    songs: (count) => plural(count, 'Lied', 'Lieder'),
    remove: 'Ordner entfernen',
    total: (songs, folders) =>
      `Insgesamt ${plural(songs, 'Lied', 'Lieder')} in ${plural(folders, 'Ordner', 'Ordnern')}`,
  },

  preview: {
    subtitle: 'MIDI-Vorschau',
    play: 'Vorschau abspielen',
    pause: 'Vorschau anhalten',
    tracks: 'Spuren',
    notes: 'Noten',
    playNow: 'Jetzt spielen',
    pressEnter: (key) => <>Mit {key} starten</>,
  },

  exercises: {
    title: 'Fingerübungen',
    intro:
      'Jede Übung hat ihren passenden Fingersatz. Beginne langsam, ändere das Tempo in den Einstellungen und mach eine Pause, wenn deine Hand müde wird.',
    randomPart: 'Am Ende einen zufälligen Teil mit denselben Fingern anhängen',
    countFromZero: 'Finger von 0 (Daumen) bis 4 (kleiner Finger) zählen',
    view: 'Ansicht',
    views: { paths: 'Übungspfade', all: 'Alle Übungen' },
    level: 'Schwierigkeit',
    groups: {
      'First steps': 'Erste Schritte',
      'Two hands together': 'Beide Hände zusammen',
      'Finger strength': 'Fingerkraft',
      Scales: 'Tonleitern',
      'Black keys': 'Schwarze Tasten',
      'Chords and arpeggios': 'Akkorde und Arpeggien',
      'Hand independence': 'Unabhängige Hände',
      'Rhythms for two hands': 'Rhythmen für zwei Hände',
      'Left-hand patterns': 'Begleitmuster für die linke Hand',
    },
    levels: { All: 'Alle', Easy: 'Leicht', Medium: 'Mittel', Hard: 'Schwer' },
    paths: {
      basics: {
        title: 'Erste Schritte',
        description:
          'Beginne hier: Tasten finden, Notenwerte kennenlernen und beide Hände benutzen.',
      },
      rhythm: {
        title: 'Sicherer Rhythmus',
        description: 'Eine Hand hält den Takt, die andere spielt ihren eigenen Rhythmus.',
      },
      chords: {
        title: 'Akkorde und Begleitung',
        description: 'Von zwei Tasten zugleich bis zu den Begleitmustern vieler Lieder.',
      },
      scales: {
        title: 'Tonleitern',
        description: 'Erst den Daumen untersetzen, dann nach und nach schwarze Tasten.',
      },
      'black-keys': {
        title: 'Schwarze Tasten',
        description: 'Vom Finden der schwarzen Tasten bis zu Tonleitern mit vielen Vorzeichen.',
      },
      independence: {
        title: 'Unabhängige Hände',
        description: 'Jede Hand macht etwas anderes, bis hin zu drei Noten gegen zwei.',
      },
      strength: {
        title: 'Starke Finger',
        description: 'Gleichmäßige, unabhängige Finger. Ein paar Minuten am Tag genügen.',
      },
    },
    pathsIntro: (runs, accuracy, days) =>
      `Eine Übung ist gemeistert, wenn du sie ${runs}-mal hintereinander in vollem Tempo spielst und mindestens ${percent(accuracy)} der Noten stimmen. Frische sie nach ${days} Tagen auf. Dein Fortschritt wird in diesem Browser gespeichert.`,
    mastered: (count, total) => `${count} von ${total}`,
    status: { practicing: 'In Arbeit', mastered: '✓ Gemeistert', review: '↻ Auffrischen' },
    video: (link) => <>Mit Ideen aus {link('diesem Video von Zach Evans')}</>,
    suggestion: { start: 'Beginne hier', continue: 'Übe weiter', next: 'Nächste Übung' },
    practice: 'Üben',
    allMastered: 'Du hast alle Übungen gemeistert. Zeit für ein neues Lied!',
    toRefresh: 'Zum Auffrischen:',
  },

  percent,
  history: {
    title: 'Übungsverlauf',
    link: 'Übungsverlauf ansehen',
    intro:
      'So hat sich dein Üben entwickelt. Auch Schleifen und einzelne Hände zählen mit, in den Kurven stehen aber nur vollständige Durchgänge.',
    empty:
      'Hier siehst du bald, wie lange du übst und wie du besser wirst. Spiele zuerst eine Übung oder ein Lied.',
    time: 'Übungszeit',
    thisWeek: 'Diese Woche',
    total: 'Insgesamt',
    streak: 'In Folge geübt',
    days: (days) => plural(days, 'Tag', 'Tage'),
    duration: (seconds) => {
      const minutes = Math.round(seconds / 60)
      return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
    },
    perWeek: 'Minuten je Woche',
    weekOf: (day) => `Woche ab ${day}`,
    practiceDays: (days) => plural(days, 'Übungstag', 'Übungstage'),
    items: 'Übungen und Lieder',
    itemsIntro:
      'Der beste vollständige Durchgang an jedem Tag, mit allen Noten. Genauigkeit zählt dabei mehr als Tempo.',
    noItems: 'Spiele eine Übung oder ein Lied vollständig durch, dann erscheint es hier.',
    choose: 'Übung oder Lied wählen',
    exercises: 'Übungen',
    songs: 'Lieder',
    accuracy: 'Genauigkeit',
    tempo: 'Tempo',
    noTempo: 'Hier hat die App immer auf dich gewartet, deshalb gibt es kein Tempo.',
    table: 'Als Tabelle',
    day: 'Tag',
    runs: 'Durchgänge',
    waited: 'gewartet',
    fingers: 'Fehler je Finger',
    fingersIntro: (weeks) =>
      `Wie viele der Töne in den letzten ${weeks} Wochen falsch waren, und in den ${weeks} Wochen davor.`,
    noFingers: 'Nach ein paar Durchgängen siehst du hier, welche Finger noch Übung brauchen.',
    before: (share) => `vorher ${percent(share)}`,
  },

  backup: {
    title: 'Daten sichern oder übertragen',
    intro:
      'Speichere deinen Fortschritt und die Einstellungen deiner Lieder samt korrigierter Fingersätze als Datei und lade sie auf einem anderen Gerät. Auch die schwierigen Takte und die Noten, die du lesen kannst, und dein Übungsverlauf sind dabei. Der neuere Stand gewinnt, korrigierte Finger bleiben von beiden Geräten erhalten. Lieder aus deinen eigenen Ordnern werden am Dateinamen erkannt, die Dateien selbst sind nicht enthalten.',
    save: 'Sicherung speichern',
    load: 'Sicherung laden',
    file: 'Sicherungsdatei',
    results: {
      restored: 'Die Datei wurde geladen und mit den Daten in diesem Browser zusammengeführt.',
      unchanged: 'Nichts Neues: Dieser Browser hat schon alles aus dieser Datei.',
      invalid:
        'Diese Datei ist beschädigt oder keine Sicherung dieser App. Es wurde nichts geändert.',
      'too-new':
        'Diese Datei stammt aus einer neueren Version der App. Lade die Seite neu und versuche es noch einmal. Es wurde nichts geändert.',
    },
  },

  session: {
    title: 'Tägliche Einheit',
    done: 'Für heute geschafft!',
    streak: (days) => (days === 1 ? '1 Übungstag' : `${days} Tage in Folge`),
    intro:
      'Frische Bekanntes auf, lerne etwas Neues, lies Noten, trainiere dein Gehör und schließe mit einem Lied ab. Wie viel Zeit hast du?',
    minutes: (minutes) => `${minutes} Minuten`,
    withReading: 'Mit Notenlesen',
    withEar: 'Mit Gehörbildung',
    song: 'Lied zum Schluss',
    anySong: 'Passend ausgewählt',
    today: (title) => `Heute: ${title}`,
    hardMeasures: (count) => `noch ${plural(count, 'schwieriger Takt', 'schwierige Takte')}`,
    kinds: {
      review: 'Auffrischen',
      current: 'Üben',
      new: 'Lernen',
      reading: 'Noten lesen',
      sight: 'Vom Blatt',
      ear: 'Gehör',
      song: 'Spielen',
    },
    runs: (done, runs) => `${done} von ${plural(runs, 'Durchgang', 'Durchgängen')}`,
    practiced: (minutes) => `${minutes} Min. geübt`,
    skipped: 'übersprungen',
    about: (minutes) => `etwa ${minutes} Min.`,
    start: 'Starten',
    continue: 'Weiter',
    nextPart: 'Nächster Teil',
    finish: 'Einheit beenden',
    cancel: 'Einheit abbrechen',
    played: (runs) =>
      runs === 0
        ? 'Du hast geübt:'
        : `Du hast ${plural(runs, 'Durchgang', 'Durchgänge')} gespielt:`,
    allSkipped: 'Diesmal hast du alles übersprungen.',
    new: 'Neue Einheit',
  },

  handsFree: {
    title: 'Freihandmodus',
    help: 'Nach dem ersten Klick folgt ein Durchgang von selbst auf den anderen. In den Pausen ersetzen die tiefste und die höchste Taste deines Klaviers die Maus.',
    needsKeyboard: 'Schließe ein MIDI-Keyboard mit mindestens 49 Tasten an, um ohne Maus zu üben.',
    start: 'Freihandmodus starten',
    next: 'Als Nächstes',
    stopped: 'Angehalten. Weiter geht es mit einer Taste.',
    nothingPlayed: 'Es wurde nichts gespielt, deshalb wartet die Einheit auf dich.',
    sightSteps: {
      repeat: 'Neue Melodie',
      faster: 'Neue Melodie, schneller',
      slower: 'Neue Melodie, langsamer',
    },
    steps: {
      repeat: 'Noch einmal',
      faster: 'Noch einmal, schneller',
      slower: 'Noch einmal, langsamer',
      'without-waiting': 'Noch einmal, ohne Warten',
      lesson: 'Weiter im Lied',
      'next-part': 'Nächster Teil',
      song: 'Weiter zum Lied',
      finish: 'Einheit beenden',
    },
    lowestKey: 'Tiefste Taste',
    highestKey: 'Höchste Taste',
    stop: 'Anhalten',
    goOn: 'Sofort weiter',
    timeLeft: (minutes) => `noch ${minutes} Min.`,
    timeUp: 'Die Zeit ist um',
  },

  notes: {
    title: 'Noten lesen',
    intro: (notes) =>
      `Eine Note erscheint, und du spielst ihre Taste auf deinem Keyboard oder auf dem Bildschirm. Noten, die dir schwerfallen, kommen öfter. Eine Runde hat ${notes} Noten.`,
    level: 'Stufe',
    levels: {
      treble: { title: 'Violinschlüssel', description: 'Meist für die rechte Hand' },
      bass: { title: 'Bassschlüssel', description: 'Meist für die linke Hand' },
      both: { title: 'Beide Schlüssel', description: 'Die zwei Notensysteme der Klaviermusik' },
      accidentals: {
        title: 'Vorzeichen',
        description: 'Beide Schlüssel mit den schwarzen Tasten',
      },
    },
    start: 'Starten',
    explanation:
      'Du kennst eine Note, wenn du sie mehrmals hintereinander ohne Fehler und in wenigen Sekunden findest. Dein Fortschritt wird in diesem Browser gespeichert und ist in der Sicherung auf der Übungsseite enthalten.',
    known: (known, total) => `${known} von ${total} bekannt`,
    progress: (level, note, total) => `${level}: Note ${note} von ${total}`,
    stop: 'Beenden',
    wrong: (played, right) =>
      `Du hast ${played} gespielt, aber das ist ${right}. Spiele es, um weiterzumachen.`,
    computerKeyboard:
      'Auf der Computertastatur spielst du mit den Buchstaben und wechselst die Oktave mit ↑ und ↓.',
    result: (right, total) => `${right} von ${total} richtig`,
    time: (seconds) => `${seconds.toFixed(1).replace('.', ',')} Sekunden pro Note`,
    toPractice: 'Zum Üben:',
    noteInClef: (note, clef) =>
      `${note} (${clef === 'treble' ? 'Violinschlüssel' : 'Bassschlüssel'})`,
    allKnown: 'Du kennst alle Noten dieser Stufe.',
    nextLevel: (title) => `Nächste Stufe: ${title}`,
    staff: 'Die Note, die du spielen sollst',
    piano: 'Klavier',
  },

  ear: {
    title: 'Gehörbildung',
    intro: (questions) =>
      `Die App spielt etwas vor, und du spielst es nach. Die erste Taste wird gezeigt, die anderen findest du nach Gehör. Eine Runde hat ${questions} Aufgaben.`,
    level: 'Stufe',
    levels: {
      tones: { title: 'Einzelne Töne', description: 'Das mittlere C, dann D, E, F oder G' },
      up: { title: 'Intervalle aufwärts', description: 'Zwei Töne, der zweite ist höher' },
      down: { title: 'Intervalle abwärts', description: 'Zwei Töne, der zweite ist tiefer' },
      chords: { title: 'Dur und Moll', description: 'Drei Töne gleichzeitig' },
      melodies: { title: 'Kurze Melodien', description: 'Vier Töne in einer Handlage' },
    },
    start: 'Starten',
    loading: 'Das Klavier wird geladen …',
    noSound:
      'Die Klänge des Klaviers konnten nicht geladen werden. Lade die Seite neu, um es noch einmal zu versuchen.',
    explanation:
      'Was dir schwerfällt, kommt öfter. Als erkannt gilt, was du mehrmals hintereinander auf Anhieb findest. Dein Fortschritt wird in diesem Browser gespeichert und ist in der Sicherung auf der Übungsseite enthalten.',
    known: (known, total) => `${known} von ${total} erkannt`,
    progress: (level, question, total) => `${level}: Aufgabe ${question} von ${total}`,
    stop: 'Beenden',
    listen: 'Hör zu …',
    playNotes: 'Spiele es nach. Beginne mit der grünen Taste.',
    playChord: 'Spiele den Akkord, auf einmal oder Ton für Ton.',
    wrong: 'Noch nicht ganz. Hör es dir noch einmal an oder versuche eine andere Taste.',
    again: 'Noch einmal anhören',
    help: 'Noch einmal anhören kannst du es dir auch mit der Leertaste oder der tiefsten Taste deines Klaviers (C2 oder tiefer).',
    result: (right, total) => `${right} von ${total} auf Anhieb richtig`,
    toPractice: 'Zum Üben:',
    allKnown: 'Du erkennst alles in dieser Stufe.',
    nextLevel: (title) => `Nächste Stufe: ${title}`,
    chords: { major: 'Dur-Akkord', minor: 'Moll-Akkord' },
    interval: (semitones) =>
      `${INTERVALS[Math.abs(semitones)]} ${semitones > 0 ? 'aufwärts' : 'abwärts'}`,
  },

  sight: {
    title: 'Vom Blatt spielen',
    intro: (melodies, accuracy) =>
      `Jedes Mal eine neue kurze Melodie, nur als Noten und ohne Ton, bis du sie spielst. Eine Stufe beherrschst du, wenn ${melodies} Melodien hintereinander gelingen: mindestens ${accuracy} % richtig, in vollem Tempo und ohne Wartemodus. Bei jeder Melodie zählt nur das erste Mal.`,
    level: 'Stufe',
    levels: {
      right: { title: 'Rechte Hand', description: 'Fünf Töne ab dem mittleren C' },
      left: { title: 'Linke Hand', description: 'Fünf Töne ab dem C darunter' },
      positions: {
        title: 'Neue Lagen',
        description:
          'Fünf Töne irgendwo im Notensystem, erst rechts, dann links, auch mit Achtelnoten',
      },
      range: {
        title: 'Eine ganze Oktave',
        description: 'Die Hand muss sich bewegen, und es gibt punktierte Noten',
      },
      together: {
        title: 'Beide Hände',
        description: 'Rechts eine Melodie, links lange Töne',
      },
      keys: {
        title: 'Andere Tonarten',
        description: 'Beide Hände, mit einem oder zwei Vorzeichen',
      },
    },
    play: 'Melodie spielen',
    newMelody: 'Neue Melodie',
    nextLevel: (title) => `Nächste Stufe: ${title}`,
    streak: (streak, total) => `${streak} von ${total} guten Melodien hintereinander`,
    mastered: 'Du beherrschst diese Stufe.',
    masteredMark: '✓ Beherrscht',
    unknownNotes: (count) =>
      `${count === 1 ? 'Eine Note' : `${count} Noten`} dieser Stufe kennst du noch nicht sicher. Leichter wird es, wenn du sie zuerst oben übst.`,
    incomplete: 'Dieser Durchgang zählt nicht, weil du nicht alle Noten gespielt hast.',
    noMistakes: 'Keine Fehler. Weiter mit einer neuen Melodie.',
  },

  fingers,
  fingerButton: ({ hand, finger }) => {
    const name = fingerOf({ hand, finger })
    return name[0].toUpperCase() + name.slice(1)
  },
  fingerRow: ({ hand, finger }) =>
    `${fingers[finger]}, ${hand === 'left' ? 'linke' : 'rechte'} Hand`,
  hands: { left: 'Links', right: 'Rechts' },

  play: {
    pageTitle: 'Spielen',
    permissionTitle: 'Erlaubnis nötig',
    permissionText:
      'Die App braucht deine Erlaubnis, um auf deine Musikdateien zuzugreifen. Erlaube den Zugriff, um dieses Lied zu spielen.',
    goBack: 'Zurück',
    grant: 'Zugriff erlauben',
    notFound: 'Lied nicht gefunden',
    couldNotLoad: (title) =>
      `„${title}“ konnte nicht geladen werden. Vielleicht wurde die Datei verschoben oder gelöscht.`,
    notFoundText:
      'Prüfe, ob es die Datei noch gibt, oder wähle ein anderes Lied. Vielleicht hat die App auch den Zugriff auf deine Dateien verloren. Lies dann die Ordner im Menü „Ordner“ neu ein.',
    backToSongs: 'Zurück zur Liederliste',
    loopStart: (measure) => `Schleife beginnt bei Takt ${measure}`,
    loopEnd: (measure) => `Schleife endet bei Takt ${measure}`,
    showStats: 'Statistik anzeigen',
    hideStats: 'Statistik ausblenden',
    chooseMidi: 'MIDI-Gerät auswählen',
    settings: 'Einstellungen',
    restart: 'Zurück zum Anfang',
    play: 'Abspielen',
    pause: 'Anhalten',
    measure: (measure) => `Takt ${measure}`,
    metronome: 'Metronom',
    on: 'AN',
    off: 'AUS',
    waitMode: 'Wartemodus',
    hands: { left: 'Links', both: 'Beide', right: 'Rechts' },
    wait: 'Warten',
    speed: 'Tempo',
    loop: 'Schleife',
    autoTempo: 'Auto-Tempo',
    autoTempoHelp:
      'Automatisches Tempo: schneller nach einem sauberen Durchgang, langsamer nach Fehlern',
  },

  stats: {
    title: 'Statistik',
    streak: 'Serie',
    perfect: 'Perfekt',
    good: 'Gut',
    missed: 'Verpasst',
    error: 'Falsch',
  },

  tempo: {
    faster: (from, to) => `Schneller: ${percent(from)} → ${percent(to)}`,
    slower: (from, to) => `Langsamer: ${percent(from)} → ${percent(to)}`,
    onceMore: (speed) => `Noch einmal mit ${percent(speed)}`,
    clean: (speed) => (speed === 100 ? 'Sauber in vollem Tempo!' : `Sauber mit ${percent(speed)}!`),
    accuracy: (accuracy) => `${percent(accuracy)} richtig`,
  },

  hint: {
    hard: notYet,
    done: (step) => `${measures(step)}${withHand(step)}: geschafft!`,
    practice: (step, previous) =>
      `${measures(step)}${
        step.hand === 'both' && previous && previous.hand !== 'both'
          ? ' mit beiden Händen'
          : withHand(step)
      } üben`,
    playSong: 'Das ganze Lied spielen',
  },

  lesson: {
    title: 'Dieses Lied Schritt für Schritt lernen',
    intro: 'Erst jede Hand einzeln, dann beide, immer nur wenige Takte.',
    progress: (number, total) => `Schritt ${number} von ${total}`,
    describe: (step) => {
      if (step.lesson.kind === 'song') return 'Das ganze Lied'
      const text = `${measures(step)}${withHand(step)}`
      return step.lesson.kind === 'join' ? `${text} im Zusammenhang` : text
    },
    done: (step) => `${measures(step)}${withHand(step)}: geschafft!`,
    start: 'Starten',
    next: 'Nächster Schritt',
    stepByStep: 'Schritt für Schritt',
    learned: 'Du hast dieses Lied gelernt!',
  },

  summary: {
    headline: (accuracy) => {
      if (accuracy === 100) return 'Perfekt!'
      if (accuracy >= 90) return 'Sehr gut!'
      if (accuracy >= 70) return 'Gut gemacht!'
      return 'Bleib dran!'
    },
    result: (correct, total, accuracy) =>
      `${correct} von ${total} Noten auf Anhieb richtig (${percent(accuracy)})`,
    missed: (count) => `${count} verpasst`,
    wrongKeys: (count) => plural(count, 'falsche Taste', 'falsche Tasten'),
    mostMistakes: 'Die meisten Fehler',
    notes: (count) => plural(count, 'Note', 'Noten'),
    rhythm: 'Rhythmus',
    touch: 'Anschlag',
    whatNext: 'Wie geht es weiter?',
    tip: 'Tipp',
    open: (title) => `„${title}“ öffnen`,
    openExercise: 'Diese Übung öffnen',
    againFaster: 'Noch einmal, schneller',
    againSlower: 'Noch einmal, langsamer',
    againWithoutWaiting: 'Noch einmal, ohne Warten',
    forMistakes: (exercise, skill) => (
      <>
        Für deine Fehler: {exercise} trainiert {skill}.
      </>
    ),
    practiceTip: (exercise, skill) => (
      <>
        Übe {exercise}. Das trainiert {skill}.
      </>
    ),
    repeatTip: (skill) => `Wiederhole diese Übung etwas langsamer. Sie trainiert ${skill}.`,
    noMistakes: 'Keine Fehler. Versuche es etwas schneller, oder nimm dir etwas Neues vor.',
    noMistakesInSession:
      'Keine Fehler. Spiele es noch einmal, oder mach mit deiner Einheit weiter.',
    incomplete:
      'Dieser Durchgang zählt nicht als Fortschritt, weil du nicht alle Noten der Übung gespielt hast.',
    hardMeasures: 'Schwierige Takte',
    hardMeasuresText: (step) =>
      `${notYet(step)}${
        step.hand === 'both' ? '' : ' Beginne mit einer Hand.'
      } Das Tempo steigt, sobald es klappt.`,
    session: (part, parts) => `Tägliche Einheit: Teil ${part} von ${parts}`,
    partDone: 'Dieser Teil ist geschafft.',
    run: (run, runs) => `Durchgang ${run} von ${runs}. Du kannst auch gleich weitermachen.`,
    loop: (from, to) => `${measures({ from, to })} wiederholen`,
  },

  advice: {
    mastered: 'Du hast diese Übung gemeistert.',
    moveOn: 'Du hast diese Übung gemeistert und kannst weitergehen.',
    allMastered: 'Du hast diese und alle anderen Übungen gemeistert. Zeit für ein neues Lied!',
    changeInSession: 'Das ist noch zu schwer. Mach weiter und komm später darauf zurück.',
    change: 'Das ist noch zu schwer. Übe erst etwas anderes und komm später darauf zurück.',
    hard: 'Das ist noch schwer. Spiele es viel langsamer oder mit einer Hand nach der anderen.',
    repeat: (accuracy) =>
      `Wiederhole diese Übung etwas langsamer, bis mindestens ${percent(accuracy)} der Noten stimmen.`,
    stopWaiting: 'Die Töne stimmen. Spiele jetzt im Takt, ohne dass die App auf dich wartet.',
    faster: 'Das war sauber. Steigere jetzt Schritt für Schritt bis zum vollen Tempo.',
    onceMore: 'Das war sauber. Spiele es noch einmal in vollem Tempo, dann geht es weiter.',
  },

  // In the accusative, after "trainiert".
  skill: ({ type, hand, fingers }) => {
    const numbers = fingers.map((finger) => `{${finger}}`)
    const place = `in ${handOf[hand]}`
    switch (type) {
      case 'finger':
        return `Finger ${numbers[0]} ${handOf[hand]}`
      case 'together':
        return `das gleichzeitige Anschlagen der Finger ${list(numbers)} ${place}`
      case 'thumb-under':
        return `das Untersetzen des Daumens unter Finger ${numbers[1]} ${place}`
      case 'crossing':
        return `das Übersetzen der Finger ${list(numbers)} ${place}`
      case 'stretch':
        return `das Spreizen zwischen den Fingern ${list(numbers)} ${place}`
      case 'same-finger':
        return `das Weiterrücken von Finger ${numbers[0]} zur nächsten Note ${place}`
      case 'change':
        return `den Wechsel zwischen den Fingern ${list(numbers)} ${place}`
    }
  },

  rhythm: (finding) => {
    switch (finding.type) {
      case 'uneven':
        return `Dein Timing ist ungleichmäßig: Die Noten kommen etwa ${finding.ms} ms zu früh oder zu spät. Spiele langsamer, oder schalte das Metronom ein.`
      case 'hands':
        return finding.first === 'left'
          ? `Deine linke Hand spielt etwa ${finding.ms} ms vor der rechten.`
          : `Deine rechte Hand spielt etwa ${finding.ms} ms vor der linken.`
      case 'finger':
        return `Dein ${fingerOf(finding)} kommt etwa ${finding.ms} ms ${finding.direction === 'early' ? 'früher' : 'später'} als die anderen Finger dieser Hand.`
      case 'shift':
        return finding.direction === 'early'
          ? `Du spielst durchgehend etwa ${finding.ms} ms zu früh.`
          : `Du spielst durchgehend etwa ${finding.ms} ms zu spät. Wenn das immer so ist, kann es an der Verzögerung deines Keyboards liegen.`
      case 'steady':
        return 'Dein Timing ist schön gleichmäßig.'
    }
  },
  touch: (finding) =>
    `Dein ${fingerOf(finding)} spielt etwa ${percent(finding.percent)} ${finding.direction === 'louder' ? 'lauter' : 'leiser'} als die anderen Finger dieser Hand.`,

  settings: {
    title: 'Einstellungen',
    playback: 'Wiedergabe',
    speed: 'Tempo',
    speedPreset: 'Tempo wählen',
    bpm: (bpm) => `${bpm} Schläge pro Minute`,
    loop: 'Schleife',
    loopHelp: 'Ausgewählte Takte wiederholen',
    autoTempo: 'Automatisches Tempo',
    autoTempoHelp: 'Schneller, wenn es sauber ist, langsamer nach Fehlern',
    wait: 'Wartemodus',
    waitHelp: 'Auf die richtige Taste warten',
    metronome: 'Metronom',
    metronomeHelp: 'Beim Spielen den Takt halten',
    volume: 'Lautstärke',
    volumes: { low: 'leise', med: 'mittel', high: 'laut' },
    metronomeSpeed: 'Tempo des Metronoms',
    emphasizeFirst: 'Ersten Schlag betonen',
    hands: 'Hände',
    handsHelp: 'Welche Hand du spielst',
    handOptions: { both: 'beide', left: 'links', right: 'rechts' },
    practiceFingers: 'Einzelne Finger üben',
    practiceFingersHelp: 'Wähle Finger und spiele nur ihre Noten',
    practiceFingersActive: 'Die App spielt alle anderen Noten',
    allFingers: 'Alle',
    fingersOf: { left: 'linke Hand', right: 'rechte Hand' },
    countdown: 'Vorzählen',
    countdownHelp: 'Vor dem Start einzählen',
    transpose: 'Transponieren',
    transposeHelp: 'Um Halbtöne verschieben',
    display: 'Anzeige',
    visualizer: 'Ansicht',
    visualizations: {
      'falling-notes': 'Fallende Noten',
      sheet: 'Laufende Noten (Beta)',
      score: 'Notenblatt',
    },
    coloredNotes: 'Farbige Noten',
    coloredNotesHelp: 'Noten leichter erkennen',
    keySignature: 'Tonart',
    keySignatureHelp: 'Bestimmt die Vorzeichen',
    unknown: 'Unbekannt',
    fingering: 'Fingersatz',
    fingeringHelp: 'Welcher Finger eine Note spielt',
    fingerings: {
      colors: (range) => `Farben + ${range}`,
      numbers: (range) => `Zahlen ${range}`,
      off: 'Aus',
    },
    countFromZero: 'Finger ab 0 zählen',
    countFromZeroHelp: 'Überall 0 = Daumen … 4 = kleiner Finger',
    staff: 'Notenzeile',
    staffHelp: 'Die nächsten Noten in einem kleinen Notensystem',
    handShifts: 'Lagenwechsel',
    handShiftsHelp: 'Pfeile, wo eine Hand weiterrückt, in weißen Tasten',
    corrections: 'Deine Korrekturen',
    correctionCount: (count) => plural(count, 'geänderte Note', 'geänderte Noten'),
    resetCorrections: 'Zurücksetzen',
    noteLabels: 'Notennamen',
    noteLabelOptions: { none: 'Keine', alphabetical: 'Buchstaben', 'fixed-do': 'Do, Re, Mi' },
    midi: 'MIDI-Keyboard',
    tracks: 'Spuren',
    track: (number) => `Spur ${number}`,
    notes: (count, formatted) => `${formatted} ${count === 1 ? 'Note' : 'Noten'}`,
    sample: 'Anhören',
    toggleSound: 'Ton an oder aus',
    toggleTrackSound: (number) => `Ton von Spur ${number} an oder aus`,
    leftHand: 'LH',
    rightHand: 'RH',
    reset: 'Auf Standard zurücksetzen',
    instrument: 'Instrument auswählen',
  },

  score: {
    auto: 'Auto',
    playFromHere: 'Ab hier spielen',
    error: 'Für dieses Lied konnten keine Noten gesetzt werden.',
    loading: 'Noten werden gesetzt …',
    empty: 'Dieses Lied hat keine Noten.',
  },

  midi: {
    title: 'MIDI-Einstellungen',
    refresh: 'Geräte neu suchen',
    inputs: 'Eingänge',
    noInputs: 'Kein MIDI-Eingabegerät gefunden',
    noInputsHelp: 'Prüfe, ob das Gerät angeschlossen und eingeschaltet ist, und suche dann neu.',
    usb: 'USB-Verbindung',
    keyTest: 'Tastentest',
    outputs: 'Ausgänge',
    noOutputs: 'Kein MIDI-Ausgabegerät gefunden',
    noOutputsHelp: 'Prüfe die Verbindung oder die Gerätetreiber.',
    thisDevice: 'Dieses Gerät',
    synth: 'Eingebauter Klang',
    port: 'Hardware-Anschluss',
    unknownDevice: 'Unbekanntes Gerät',
    toggle: (device) => `${device} ein- oder ausschalten`,
  },

  keyTest: {
    noDevice: 'Kein Gerät',
    searchAgain: 'Neu suchen',
    unsupported: 'Dieser Browser kann hier keine MIDI-Keyboards benutzen',
    unsupportedHelp: 'Öffne die App in Chrome oder Edge, über https oder localhost.',
    blocked: 'Der Browser hat den MIDI-Zugriff nicht erlaubt',
    blockedHelp:
      'Erlaube MIDI für diese Seite in den Website-Einstellungen des Browsers und suche dann neu. Hilft das nicht, versuche es mit Chrome oder Edge.',
    connecting: 'Warten auf den MIDI-Zugriff',
    connectingHelp: 'Wenn der Browser um Erlaubnis fragt, stimme zu.',
    works: (note, strength) => `Es funktioniert: ${note}, Stärke ${strength} von 127`,
    received: (count) => `${plural(count, 'Tastendruck', 'Tastendrücke')} empfangen`,
    notFound: 'Kein MIDI-Keyboard gefunden',
    notFoundHelp: 'Prüfe das Kabel und ob das Keyboard eingeschaltet ist.',
    failed: 'Das Keyboard konnte nicht geöffnet werden',
    failedHelp:
      'Vielleicht benutzt es gerade ein anderes Programm oder ein anderer Browser. Schließe das und suche dann neu.',
    off: 'Das Keyboard ist in der App ausgeschaltet',
    offHelp: 'Schalte es in den MIDI-Einstellungen (obere Leiste) unter „Eingänge“ ein.',
    noKeyYet: 'Verbunden, aber noch keine Klaviertaste',
    noKeyYetHelp: 'Ein Knopf, Regler oder Pedal wurde empfangen. Drücke jetzt eine Klaviertaste.',
    pedal: 'Haltepedal',
    press: 'Drücke eine Taste auf deinem Keyboard',
    pressHelp:
      'Wenn hier nichts passiert, benutzt vielleicht ein anderes Programm oder ein anderer Browser das Keyboard.',
  },

  freeplay: {
    title: 'Freies Spiel',
    record: 'Aufnehmen',
    startRecording: 'Aufnahme starten',
    stopRecording: 'Aufnahme beenden',
    instrumentError: 'Instrumente konnten nicht geladen werden',
    previewTitle: 'Deine Aufnahme',
    notes: 'Noten',
    instrument: 'Instrument',
    copyUrl: 'Link kopieren',
    downloadMidi: 'MIDI speichern',
    downloadMp3: 'MP3 speichern',
    loadingSounds: 'Klänge werden geladen',
    rendering: 'MP3 wird erstellt',
  },
}
