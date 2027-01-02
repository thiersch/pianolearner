import { readFileSync } from 'node:fs'
import type { SongNote } from '@/types'
import { Midi } from '@tonejs/midi'
import { createStore } from 'jotai'
import { getFingerMap, getPracticeNotes } from '../fingering'
import { parseMidi } from '../parsers'
import { getDefaultSongSettings, getHandSettings } from '../SongVisualization/utils'
import { getNextSpeed } from './auto-tempo'
import { Player } from './player'

/** Für Elise, practicing both index fingers. */
async function setup({ waiting }: { waiting: boolean }) {
  const song = parseMidi(readFileSync('public/music/songs/fur-elise.mid'))
  const config = { ...getDefaultSongSettings(song), waiting, countdownEnabled: false }
  const fingers = getFingerMap(song, getHandSettings(config))
  const practiceNotes = getPracticeNotes(fingers, ['left-2', 'right-2'])!
  const player = new Player(createStore())
  await player.setSong(song, config)
  player.setPracticeNotes(practiceNotes)

  const played: SongNote[] = []
  player.playNote = (note) => played.push(note)
  player.isPlaying = () => true
  const advance = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.01) {
      player.lastIntervalFiredTime = performance.now() - 10
      player.playLoop_()
    }
  }
  const first = song.notes.find((note) => practiceNotes.has(note))!
  return { song, player, practiceNotes, fingers, played, advance, first }
}

const press = (player: Player, note: number, velocity = 80) =>
  player.processMidiEvent({ type: 'down', note, time: 0, velocity })

describe('practicing certain fingers', () => {
  it('selects the notes of these fingers in both hands', async () => {
    const { song, practiceNotes, fingers } = await setup({ waiting: false })
    expect(practiceNotes.size).toBeGreaterThan(20)
    expect(practiceNotes.size).toBeLessThan(song.notes.length / 2)
    const hands = new Set([...practiceNotes].map((note) => fingers.get(note)!.hand))
    expect([...hands].sort()).toEqual(['left', 'right'])
  })

  it('plays exactly the notes of the other fingers', async () => {
    const { song, practiceNotes, played, advance } = await setup({ waiting: false })
    advance(20)
    expect(played.length).toBeGreaterThan(20)
    expect(played.some((note) => practiceNotes.has(note))).toBe(false)
    const lastTime = played[played.length - 1].time
    const others = song.notes.filter((n) => !practiceNotes.has(n) && n.time < lastTime)
    expect(played).toEqual(expect.arrayContaining(others))
  })

  it('waits only for the notes of these fingers', async () => {
    const { song, player, played, advance, first } = await setup({ waiting: true })
    advance(20)
    expect(player.currentSongTime).toBe(first.time)
    expect(played).toEqual(song.notes.slice(0, song.notes.indexOf(first)))
    press(player, first.midiNote)
    advance(1)
    expect(player.currentSongTime).toBeGreaterThan(first.time)
  })

  it('accepts a note which is pressed early, while other fingers are still to come', async () => {
    const { song, player, first } = await setup({ waiting: true })
    player.seek(first.time - 0.2)
    expect(song.notes[player.currentIndex]).not.toBe(first)
    press(player, first.midiNote)
    expect(player.hitNotes.has(first)).toBe(true)
  })

  it('lets the user play everything if no finger is chosen', async () => {
    const { fingers } = await setup({ waiting: false })
    expect(getPracticeNotes(fingers, [])).toBeNull()
  })
})

describe('the attempt', () => {
  /** Plays to the end. The user presses the right key for some notes, and a wrong one for others. */
  async function playThrough(getKey: (note: SongNote, index: number) => number | undefined) {
    const song = parseMidi(readFileSync('public/music/exercises/five-fingers-right.mid'))
    const config = { ...getDefaultSongSettings(song), waiting: false, countdownEnabled: false }
    const player = new Player(createStore())
    await player.setSong(song, config)
    player.playNote = () => {}
    player.isPlaying = () => true
    const open = [...song.notes]
    while (player.currentSongTime < song.duration) {
      player.lastIntervalFiredTime = performance.now() - 10
      player.playLoop_()
      if (open.length > 0 && player.currentSongTime > open[0].time + 0.05) {
        const note = open.shift()!
        const key = getKey(note, song.notes.indexOf(note))
        if (key) press(player, key)
      }
    }
    return { song, attempt: player.store.get(player.finishedAttempt) }
  }

  it('knows which notes were missed and where wrong keys were pressed', async () => {
    const { song, attempt } = await playThrough((note, i) =>
      i === 3 ? undefined : i === 6 ? note.midiNote + 1 : note.midiNote,
    )
    expect(attempt!.played.size).toBe(song.notes.length)
    expect([...attempt!.missed]).toEqual([song.notes[3], song.notes[6]])
    expect([...attempt!.wrong]).toEqual([[song.notes[6], 1]])
    expect(attempt!.wrongKeys).toBe(1)
  })

  it('has no result if the user only listens', async () => {
    const { attempt } = await playThrough(() => undefined)
    expect(attempt).toBeNull()
  })
})

describe('how the notes were hit', () => {
  /** Presses the first key `offset` seconds after its note. */
  async function hitFirst(offset: number, { speed = 1, waiting = false } = {}) {
    const { player, first } = await setup({ waiting })
    player.setBpmModifier(speed)
    player.seek(first.time - 0.35)
    const tick = () => {
      player.lastIntervalFiredTime = performance.now() - 10
      player.playLoop_()
    }
    for (let i = 0; i < 1000 && player.currentSongTime < first.time + offset; i++) tick()
    press(player, first.midiNote, 50)
    const hit = player.attempt.hits.get(first)
    return { player, first, hit, tick }
  }

  it('knows how early or late a note was, in real time', async () => {
    const early = (await hitFirst(-0.1)).hit!
    expect(Math.abs(early.offset! + 100)).toBeLessThan(25)
    expect(early.velocity).toBe(50)
    const late = (await hitFirst(0.1)).hit!
    expect(Math.abs(late.offset! - 100)).toBeLessThan(25)
    const slow = (await hitFirst(0.1, { speed: 0.5 })).hit!
    expect(Math.abs(slow.offset! - 200)).toBeLessThan(25)
  })

  it('has no timing while the app waits', async () => {
    const { hit } = await hitFirst(-0.1, { waiting: true })
    expect(hit).toEqual({ offset: undefined, velocity: 50 })
  })

  it('forgets the hit if the note is missed the next time', async () => {
    const { player, first, tick } = await hitFirst(0.1)
    player.seek(first.time - 0.05)
    for (let i = 0; i < 20; i++) tick()
    expect(player.attempt.missed.has(first)).toBe(true)
    expect(player.attempt.hits.has(first)).toBe(false)
  })
})

describe('the automatic tempo', () => {
  it('stays within its limits, unless the user chose another tempo', () => {
    expect(getNextSpeed(0.6, 90)).toBe(0.65)
    expect(getNextSpeed(0.6, 89)).toBe(0.6)
    expect(getNextSpeed(0.6, 70)).toBe(0.6)
    expect(getNextSpeed(0.6, 69)).toBe(0.5)
    expect(getNextSpeed(0.98, 100)).toBe(1)
    expect(getNextSpeed(1, 100)).toBe(1)
    expect(getNextSpeed(0.45, 0)).toBe(0.4)
    expect(getNextSpeed(0.25, 0)).toBe(0.25)
    expect(getNextSpeed(1.25, 100)).toBe(1.25)
    expect(getNextSpeed(1.25, 0)).toBe(1.15)
  })

  /** Loops over the first two measures. Each call of `pass` plays them once. */
  async function setupLoop({ autoTempo = true, waiting = false, speed = 0.6 } = {}) {
    const song = parseMidi(readFileSync('public/music/exercises/five-fingers-right.mid'))
    const config = { ...getDefaultSongSettings(song), waiting, countdownEnabled: false }
    const player = new Player(createStore())
    await player.setSong(song, config)
    player.playNote = () => {}
    player.setBpmModifier(speed)
    player.setAutoTempo(autoTempo)
    const end = song.measures[2].time
    player.setRange({ start: 0, end })
    player.play()
    clearInterval(player.playInterval)
    const notes = song.notes.filter((note) => note.time < end)
    const tick = () => {
      const before = player.currentSongTime
      player.lastIntervalFiredTime = performance.now() - 10
      player.playLoop_()
      return player.currentSongTime < before
    }
    /** Presses the keys `offset` seconds after their notes. */
    const pass = (getKey: (note: SongNote, index: number) => number | undefined, offset = 0.05) => {
      const open = notes.map((note, i) => ({ time: note.time + offset, key: getKey(note, i) }))
      for (let i = 0; i < 100_000; i++) {
        if (tick()) return
        while (open.length > 0 && player.currentSongTime > open[0].time) {
          const { key } = open.shift()!
          if (key) press(player, key)
        }
      }
      throw new Error('The loop did not go back')
    }
    const getSpeed = () => player.getBpmModifierValue()
    const getChange = () => player.store.get(player.tempoChange)
    return { player, song, notes, end, tick, pass, getSpeed, getChange }
  }
  const right = (note: SongNote) => note.midiNote
  const nothing = () => undefined

  it('gets faster after clean passes and slower after mistakes', async () => {
    const { pass, getSpeed, getChange } = await setupLoop()
    pass(right)
    expect(getChange()).toEqual({ accuracy: 100, from: 0.6, to: 0.65 })
    pass(right)
    expect(getSpeed()).toBe(0.7)
    // The notes of the previous pass must not count as hit.
    pass((note, i) => (i === 0 ? note.midiNote : undefined))
    expect(getSpeed()).toBe(0.6)
    pass((note) => note.midiNote + 1)
    expect(getSpeed()).toBe(0.5)
  })

  it('tells which notes of the pass went wrong', async () => {
    const { player, notes, pass } = await setupLoop()
    pass((note, i) => (i === 2 ? undefined : note.midiNote))
    const first = player.store.get(player.finishedPass)!
    expect(first.speed).toBe(0.6)
    expect(first.played).toEqual(notes)
    expect([...first.missed]).toEqual([notes[2]])
    pass(right)
    // The previous result must not change.
    expect(first.missed.size).toBe(1)
    expect(player.store.get(player.finishedPass)!.missed.size).toBe(0)
  })

  it('reports a clean pass at full tempo', async () => {
    const { pass, getChange } = await setupLoop({ speed: 1 })
    pass(right)
    expect(getChange()).toEqual({ accuracy: 100, from: 1, to: 1 })
  })

  it('changes nothing if the user only listens', async () => {
    const { pass, getSpeed, getChange } = await setupLoop()
    pass(nothing)
    expect(getSpeed()).toBe(0.6)
    expect(getChange()).toBeNull()
  })

  it('changes nothing if it is off or while waiting for the right keys', async () => {
    for (const options of [{ autoTempo: false }, { waiting: true }]) {
      const { pass, getSpeed } = await setupLoop(options)
      pass(right, options.waiting ? -0.05 : 0.05)
      expect(getSpeed()).toBe(0.6)
    }
  })

  it('ignores a pass with a jump or a new tempo in the middle', async () => {
    const { player, pass, end, getSpeed } = await setupLoop()
    player.seek(end / 2)
    pass(right)
    expect(getSpeed()).toBe(0.6)
    player.setBpmModifier(0.8)
    pass(right)
    expect(getSpeed()).toBe(0.8)
    pass(right)
    expect(getSpeed()).toBe(0.85)
  })

  it('accepts the first key shortly before the loop goes back', async () => {
    const { player, notes, end, tick, pass } = await setupLoop()
    pass(right)
    player.seek(end - 0.05)
    press(player, notes[0].midiNote)
    expect(player.store.get(player.score.error)).toBe(0)
    while (!tick()) {}
    expect(player.hitNotes.has(notes[0])).toBe(true)
  })

  it('repeats the whole song without a countdown', async () => {
    const { player, song, tick } = await setupLoop()
    player.setRange({ start: 0, end: song.duration })
    player.seek(song.duration - 0.05)
    while (!tick()) {}
    expect(player.currentSongTime).toBe(0)
    expect(player.isPlaying()).toBe(true)
  })
})

describe('the pedal in a MIDI file', () => {
  /** C with the pedal until 2 s, again at 1.5 s, and E without the pedal. */
  async function setupPedal() {
    const midi = new Midi()
    const track = midi.addTrack()
    track.addNote({ midi: 60, time: 0, duration: 0.5 })
    track.addNote({ midi: 60, time: 1.5, duration: 0.25 })
    track.addNote({ midi: 64, time: 3, duration: 0.5 })
    track.addCC({ number: 64, value: 1, time: 0.1 })
    track.addCC({ number: 64, value: 0, time: 2 })
    const song = parseMidi(midi.toArray())
    const player = new Player(createStore())
    await player.setSong(song, { ...getDefaultSongSettings(song), countdownEnabled: false })
    const log: string[] = []
    player.synths = [
      {
        playNote: (note: number) => log.push(`+${note}`),
        stopNote: (note: number) => log.push(`-${note}`),
      } as any,
    ]
    const state = { isPlaying: true }
    player.isPlaying = () => state.isPlaying
    const advanceTo = (time: number) => {
      while (player.currentSongTime < time) {
        player.lastIntervalFiredTime = performance.now() - 10
        player.playLoop_()
      }
      return log.splice(0).join(' ')
    }
    return { player, log, advanceTo }
  }

  it('holds notes until the pedal is up or the key is played again', async () => {
    const { advanceTo } = await setupPedal()
    expect(advanceTo(1.4)).toBe('+60')
    expect(advanceTo(1.9)).toBe('-60 +60')
    expect(advanceTo(2.5)).toBe('-60')
    expect(advanceTo(3.3)).toBe('+64')
  })

  it('leaves nothing sounding after a pause or a jump', async () => {
    const { player, log, advanceTo } = await setupPedal()
    advanceTo(1)
    player.seek(2.5)
    expect(log.splice(0)).toEqual(['-60'])
    player.seek(0)
    advanceTo(1)
    player.pause()
    expect(log).toEqual(['-60'])
    expect(player.ringing.size).toBe(0)
  })
})
