import { EAR_LEVELS } from '@/features/ear'
import { getExercise } from '@/features/exercises'
import { PRACTICE_PATHS, type ExerciseProgress, type Progress } from '@/features/progress'
import { READING_LEVELS, type ReadingProgress } from '@/features/reading'
import { SIGHT_LEVELS } from '@/features/sight'
import type { SongProgress } from '@/features/song-progress'
import manifest from '@/manifest.json'
import { getDay, getStreak, parseDays } from './days'
import {
  countHardMeasures,
  countLoop,
  countRun,
  createSession,
  getCurrentPart,
  getPartPath,
  goToNextPart,
  isPartDone,
  isPartStarted,
  isSessionCurrent,
  pickSong,
  SESSION_MINUTES,
  type SessionSong,
} from './session'

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date(2027, 0, 20, 18).getTime()
const songs = manifest as unknown as SessionSong[]
const song = songs.find(({ id }) => id === 'ode-to-joy.mid')!
const all = PRACTICE_PATHS.flatMap((path) => path.exercises.map(({ id }) => id))
const played = (daysAgo: number, mastered: boolean): ExerciseProgress => ({
  runs: 2,
  lastPlayed: NOW - daysAgo * DAY,
  lastAccuracy: 95,
  cleanRuns: mastered ? 2 : 0,
  failedRuns: 0,
  mastered,
})
const options = { now: NOW, minutes: 15 as const, song, hasRandomPart: false }
const create = (progress: Progress, more = {}) => createSession({ ...options, progress, ...more })
const kinds = (progress: Progress, more = {}) =>
  create(progress, more).parts.map(({ kind }) => kind)
const allMastered = (daysAgo: number) =>
  Object.fromEntries(all.map((id, i) => [id, played(daysAgo + i / 1000, true)]))

describe('session', () => {
  it('starts with the first exercises without any progress', () => {
    const { parts } = create({})
    expect(parts.map(({ kind }) => kind)).toEqual(['new', 'new', 'song'])
    expect(parts.map(({ id }) => id)).toEqual([all[0], all[1], song.id])
  })

  it('refreshes, continues, learns something new and ends with a song', () => {
    const progress = {
      [all[0]]: played(20, true),
      [all[1]]: played(30, true),
      [all[2]]: played(1, false),
    }
    const { parts } = create(progress)
    expect(parts.map(({ kind }) => kind)).toEqual(['review', 'review', 'current', 'new', 'song'])
    expect(parts.map(({ id }) => id)).toEqual([all[1], all[0], all[2], all[3], song.id])
    expect(kinds(progress, { minutes: 10 })).toEqual(['review', 'current', 'new', 'song'])
  })

  it('refreshes what was not played for the longest time if everything is mastered', () => {
    for (const daysAgo of [1, 20]) {
      const { parts } = create(allMastered(daysAgo))
      expect(parts.map(({ kind }) => kind)).toEqual([...Array(4).fill('review'), 'song'])
      expect(parts[0].id).toBe(all[all.length - 1])
      expect(new Set(parts.map(({ id }) => id)).size).toBe(parts.length)
    }
  })

  it('takes about as long as chosen', () => {
    const halfway = Object.fromEntries(all.slice(0, 30).map((id) => [id, played(9, true)]))
    for (const progress of [{}, halfway, allMastered(1)]) {
      for (const minutes of SESSION_MINUTES) {
        for (const hasRandomPart of [false, true]) {
          const { parts } = create(progress, { minutes, hasRandomPart })
          const total = parts.reduce((sum, part) => sum + part.minutes, 0)
          expect(parts.every(({ runs }) => runs >= 1)).toBe(true)
          expect(total).toBeGreaterThanOrEqual(0.6 * minutes)
          expect(total).toBeLessThanOrEqual(1.3 * minutes)
        }
      }
    }
  })

  it('includes reading notes before the song if wanted', () => {
    for (const minutes of SESSION_MINUTES) {
      const { parts } = create({}, { minutes, reading: {} })
      expect(parts.map(({ kind }) => kind)).toEqual(['new', 'new', 'reading', 'song'])
      expect(parts[2].id).toBe('treble')
      expect(parts[2].runs).toBe(minutes === 10 ? 1 : 2)
      expect(getPartPath(parts[2], 5)).toBe('/notes?level=treble')
      const total = parts.reduce((sum, part) => sum + part.minutes, 0)
      expect(total).toBeGreaterThanOrEqual(0.6 * minutes)
      expect(total).toBeLessThanOrEqual(1.3 * minutes)
    }
    expect(kinds(allMastered(1), { reading: {} }).slice(-2)).toEqual(['reading', 'song'])
  })

  it('adds melodies to play at sight once their notes are known', () => {
    const know = (level: number): ReadingProgress =>
      Object.fromEntries(
        READING_LEVELS[level].notes.map(({ id }) => [
          id,
          { answers: 3, lastPlayed: NOW, mistakes: 0, time: 1000 },
        ]),
      )
    for (const minutes of [15, 20] as const) {
      const { parts } = create({}, { minutes, reading: know(0) })
      expect(parts.map(({ kind }) => kind)).toEqual(['new', 'new', 'reading', 'sight', 'song'])
      expect(parts[2].runs).toBe(1)
      expect(parts[3]).toMatchObject({ id: 'sight/right', source: 'generated' })
      expect(parts[3].runs).toBe(minutes === 15 ? 2 : 3)
      expect(getPartPath(parts[3])).toMatch(/^\/play\?source=generated&id=sight\/right&random=\d+$/)
      const total = parts.reduce((sum, part) => sum + part.minutes, 0)
      expect(total).toBeGreaterThanOrEqual(0.6 * minutes)
      expect(total).toBeLessThanOrEqual(1.3 * minutes)
    }
    // Only time for one of them, so they take turns.
    const short = [0, 1].map((days) =>
      kinds({}, { minutes: 10, now: NOW + days * DAY, reading: know(0) }).at(-2),
    )
    expect(short.sort()).toEqual(['reading', 'sight'])

    const mastered = (ids: string[]) =>
      Object.fromEntries(
        ids.map((id) => [id, { melodies: 3, lastPlayed: NOW, seed: 1, streak: 3, mastered: true }]),
      )
    // The left hand has to wait until the bass clef is known.
    expect(kinds({}, { reading: know(0), sight: mastered(['right']) })).not.toContain('sight')
    const all = create({}, { reading: know(3), sight: mastered(SIGHT_LEVELS.map((l) => l.id)) })
    expect(all.parts.map(({ kind }) => kind)).toEqual(['new', 'new', 'sight', 'song'])
    expect(all.parts[2].id).toBe('sight/keys')
    expect(kinds({}, { sight: {} })).not.toContain('sight')
  })

  it('includes ear training before the song, in a short session instead of reading', () => {
    for (const minutes of [15, 20] as const) {
      const { parts } = create({}, { minutes, reading: {}, ear: {} })
      expect(parts.map(({ kind }) => kind)).toEqual(['new', 'new', 'reading', 'ear', 'song'])
      expect(parts[3]).toMatchObject({ id: 'tones', runs: 1 })
      expect(getPartPath(parts[3], 5)).toBe('/ear?level=tones')
      const total = parts.reduce((sum, part) => sum + part.minutes, 0)
      expect(total).toBeGreaterThanOrEqual(0.6 * minutes)
      expect(total).toBeLessThanOrEqual(1.3 * minutes)
    }
    const short = [0, 1, 2].map((days) =>
      kinds({}, { minutes: 10, now: NOW + days * DAY, reading: {}, ear: {} }),
    )
    expect(short.every((kinds) => kinds.length === 4)).toBe(true)
    expect(short.map((kinds) => kinds[2]).sort()).toEqual(['ear', 'reading', 'reading'])
    expect(kinds({}, { reading: {} })).not.toContain('ear')
  })

  it('goes on with the first level of ear training that is not complete', () => {
    const heard = (count: number) =>
      Object.fromEntries(
        EAR_LEVELS.slice(0, count)
          .flatMap(({ items }) => items)
          .map(({ id }) => [id, { answers: 3, lastPlayed: NOW, mistakes: 0 }]),
      )
    const getLevel = (count: number) =>
      create({}, { ear: heard(count) }).parts.find(({ kind }) => kind === 'ear')?.id
    expect([0, 1, 4, 5].map(getLevel)).toEqual(['tones', 'up', 'melodies', 'melodies'])
  })

  it('leads from part to part until the end', () => {
    let session = create({})
    const count = session.parts.length
    for (let i = 0; i < count; i++) {
      expect(getCurrentPart(session)).toBe(session.parts[i])
      session = goToNextPart(countRun(session), NOW + i)
    }
    expect(getCurrentPart(session)).toBeUndefined()
    expect(session.parts.every(({ runsDone }) => runsDone === 1)).toBe(true)
    expect(session.finishedAt).toBe(NOW + count - 1)
  })

  it('counts loops by their time', () => {
    let session = { ...create({}), index: 2 }
    const getPart = () => getCurrentPart(session)!
    const { minutes, runs } = getPart()
    expect(isPartStarted(getPart())).toBe(false)
    session = countLoop(session, minutes * 30)
    expect(isPartStarted(getPart())).toBe(true)
    expect(isPartDone(getPart(), {})).toBe(false)
    expect(isPartDone({ ...getPart(), runsDone: Math.ceil(runs / 2) }, {})).toBe(true)
    session = countLoop(session, minutes * 30)
    expect(isPartDone(getPart(), {})).toBe(true)
  })

  it('is forgotten after a while', () => {
    const session = create({})
    expect(isSessionCurrent(session, NOW + DAY / 3)).toBe(true)
    expect(isSessionCurrent(session, NOW + DAY)).toBe(false)
    const finished = { ...session, finishedAt: NOW }
    expect(isSessionCurrent(finished, NOW + DAY / 8)).toBe(true)
    expect(isSessionCurrent(finished, NOW + DAY / 3)).toBe(false)
  })

  it('opens exercises and songs', () => {
    const [exercise, , last] = create({}).parts
    expect(getPartPath(exercise, 5)).toBe(`/play?source=builtin&id=${all[0]}&random=5`)
    expect(getPartPath(last, 5)).toBe('/play?source=builtin&id=ode-to-joy.mid')
    const local = { ...last, source: 'local' as const, id: 'folder/a & b.mid' }
    expect(new URL(getPartPath(local), 'http://x').searchParams.get('id')).toBe(local.id)
  })

  it('picks an easy song first, another one every day, and more with progress', () => {
    const pick = (progress: Progress) =>
      new Set(
        Array.from({ length: 60 }, (_, i) => pickSong(songs, progress, {}, NOW + i * DAY)?.id),
      )
    expect(pick({}).size).toBe(4)
    expect(pick(allMastered(1)).size).toBeGreaterThan(8)
    expect([...pick(allMastered(1))].some((id) => !id || getExercise(id))).toBe(false)
    expect(pickSong([], {}, {}, NOW)).toBeUndefined()
  })

  it('makes every song of the list available in the end', () => {
    const ids = Array.from(
      { length: 100 },
      (_, i) => pickSong(songs, allMastered(1), {}, NOW + i * DAY)?.id,
    )
    expect(ids).toContain('the-entertainer.mid')
    expect(ids).not.toContain('jingle-bells.mid')
  })

  describe('with songs that were played', () => {
    const withMistakes = (...mistakes: number[]): SongProgress => ({
      lastPlayed: NOW,
      measures: Object.fromEntries(
        mistakes.map((mistakes, i) => [i + 1, { together: { right: { mistakes, speed: 1 } } }]),
      ),
    })
    const local: SessionSong = { id: 'folder/my song.mid', source: 'local', duration: 60 }
    const pickDays = (
      songsProgress: Record<string, SongProgress>,
      from = [...songs, local],
      progress: Progress = {},
    ) =>
      Array.from(
        { length: 60 },
        (_, i) => pickSong(from, progress, songsProgress, NOW + i * DAY)!.id,
      )
    const count = (ids: string[], id: string) => ids.filter((own) => own === id).length

    it('takes turns with the songs that have hard measures', () => {
      const ids = pickDays({
        'greensleeves.mid': withMistakes(0.5, 0),
        'local/my song.mid': withMistakes(1, 1),
        'ode-to-joy.mid': withMistakes(0, 0.1),
      })
      expect(count(ids, 'greensleeves.mid')).toBe(30)
      expect(count(ids, local.id)).toBe(30)
    })

    it('picks a single hard song on most days, but not every day', () => {
      for (const id of ['greensleeves.mid', 'ode-to-joy.mid']) {
        const ids = pickDays({ [id]: withMistakes(0.5) })
        expect(count(ids, id)).toBe(40)
        expect(new Set(ids).size).toBe(id === 'ode-to-joy.mid' ? 4 : 5)
      }
      expect(new Set(pickDays({ 'local/my song.mid': withMistakes(1) }, [local])).size).toBe(1)
    })

    it('picks as usual if everything works or the song is gone', () => {
      const usual = pickDays({})
      expect(pickDays({ 'fur-elise.mid': withMistakes(0, 0.1) })).toEqual(usual)
      expect(pickDays({ 'local/other.mid': withMistakes(1) })).toEqual(usual)
    })

    it('leaves out a song that is much too hard until there is more progress', () => {
      const tried = { 'rondo-alla-turca.mid': withMistakes(1), 'fur-elise.mid': withMistakes(1) }
      expect(pickDays(tried)).toEqual(pickDays({}))
      const later = pickDays(tried, undefined, allMastered(1))
      expect(count(later, 'fur-elise.mid')).toBeGreaterThan(30)
      // Another hard song that works shows that this one is possible.
      const learned = { ...tried, 'clair-de-lune.mid': withMistakes(0) }
      expect(count(pickDays(learned), 'fur-elise.mid')).toBe(40)
      expect(count(pickDays(learned), 'rondo-alla-turca.mid')).toBe(0)
    })

    it('treats local songs in the same way', () => {
      const tried = { 'local/my song.mid': withMistakes(1) }
      const pick = (difficulty: number) => pickDays(tried, [...songs, { ...local, difficulty }])
      expect(count(pick(9), local.id)).toBe(0)
      expect(count(pick(2), local.id)).toBe(40)
    })

    it('goes on with the two songs that were started last', () => {
      const started = (daysAgo: number): SongProgress => ({
        lastPlayed: NOW - daysAgo * DAY,
        measures: { 1: { alone: { right: { mistakes: 0, speed: 0.8 } } } },
      })
      const ids = pickDays({
        'la-cucaracha.mid': started(3),
        'swan-lake.mid': started(1),
        'ode-to-joy.mid': started(2),
      })
      expect(count(ids, 'swan-lake.mid')).toBe(30)
      expect(count(ids, 'ode-to-joy.mid')).toBe(30)
    })

    it('counts the hard measures', () => {
      const progress = { 'local/my song.mid': withMistakes(1, 0, 0.3) }
      expect(countHardMeasures(progress, local)).toBe(2)
      expect(countHardMeasures(progress, song)).toBe(0)
    })
  })
})

describe('practice days', () => {
  const daysAgo = (...days: number[]) => days.map((n) => getDay(NOW - n * DAY)).sort()

  it('counts the days in a row', () => {
    expect(getStreak([], NOW)).toBe(0)
    expect(getStreak(daysAgo(0), NOW)).toBe(1)
    expect(getStreak(daysAgo(0, 1, 2, 4), NOW)).toBe(3)
    expect(getStreak(daysAgo(1, 2), NOW)).toBe(2)
    expect(getStreak(daysAgo(2, 3), NOW)).toBe(0)
  })

  it('checks days from a file', () => {
    expect(parseDays(['2027-01-02', '2027-01-01', '2027-01-02'])).toEqual([
      '2027-01-01',
      '2027-01-02',
    ])
    expect(parseDays(['yesterday'])).toBeUndefined()
    expect(parseDays({})).toBeUndefined()
  })
})
