import type { DifficultyLevel } from '@/features/difficulty'
import type { ExerciseGroup, ExerciseLevel } from '@/features/exercises/exercises'
import type { Finger } from '@/features/fingering/types'
import type { PathId } from '@/features/progress/paths'
import type { ReadingLevelId } from '@/features/reading/reading'
import type { LessonStep } from '@/features/song-progress/lesson'
import type { PracticeStep, SongStatus } from '@/features/song-progress/song-progress'
import type { RhythmFinding, TouchFinding } from '@/features/summary/playing'
import type { Skill } from '@/features/summary/skill'
import type { Clef } from '@/types'
import type { ReactNode } from 'react'

type HandName = 'left' | 'right'
type FingerOfHand = { hand: HandName; finger: Finger }
type Step = Pick<PracticeStep, 'from' | 'to' | 'hand'>

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
const list = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items.join()

const percent = (value: number) => `${value}%`

const fingers: Record<Finger, string> = {
  1: 'Thumb',
  2: 'Index',
  3: 'Middle',
  4: 'Ring',
  5: 'Little',
}
/** E.g. 'left ring finger' */
const fingerOf = ({ hand, finger }: FingerOfHand) =>
  `${hand} ${fingers[finger].toLowerCase()}${finger === 1 ? '' : ' finger'}`

const measures = (from: number, to: number) =>
  from === to ? `Measure ${from}` : `Measures ${from}–${to}`
/** Both hands go without saying, and some songs only have one. */
const withHand = ({ hand }: Step) => (hand === 'both' ? '' : ` with the ${hand} hand`)

const exerciseGroups: Record<ExerciseGroup, string> = {
  'First steps': 'First steps',
  'Two hands together': 'Two hands together',
  'Finger strength': 'Finger strength',
  Scales: 'Scales',
  'Black keys': 'Black keys',
  'Chords and arpeggios': 'Chords and arpeggios',
  'Hand independence': 'Hand independence',
  'Rhythms for two hands': 'Rhythms for two hands',
  'Left-hand patterns': 'Left-hand patterns',
}
const levels: Record<ExerciseLevel | 'All', string> = {
  All: 'All',
  Easy: 'Easy',
  Medium: 'Medium',
  Hard: 'Hard',
}
const paths: Record<PathId, { title: string; description: string }> = {
  basics: {
    title: 'First steps',
    description: 'Start here: find the keys, read note values and use both hands.',
  },
  rhythm: {
    title: 'Steady rhythm',
    description: 'Keep the beat in one hand while the other plays its own rhythm.',
  },
  chords: {
    title: 'Chords and accompaniment',
    description: 'From two keys at once to the left-hand patterns of many songs.',
  },
  scales: {
    title: 'Scales',
    description: 'Pass the thumb under, then add black keys one by one.',
  },
  'black-keys': {
    title: 'Black keys',
    description: 'From finding the black keys to scales with many sharps and flats.',
  },
  independence: {
    title: 'Independent hands',
    description: 'Each hand does something different, up to three notes against two.',
  },
  strength: {
    title: 'Strong fingers',
    description: 'Even and independent fingers. A few minutes a day are enough.',
  },
}
const readingLevels: Record<ReadingLevelId, { title: string; description: string }> = {
  treble: { title: 'Treble clef', description: 'Mostly for the right hand' },
  bass: { title: 'Bass clef', description: 'Mostly for the left hand' },
  both: { title: 'Both clefs', description: 'The two staves of piano music' },
  accidentals: { title: 'Sharps and flats', description: 'Both clefs with the black keys' },
}
const clefs: Record<Clef, string> = { treble: 'treble', bass: 'bass' }

/** By the number of semitones */
const INTERVALS = [
  'unison',
  'minor second',
  'major second',
  'minor third',
  'major third',
  'fourth',
  'tritone',
  'fifth',
  'minor sixth',
  'major sixth',
  'minor seventh',
  'major seventh',
  'octave',
]

export const en = {
  common: {
    close: 'Close',
    back: 'Back',
    playAgain: 'Play again',
    dialog: 'Dialog',
    /** The radix library puts in the key. */
    notifications: 'Notifications ({hotkey})',
    percent: (value: number) => `${value}%`,
  },
  update: {
    available: 'A new version is ready.',
    start: 'Update now',
  },

  nav: {
    songs: 'Learn a song',
    exercises: 'Finger exercises',
    notes: 'Read notes',
    freeplay: 'Free play',
    about: 'About',
    openMenu: 'Open menu',
  },
  footer: 'Footer',
  rights: 'All rights reserved.',

  home: {
    title: 'Your Piano Journey Begins Here',
    subtitle: 'Plug in your keyboard and learn, right in your browser',
    why: 'Why Sightread',
    reasons: 'A few reasons to give it a try.',
    ownMusic: 'Your Own Music',
    ownMusicText:
      "Works with any MIDI file. We'll automatically detect which track is for which hand.",
    ownPace: 'Learn at Your Own Pace',
    ownPaceText: 'Tempo controls and Wait Mode let you slow down and focus on accuracy.',
    modes: 'Multiple Modes',
    modesText: 'Falling Notes or Sheet Hero. Switch views to match how you learn.',
    preview: 'Preview',
    play: 'Play preview',
    pause: 'Pause preview',
    song: 'Song',
  },

  songs: {
    pageTitle: 'Select a song',
    title: 'Learn a song',
    intro: 'Select a song, choose your settings, and begin learning',
    search: 'Search Titles',
    folders: 'Folders',
    table: 'Songs',
    columnTitle: 'Title',
    columnLevel: 'Level',
    columnLength: 'Length',
    levels: {
      'very-easy': 'Very easy',
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
      'very-hard': 'Very hard',
    } satisfies Record<DifficultyLevel, string>,
    unknownLevel: 'Unknown',
    noResults: 'No results',
    count: (count: number) => `Showing ${plural(count, 'song', 'songs')}`,
    status: (status: SongStatus): string => {
      switch (status.type) {
        case 'hard':
          return plural(status.measures, 'hard measure', 'hard measures')
        case 'hands-alone':
          return 'Hands alone work'
        case 'good':
          if (status.speed === 0) return 'Notes work, not yet in time'
          return status.speed < 1
            ? `Going well at ${Math.round(status.speed * 100)}% tempo`
            : 'Going well'
      }
    },
  },

  folders: {
    addTitle: 'Add Music Folder',
    unsupported: 'Browser Not Supported',
    unsupportedText:
      'Syncing folders is only supported in Chromium-based browsers like Chrome and Edge due to lack of support for the File System Access API. Please switch to a supported browser.',
    title: 'Folder Management',
    subtitle: 'Organize your music collection',
    heading: (count: number) => `Folders (${count})`,
    scan: 'Scan Folders',
    add: 'Add Folder',
    needsPermission: 'Please rescan folders to grant access to your music files.',
    empty: 'No folders added yet',
    emptyText: 'Add a folder to get started',
    songs: (count: number) => plural(count, 'song', 'songs'),
    remove: 'Remove folder',
    total: (songs: number, folders: number) =>
      `Total: ${plural(songs, 'song', 'songs')} across ${plural(folders, 'folder', 'folders')}`,
  },

  preview: {
    subtitle: 'MIDI Preview',
    play: 'Play preview',
    pause: 'Pause preview',
    tracks: 'Tracks',
    notes: 'Total Notes',
    playNow: 'Play Now',
    pressEnter: (key: ReactNode): ReactNode => <>Press {key} to start</>,
  },

  exercises: {
    title: 'Finger exercises',
    intro:
      'Every exercise comes with its proper fingering. Start slowly, change the speed in the settings, and take a break if your hand gets tired.',
    randomPart: 'Add a random part with the same fingers at the end',
    countFromZero: 'Count the fingers from 0 (thumb) to 4 (little finger)',
    view: 'View',
    views: { paths: 'Practice paths', all: 'All exercises' },
    level: 'Level',
    groups: exerciseGroups,
    levels,
    paths,
    pathsIntro: (runs: number, accuracy: number, days: number) =>
      `An exercise is mastered after ${runs} runs in a row at full speed with at least ${accuracy}% of the notes right. Refresh it after ${days} days. Your progress is saved in this browser.`,
    mastered: (count: number, total: number) => `${count} of ${total}`,
    status: { practicing: 'Practicing', mastered: '✓ Mastered', review: '↻ Refresh' },
    video: (link: (text: string) => ReactNode): ReactNode => (
      <>Includes ideas from {link('this video by Zach Evans')}</>
    ),
    suggestion: { start: 'Start here', continue: 'Keep practicing', next: 'Next exercise' },
    practice: 'Practice',
    allMastered: 'You have mastered every exercise. Time for a new song!',
    toRefresh: 'To refresh:',
  },

  percent,
  history: {
    title: 'Practice history',
    link: 'See your practice history',
    intro:
      'How your practice has developed. Loops and single hands count, too, but only complete runs appear in the charts below.',
    empty:
      'Here you will soon see how long you practice and how you improve. Play an exercise or a song first.',
    time: 'Practice time',
    thisWeek: 'This week',
    total: 'In total',
    streak: 'Practiced in a row',
    days: (days: number) => plural(days, 'day', 'days'),
    duration: (seconds: number) => {
      const minutes = Math.round(seconds / 60)
      return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
    },
    perWeek: 'Minutes per week',
    weekOf: (day: string) => `Week of ${day}`,
    practiceDays: (days: number) => plural(days, 'day of practice', 'days of practice'),
    items: 'Exercises and songs',
    itemsIntro:
      'The best complete run on each day, with all notes. Accuracy counts more than tempo.',
    noItems: 'Play an exercise or a song from start to end, then it appears here.',
    choose: 'Choose an exercise or a song',
    exercises: 'Exercises',
    songs: 'Songs',
    accuracy: 'Accuracy',
    tempo: 'Tempo',
    noTempo: 'The app always waited for you here, so there is no tempo.',
    table: 'As a table',
    day: 'Day',
    runs: 'Runs',
    waited: 'waited',
    fingers: 'Mistakes per finger',
    fingersIntro: (weeks: number) =>
      `How many of the notes were wrong in the last ${weeks} weeks, and in the ${weeks} weeks before.`,
    noFingers: 'After a few runs you see here which fingers need more practice.',
    before: (share: number) => `before ${percent(share)}`,
  },

  backup: {
    title: 'Back up or move your data',
    intro:
      "Save your progress and the settings of your songs, including corrected fingers, as a file and load it on another device. This includes the hard measures of songs, the notes you can read and your practice history. What is newer wins, and corrected fingers of both are kept. Songs from your own folders are recognized by their file name, but the files themselves aren't included.",
    save: 'Save backup',
    load: 'Load backup',
    file: 'Backup file',
    results: {
      restored: 'The file was loaded and merged with what was saved in this browser.',
      unchanged: 'Nothing to add: this browser already has everything from this file.',
      invalid: 'This file is damaged or not a backup of this app. Nothing was changed.',
      'too-new':
        'This file comes from a newer version of the app. Reload this page and try again. Nothing was changed.',
    },
  },

  session: {
    title: 'Daily session',
    done: 'Done for today!',
    streak: (days: number) => (days === 1 ? '1 day of practice' : `${days} days in a row`),
    intro:
      'Refresh what you know, learn something new, read notes, train your ear and finish with a song. How much time do you have?',
    minutes: (minutes: number) => `${minutes} minutes`,
    withReading: 'With reading notes',
    withEar: 'With ear training',
    song: 'Song at the end',
    anySong: 'Picked for you',
    today: (title: string) => `Today: ${title}`,
    hardMeasures: (count: number) => `${plural(count, 'hard measure', 'hard measures')} left`,
    kinds: {
      review: 'Refresh',
      current: 'Practice',
      new: 'Learn',
      reading: 'Read notes',
      sight: 'At sight',
      ear: 'By ear',
      song: 'Play',
    },
    runs: (done: number, runs: number) => `${done} of ${plural(runs, 'run', 'runs')}`,
    practiced: (minutes: number) => `practiced for ${minutes} min`,
    skipped: 'skipped',
    about: (minutes: number) => `about ${minutes} min`,
    start: 'Start',
    continue: 'Continue',
    nextPart: 'Next part',
    finish: 'Finish session',
    cancel: 'Cancel session',
    played: (runs: number) =>
      runs === 0 ? 'You practiced:' : `You played ${plural(runs, 'run', 'runs')}:`,
    allSkipped: 'You skipped everything this time.',
    new: 'New session',
  },

  handsFree: {
    title: 'Hands-free',
    help: 'After the first click, one run follows the other by itself. In the breaks, the lowest and the highest key of your piano take the place of the mouse.',
    needsKeyboard: 'Connect a MIDI keyboard with at least 49 keys to practice without the mouse.',
    start: 'Start hands-free',
    next: 'Coming up',
    stopped: 'Stopped. Press a key to go on.',
    nothingPlayed: 'Nothing was played, so the session is waiting for you.',
    sightSteps: {
      repeat: 'A new melody',
      faster: 'A new melody, faster',
      slower: 'A new melody, slower',
    },
    steps: {
      repeat: 'Once more',
      faster: 'Once more, faster',
      slower: 'Once more, slower',
      'without-waiting': 'Once more, without waiting',
      lesson: 'On with the song',
      'next-part': 'Next part',
      song: 'On to the song',
      finish: 'Finish session',
    },
    lowestKey: 'Lowest key',
    highestKey: 'Highest key',
    stop: 'Stop',
    goOn: 'Go on now',
    timeLeft: (minutes: number) => `${minutes} min left`,
    timeUp: 'Time is up',
  },

  notes: {
    title: 'Read notes',
    intro: (notes: number) =>
      `A note appears, and you play its key on your keyboard or on the screen. Notes that are hard for you come up more often. A round has ${notes} notes.`,
    level: 'Level',
    levels: readingLevels,
    start: 'Start',
    explanation:
      'You know a note once you find it several times in a row without a mistake and within a few seconds. Your progress is saved in this browser. The backup on the exercises page includes it.',
    known: (known: number, total: number) => `${known} of ${total} known`,
    progress: (level: string, note: number, total: number) => `${level}: note ${note} of ${total}`,
    stop: 'Stop',
    wrong: (played: string, right: string) =>
      `You played ${played}, but this is ${right}. Play it to go on.`,
    computerKeyboard:
      'On a computer keyboard, play with the letters, and change the octaves with ↑ and ↓.',
    result: (right: number, total: number) => `${right} of ${total} right`,
    time: (seconds: number) => `${seconds.toFixed(1)} seconds per note`,
    toPractice: 'To practice:',
    noteInClef: (note: string, clef: Clef) => `${note} (${clefs[clef]})`,
    allKnown: 'You know all notes of this level.',
    nextLevel: (title: string) => `Next level: ${title}`,
    staff: 'The note to play',
    piano: 'Piano',
  },

  ear: {
    title: 'Ear training',
    intro: (questions: number) =>
      `The app plays something, and you play it back. The first key is shown, the others you find by ear. A round has ${questions} questions.`,
    level: 'Level',
    levels: {
      tones: { title: 'Single notes', description: 'Middle C, then D, E, F or G' },
      up: { title: 'Intervals up', description: 'Two notes, the second one is higher' },
      down: { title: 'Intervals down', description: 'Two notes, the second one is lower' },
      chords: { title: 'Major and minor', description: 'Three notes at the same time' },
      melodies: { title: 'Short melodies', description: 'Four notes in one hand position' },
    },
    start: 'Start',
    loading: 'Loading the piano…',
    noSound: 'The sounds of the piano could not be loaded. Reload the page to try again.',
    explanation:
      'What goes wrong comes up more often. Something counts as recognized once you find it several times in a row right away. Your progress is saved in this browser and is part of the backup on the exercises page.',
    known: (known: number, total: number) => `${known} of ${total} recognized`,
    progress: (level: string, question: number, total: number) =>
      `${level}: question ${question} of ${total}`,
    stop: 'Stop',
    listen: 'Listen…',
    playNotes: 'Play it back, beginning with the green key.',
    playChord: 'Play the chord, all at once or one note after the other.',
    wrong: 'Not quite. Listen again or try another key.',
    again: 'Listen again',
    help: 'To listen again, you can also press the space bar or the lowest key of your piano (C2 or below).',
    result: (right: number, total: number) => `${right} of ${total} right the first time`,
    toPractice: 'To practice:',
    allKnown: 'You recognize everything in this level.',
    nextLevel: (title: string) => `Next level: ${title}`,
    chords: { major: 'major chord', minor: 'minor chord' },
    interval: (semitones: number): string =>
      `${INTERVALS[Math.abs(semitones)]} ${semitones > 0 ? 'up' : 'down'}`,
  },

  sight: {
    title: 'Play at sight',
    intro: (melodies: number, accuracy: number) =>
      `A new short melody every time, only with notes and without sound until you play it. You have mastered a level once ${melodies} melodies in a row go well: at least ${accuracy}% right, at full tempo, without wait mode. Only the first time through a melody counts.`,
    level: 'Level',
    levels: {
      right: { title: 'Right hand', description: 'Five notes from middle C' },
      left: { title: 'Left hand', description: 'Five notes from the C below' },
      positions: {
        title: 'New positions',
        description: 'Five notes anywhere on the staff, first right, then left, with eighth notes',
      },
      range: {
        title: 'A whole octave',
        description: 'Your hand has to move, and there are dotted notes',
      },
      together: {
        title: 'Hands together',
        description: 'A melody on the right, long notes on the left',
      },
      keys: {
        title: 'Other keys',
        description: 'Both hands with one or two sharps or flats',
      },
    },
    play: 'Play a melody',
    newMelody: 'New melody',
    nextLevel: (title: string) => `Next level: ${title}`,
    streak: (streak: number, total: number) => `${streak} of ${total} good melodies in a row`,
    mastered: 'You have mastered this level.',
    masteredMark: '✓ Mastered',
    unknownNotes: (count: number) =>
      `${plural(count, 'note', 'notes')} of this level you don't know well yet. Practicing them above first makes it easier.`,
    incomplete: "This run doesn't count, because you didn't play all notes.",
    noMistakes: 'No mistakes. Go on with a new melody.',
  },

  fingers,
  /** E.g. 'Left ring' */
  fingerButton: ({ hand, finger }: FingerOfHand) =>
    `${hand === 'left' ? 'Left' : 'Right'} ${fingers[finger].toLowerCase()}`,
  /** E.g. 'Ring, left hand' */
  fingerRow: ({ hand, finger }: FingerOfHand) => `${fingers[finger]}, ${hand} hand`,
  hands: { left: 'Left', right: 'Right' },

  play: {
    pageTitle: 'Playing',
    permissionTitle: 'Permission Required',
    permissionText:
      'We need permission to access your music files. Please grant access to continue playing this song.',
    goBack: 'Go Back',
    grant: 'Grant Permission',
    notFound: 'Song Not Found',
    couldNotLoad: (title: string) =>
      `Could not load "${title}". The file may have been moved or deleted.`,
    notFoundText:
      'Please check that the file still exists or try selecting a different song. It may also be that Sightread lost access to your local files. If that\'s the case, please re-scan directories in the "Folders" menu.',
    backToSongs: 'Go Back to Song List',
    loopStart: (measure: number) => `Loop start from measure: ${measure}`,
    loopEnd: (measure: number) => `Loop end at measure: ${measure}`,
    showStats: 'Show Stats',
    hideStats: 'Hide Stats',
    chooseMidi: 'Choose a MIDI device',
    settings: 'Settings',
    restart: 'Back to the start',
    play: 'Play',
    pause: 'Pause',
    measure: (measure: number) => `Measure ${measure}`,
    metronome: 'Metronome',
    on: 'ON',
    off: 'OFF',
    waitMode: 'Wait mode',
    hands: { left: 'Left', both: 'Both', right: 'Right' },
    wait: 'Wait',
    speed: 'Playback speed',
    loop: 'Loop',
    autoTempo: 'Auto tempo',
    autoTempoHelp: 'Automatic tempo: faster after a clean pass, slower after mistakes',
  },

  stats: {
    title: 'Session Stats',
    streak: 'Streak',
    perfect: 'Perfect',
    good: 'Good',
    missed: 'Missed',
    error: 'Error',
  },

  tempo: {
    faster: (from: number, to: number) => `Faster: ${from}% → ${to}%`,
    slower: (from: number, to: number) => `Slower: ${from}% → ${to}%`,
    onceMore: (speed: number) => `Once more at ${speed}%`,
    clean: (speed: number) => (speed === 100 ? 'Clean at full tempo!' : `Clean at ${speed}%!`),
    accuracy: (accuracy: number) => `${accuracy}% right`,
  },

  hint: {
    hard: ({ from, to }: Step) => `${measures(from, to)} didn't go well yet.`,
    done: (step: Step) => `${measures(step.from, step.to)}${withHand(step)}: done!`,
    /** After practicing one hand, it's worth saying that the next step is for both. */
    practice: (step: Step, previous?: Step) =>
      `Practice ${measures(step.from, step.to).toLowerCase()}${
        step.hand === 'both' && previous && previous.hand !== 'both'
          ? ' with both hands'
          : withHand(step)
      }`,
    playSong: 'Play the whole song',
  },

  lesson: {
    title: 'Learn this song step by step',
    intro: 'First each hand alone, then both, a few measures at a time.',
    progress: (number: number, total: number) => `Step ${number} of ${total}`,
    describe: (step: LessonStep) => {
      if (step.lesson.kind === 'song') return 'The whole song'
      const text = `${measures(step.from, step.to)}${withHand(step)}`
      return step.lesson.kind === 'join' ? `${text}, joined together` : text
    },
    done: (step: LessonStep) => `${measures(step.from, step.to)}${withHand(step)}: done!`,
    start: 'Start',
    next: 'Next step',
    stepByStep: 'Step by step',
    learned: 'You have learned this song!',
  },

  summary: {
    headline: (accuracy: number): string => {
      if (accuracy === 100) return 'Perfect!'
      if (accuracy >= 90) return 'Very good!'
      if (accuracy >= 70) return 'Well done!'
      return 'Keep going!'
    },
    result: (correct: number, total: number, accuracy: number) =>
      `${correct} of ${total} notes right the first time (${accuracy}%)`,
    missed: (count: number) => `${count} missed`,
    wrongKeys: (count: number) => plural(count, 'wrong key', 'wrong keys'),
    mostMistakes: 'Most mistakes',
    notes: (count: number) => plural(count, 'note', 'notes'),
    rhythm: 'Rhythm',
    touch: 'Touch',
    whatNext: 'What next?',
    tip: 'Tip',
    open: (title: string) => `Open ${title}`,
    openExercise: 'Open this exercise',
    againFaster: 'Again, faster',
    againSlower: 'Again, slower',
    againWithoutWaiting: 'Again, without waiting',
    forMistakes: (exercise: ReactNode, skill: string): ReactNode => (
      <>
        For your mistakes: {exercise} trains {skill}.
      </>
    ),
    practiceTip: (exercise: ReactNode, skill: string): ReactNode => (
      <>
        Practice {exercise}. It trains {skill}.
      </>
    ),
    repeatTip: (skill: string) => `Repeat this exercise, a bit slower. It trains ${skill}.`,
    noMistakes: 'No mistakes. Try it a bit faster, or move on to something new.',
    noMistakesInSession: 'No mistakes. Once more, or go on with your session.',
    incomplete:
      "This run doesn't count as progress, because you didn't play all notes of the exercise.",
    hardMeasures: 'Hard measures',
    hardMeasuresText: (step: Step) =>
      `${measures(step.from, step.to)} didn't go well yet.${
        step.hand === 'both' ? '' : ' Start with one hand.'
      } The tempo rises when it works.`,
    session: (part: number, parts: number) => `Daily session: part ${part} of ${parts}`,
    partDone: 'This part is done.',
    run: (run: number, runs: number) => `Run ${run} of ${runs}. You can also go on right away.`,
    loop: (from: number, to: number) => `Loop ${measures(from, to).toLowerCase()}`,
  },

  advice: {
    mastered: 'You have mastered this exercise.',
    moveOn: 'You have mastered this exercise and can move on.',
    allMastered: 'You have mastered this exercise and all others. Time for a new song!',
    changeInSession: 'This one is still too hard. Go on and come back to it later.',
    change: 'This one is still too hard. Practice something else first and come back later.',
    hard: 'This one is still hard. Play it much slower, or one hand at a time.',
    repeat: (accuracy: number) =>
      `Repeat this exercise, a bit slower, until at least ${accuracy}% of the notes are right.`,
    stopWaiting: 'The notes are right. Now play in time, without the app waiting for you.',
    faster: 'That was clean. Now go up to the full speed step by step.',
    onceMore: 'That was clean. Do it once more at full speed, then move on.',
  },

  /** What an exercise trains, as the object of a sentence. Fingers are written as {1} to {5}. */
  skill: ({ type, hand, fingers }: Skill): string => {
    const numbers = fingers.map((finger) => `{${finger}}`)
    const place = `in your ${hand} hand`
    switch (type) {
      case 'finger':
        return `finger ${numbers[0]} ${place}`
      case 'together':
        return `pressing fingers ${list(numbers)} together ${place}`
      case 'thumb-under':
        return `passing the thumb under finger ${numbers[1]} ${place}`
      case 'crossing':
        return `crossing fingers ${list(numbers)} ${place}`
      case 'stretch':
        return `stretching between fingers ${list(numbers)} ${place}`
      case 'same-finger':
        return `moving finger ${numbers[0]} to the next note ${place}`
      case 'change':
        return `changing between fingers ${list(numbers)} ${place}`
    }
  },

  rhythm: (finding: RhythmFinding): string => {
    switch (finding.type) {
      case 'uneven':
        return `Your timing is uneven: the notes are about ${finding.ms} ms too early or too late. Play slower, or turn on the metronome.`
      case 'hands': {
        const second = finding.first === 'left' ? 'right' : 'left'
        return `Your ${finding.first} hand plays about ${finding.ms} ms before your ${second} hand.`
      }
      case 'finger':
        return `Your ${fingerOf(finding)} is about ${finding.ms} ms ${finding.direction}, compared with the other fingers of this hand.`
      case 'shift':
        return `You play about ${finding.ms} ms too ${finding.direction} throughout.${
          finding.direction === 'late'
            ? ' If that happens every time, it may be the delay of your keyboard.'
            : ''
        }`
      case 'steady':
        return 'Your timing is nice and even.'
    }
  },
  touch: (finding: TouchFinding) =>
    `Your ${fingerOf(finding)} plays about ${finding.percent}% ${finding.direction} than the other fingers of this hand.`,

  settings: {
    title: 'Settings',
    playback: 'Playback',
    speed: 'Speed',
    speedPreset: 'Speed preset',
    bpm: (bpm: number) => `BPM ${bpm}`,
    loop: 'Loop Section',
    loopHelp: 'Repeat selected bars',
    autoTempo: 'Automatic tempo',
    autoTempoHelp: 'Faster when clean, slower after mistakes',
    wait: 'Wait Mode',
    waitHelp: 'Pause until correct note',
    metronome: 'Metronome',
    metronomeHelp: 'Keep time while playing',
    volume: 'Volume',
    volumes: { low: 'low', med: 'med', high: 'high' },
    metronomeSpeed: 'Metronome speed',
    emphasizeFirst: 'Emphasize first beat',
    hands: 'Hands',
    handsHelp: 'Select active hands',
    handOptions: { both: 'both', left: 'left', right: 'right' },
    practiceFingers: 'Practice fingers',
    practiceFingersHelp: 'Pick fingers to play only their notes',
    practiceFingersActive: 'The app plays all other notes',
    allFingers: 'All',
    fingersOf: { left: 'left hand', right: 'right hand' },
    countdown: 'Countdown',
    countdownHelp: 'Begin with a countdown',
    transpose: 'Transpose',
    transposeHelp: 'Shift semitones',
    display: 'Display',
    visualizer: 'Visualizer',
    visualizations: {
      'falling-notes': 'Falling notes',
      sheet: 'Sheet hero (beta)',
      score: 'Score',
    },
    coloredNotes: 'Colored notes',
    coloredNotesHelp: 'Identify notes easier',
    keySignature: 'Key signature',
    keySignatureHelp: 'Affects sharps/flats display',
    unknown: 'Unknown',
    fingering: 'Fingering',
    fingeringHelp: 'Which finger plays a note',
    fingerings: {
      colors: (range: string) => `Colors + ${range}`,
      numbers: (range: string) => `Numbers ${range}`,
      off: 'Off',
    },
    countFromZero: 'Count fingers from 0',
    countFromZeroHelp: '0 = thumb … 4 = little finger, everywhere',
    staff: 'Staff',
    staffHelp: 'The next notes on a small staff',
    handShifts: 'Position shifts',
    handShiftsHelp: 'Arrows where a hand moves, in white keys',
    corrections: 'Your corrections',
    correctionCount: (count: number) => plural(count, 'changed note', 'changed notes'),
    resetCorrections: 'Reset',
    noteLabels: 'Note labels',
    noteLabelOptions: { none: 'None', alphabetical: 'Alphabetical', 'fixed-do': 'Fixed Do' },
    midi: 'MIDI keyboard',
    tracks: 'Tracks',
    track: (number: number) => `Track ${number}`,
    notes: (count: number, formatted: string) => `${formatted} ${count === 1 ? 'note' : 'notes'}`,
    sample: 'Sample Sound',
    toggleSound: 'Toggle Sound',
    toggleTrackSound: (number: number) => `Toggle sound for track ${number}`,
    leftHand: 'LH',
    rightHand: 'RH',
    reset: 'Reset to Defaults',
    instrument: 'Select instrument',
  },

  score: {
    auto: 'Auto',
    playFromHere: 'Play from here',
    error: 'This song could not be engraved.',
    loading: 'Engraving score…',
    empty: 'This song has no notes to engrave.',
  },

  midi: {
    title: 'MIDI Settings',
    refresh: 'Refresh Devices',
    inputs: 'Inputs',
    noInputs: 'No MIDI Input Devices Found',
    noInputsHelp: 'Ensure devices are connected and powered on, then refresh.',
    usb: 'USB Connection',
    keyTest: 'Key test',
    outputs: 'Outputs',
    noOutputs: 'No MIDI Output Devices Detected',
    noOutputsHelp: 'Verify connections or check device drivers.',
    thisDevice: 'This Device',
    synth: 'Internal Synth',
    port: 'Hardware Port',
    unknownDevice: 'Unknown device',
    toggle: (device: string) => `Toggle ${device}`,
  },

  keyTest: {
    noDevice: 'No device',
    searchAgain: 'Search again',
    unsupported: 'This browser cannot use MIDI keyboards here',
    unsupportedHelp: 'Open the app in Chrome or Edge, via https or localhost.',
    blocked: 'The browser did not allow MIDI access',
    blockedHelp:
      'Allow MIDI for this page in the browser’s site settings, then search again. If that does not help, try Chrome or Edge.',
    connecting: 'Waiting for MIDI access',
    connectingHelp: 'If the browser asks for permission, allow it.',
    works: (note: string, strength: number) => `It works: ${note}, strength ${strength} of 127`,
    received: (count: number) => `${plural(count, 'key press', 'key presses')} received`,
    notFound: 'No MIDI keyboard found',
    notFoundHelp: 'Check the cable and that the keyboard is switched on.',
    failed: 'The keyboard could not be opened',
    failedHelp: 'Another program or browser may be using it. Close that, then search again.',
    off: 'The keyboard is switched off in the app',
    offHelp: 'Switch it on under “Inputs” in the MIDI settings (top bar).',
    noKeyYet: 'Connected, but no piano key yet',
    noKeyYetHelp: 'A button, slider or pedal was received. Now press a piano key.',
    pedal: 'Sustain pedal',
    press: 'Press a key on your keyboard',
    pressHelp: 'If nothing happens here, another program or browser may be using the keyboard.',
  },

  freeplay: {
    title: 'Free Play',
    record: 'Record',
    startRecording: 'Start recording audio',
    stopRecording: 'Stop recording',
    instrumentError: 'Error loading instruments',
    previewTitle: 'Preview your recording',
    notes: 'Total Notes',
    instrument: 'Instrument',
    copyUrl: 'Copy Share URL',
    downloadMidi: 'Download MIDI',
    downloadMp3: 'Download MP3',
    loadingSounds: 'Loading Soundfont',
    rendering: 'Rendering MP3',
  },
}

export type Texts = typeof en
