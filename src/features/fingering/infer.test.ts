import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { SongNote } from '../../types'
import { parseMidi, parserInferHands } from '../parsers'
import { getFingerKey, getFingerMap, inferFingering } from './index'

function sequence(steps: Array<number | number[]>, duration = 0.25): SongNote[] {
  return steps.flatMap((step, i) =>
    [step].flat().map((midiNote) => ({
      type: 'note' as const,
      midiNote,
      track: 0,
      time: i * duration,
      duration,
      measure: 1,
    })),
  )
}
const fingersOf = (steps: Array<number | number[]>, hand: 'left' | 'right') => {
  const notes = sequence(steps)
  const fingers = inferFingering(notes, hand)
  return notes.map((n) => fingers.get(n)).join('')
}
const C_MAJOR = [60, 62, 64, 65, 67, 69, 71, 72]

describe('inferFingering', () => {
  it('uses the textbook fingering for scales', () => {
    expect(fingersOf(C_MAJOR, 'right')).toBe('12312345')
    expect(fingersOf([...C_MAJOR].reverse(), 'right')).toBe('54321321')
    expect(fingersOf(C_MAJOR, 'left')).toBe('54321321')
    expect(fingersOf([...C_MAJOR].reverse(), 'left')).toBe('12312345')
  })

  it('keeps one hand position for five neighboring keys', () => {
    expect(fingersOf([60, 62, 64, 65, 67], 'right')).toBe('12345')
    expect(fingersOf([60, 62, 64, 65, 67], 'left')).toBe('54321')
  })

  it('uses the textbook fingering for triads and octaves', () => {
    expect(fingersOf([[60, 64, 67]], 'right')).toBe('135')
    expect(fingersOf([[48, 52, 55]], 'left')).toBe('531')
    expect(fingersOf([[60, 72]], 'right')).toBe('15')
  })

  it('uses the usual fingering for well-known pieces', () => {
    // Ode to Joy in G
    expect(fingersOf([71, 71, 72, 74, 74, 72, 71, 69, 67, 67, 69, 71], 'right')).toBe(
      '334554321123',
    )
    // The left hand arpeggios of Für Elise
    expect(fingersOf([45, 52, 57], 'left')).toBe('521')
    // Both are playable: 2 and 1 in order, or 2 crossing over the thumb to the black key.
    expect(['521', '512']).toContain(fingersOf([40, 52, 56], 'left'))
  })

  it('does not reuse a finger that is holding another key', () => {
    const notes = sequence([60, 64, 65, 67, 65])
    notes[0].duration = 1.25
    const fingers = inferFingering(notes, 'right')
    for (const n of notes.slice(1, 2)) expect(fingers.get(n)).not.toBe(fingers.get(notes[0]))
  })

  it('respects manual corrections and adapts the notes around them', () => {
    const notes = sequence([60, 62, 64])
    const hands = { 0: { hand: 'right' as const } }
    const map = getFingerMap({ notes }, hands, 0, { [getFingerKey(notes[0])]: 2 })
    expect(notes.map((n) => map.get(n)!.finger)).toEqual([2, 3, 4])
    expect(map.get(notes[0])!.isManual).toBe(true)
  })

  const songDir = path.join(process.cwd(), 'public/music/songs')
  for (const file of readdirSync(songDir).filter((f) => f.endsWith('.mid'))) {
    it(`finds a playable fingering for ${file}`, () => {
      const song = parseMidi(new Uint8Array(readFileSync(path.join(songDir, file))))
      const { left, right } = parserInferHands(song)
      const map = getFingerMap(song, { [left]: { hand: 'left' }, [right]: { hand: 'right' } })
      const played = song.notes.filter((n) => n.track === left || n.track === right)
      expect(map.size / played.length).toBeGreaterThan(0.98)

      // One finger can't press two keys of the same chord.
      const byChord = new Map<string, Map<number, number>>()
      for (const [note, { hand, finger }] of map) {
        const chord = `${hand}:${note.time}`
        const fingers = byChord.get(chord) ?? new Map()
        expect(fingers.get(finger) ?? note.midiNote).toBe(note.midiNote)
        byChord.set(chord, fingers.set(finger, note.midiNote))
      }
    })
  }
})
