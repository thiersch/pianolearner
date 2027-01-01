import { readFileSync } from 'node:fs'
import type { SongNote } from '@/types'
import { createStore } from 'jotai'
import { getFingerMap, getPracticeNotes } from '../fingering'
import { parseMidi } from '../parsers'
import { getDefaultSongSettings, getHandSettings } from '../SongVisualization/utils'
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

const press = (player: Player, note: number) =>
  player.processMidiEvent({ type: 'down', note, time: 0, velocity: 80 })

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
