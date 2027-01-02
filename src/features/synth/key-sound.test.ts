import { beforeEach, expect, test } from 'bun:test'
import { KeySound } from './key-sound'
import type { Synth } from './types'

let log: string[] = []
const synth = {
  playNote: (note: number) => log.push(`+${note}`),
  stopNote: (note: number) => log.push(`-${note}`),
} as unknown as Synth
let sound: KeySound

/** What the synth was told since the last call. */
const takeLog = () => log.splice(0).join(' ')

beforeEach(() => {
  log = []
  sound = new KeySound(synth)
})

test('without a pedal, a note ends with its key', () => {
  sound.press(60)
  sound.release(60)
  expect(takeLog()).toBe('+60 -60')
})

test('the pedal holds released keys until it is up', () => {
  sound.press(60)
  sound.press(64)
  sound.setPedal(true)
  sound.release(60)
  expect(takeLog()).toBe('+60 +64')
  sound.setPedal(false)
  expect(takeLog()).toBe('-60')
  sound.release(64)
  expect(takeLog()).toBe('-64')
})

test('pressing a ringing key again stops the old sound, and holds the new one', () => {
  sound.setPedal(true)
  sound.press(60)
  sound.release(60)
  sound.press(60)
  expect(takeLog()).toBe('+60 -60 +60')
  sound.setPedal(false)
  expect(takeLog()).toBe('')
  sound.release(60)
  expect(takeLog()).toBe('-60')
})

test('repeated messages of a half-pressed pedal change nothing', () => {
  sound.setPedal(true)
  sound.press(60)
  sound.release(60)
  sound.setPedal(true)
  expect(takeLog()).toBe('+60')
})

test('stopping everything leaves nothing behind for later', () => {
  sound.setPedal(true)
  sound.press(60)
  sound.release(60)
  sound.press(64)
  takeLog()
  sound.stopAll()
  expect(takeLog().split(' ').sort()).toEqual(['-60', '-64'])
  sound.release(64)
  sound.setPedal(false)
  expect(takeLog()).toBe('')
})
