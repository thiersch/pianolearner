import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { JSDOM } from 'jsdom'
import { VerovioToolkit } from 'verovio/esm'
import createVerovioModule from 'verovio/wasm'
import { getFingerMap } from '../fingering'
import { parseMidi, parserInferHands } from '../parsers'
import { createScore, spellPitch } from './musicxml'

describe('spellPitch', () => {
  it('follows the key signature', () => {
    const name = (midi: number, fifths: number, isLeadingTone = false) => {
      const { step, alter, octave } = spellPitch(midi, fifths, isLeadingTone)
      return step + (alter < 0 ? 'b'.repeat(-alter) : '#'.repeat(alter)) + octave
    }
    expect(name(60, 0)).toBe('C4')
    expect(name(66, 1)).toBe('F#4')
    expect(name(70, -1)).toBe('Bb4')
    expect(name(63, -5)).toBe('Eb4')
    expect(name(59, -7)).toBe('Cb4')
    expect(name(60, 7)).toBe('B#3')
    expect(name(75, 0)).toBe('Eb5')
    expect(name(75, 0, true)).toBe('D#5')
  })
})

describe('createScore', () => {
  it('writes accidentals once per measure and respects the key', () => {
    const notes = [66, 65, 65, 66, 66, 63, 64, 67].map((midiNote, i) => ({
      type: 'note' as const,
      midiNote,
      track: 0,
      time: i * 0.5,
      duration: 0.5,
      measure: 1 + Math.floor(i / 4),
    }))
    const measures = [0, 2].map((time, i) => ({
      type: 'measure' as const,
      time,
      duration: 2,
      number: i + 1,
    }))
    const song = {
      notes,
      measures,
      tracks: {},
      bpms: [],
      items: [],
      duration: 4,
      ppq: 480,
      secondsToTicks: (s: number) => s * 960,
      ticksToSeconds: (t: number) => t / 960,
    }
    const { xml } = createScore(song, { hands: { 0: { hand: 'right' } }, keySignature: 'G' })
    const written = [...xml.matchAll(/<note id=.*?<\/note>/g)].map(
      ([note]) => note.match(/<accidental>(.*?)</)?.[1] ?? '',
    )
    // F#, F♮, F♮, F# | F#, D#, E, G
    expect(written).toEqual(['', 'natural', '', 'sharp', '', 'sharp', '', ''])
  })

  const musicDir = path.join(process.cwd(), 'public/music')
  const files = ['songs', 'exercises'].flatMap((dir) =>
    readdirSync(path.join(musicDir, dir)).map((name) => path.join(dir, name)),
  )
  const parser = new new JSDOM('').window.DOMParser()
  const verovio = createVerovioModule()

  for (const file of files.filter((f) => f.endsWith('.mid'))) {
    it(`engraves ${file}`, async () => {
      const song = parseMidi(new Uint8Array(readFileSync(path.join(musicDir, file))))
      const { left, right } = parserInferHands(song)
      const hands = { [left]: { hand: 'left' as const }, [right]: { hand: 'right' as const } }
      const fingers = getFingerMap(song, hands)
      const score = createScore(song, { hands, keySignature: song.keySignature, fingers })
      const played = song.notes.filter((n) => hands[n.track])

      if (path.basename(file) === 'fur-elise.mid') {
        // E D# E D# E
        const steps = [...score.xml.matchAll(/<step>(.)<\/step>(<alter>1<\/alter>)?/g)]
        expect(steps.slice(0, 5).map((m) => m[1] + (m[2] ? '#' : ''))).toEqual([
          'E',
          'D#',
          'E',
          'D#',
          'E',
        ])
      }

      // Nothing gets lost, and every voice fills its measure exactly.
      expect(played.filter((n) => !score.noteIds.has(n)).length).toBe(0)
      const doc = parser.parseFromString(score.xml, 'application/xml')
      expect(doc.querySelector('parsererror')).toBeNull()
      const bad: string[] = []
      for (const measure of doc.querySelectorAll('measure')) {
        const beats = Number(doc.querySelector('beats')!.textContent)
        const voices = new Map<string, number>()
        for (const note of measure.querySelectorAll('note')) {
          if (note.querySelector('chord')) continue
          const duration = Number(note.querySelector('duration')!.textContent)
          const voice = note.querySelector('voice')!.textContent!
          voices.set(voice, (voices.get(voice) ?? 0) + duration)
          const type = note.querySelector('type')?.textContent
          const expected: Record<string, number> = {
            whole: 96,
            half: 48,
            quarter: 24,
            eighth: 12,
            '16th': 6,
            '32nd': 3,
          }
          if (type) {
            let written = expected[type]
            if (note.querySelector('dot')) written *= 1.5
            if (note.querySelector('time-modification')) written *= 2 / 3
            if (written !== duration)
              bad.push(`${measure.getAttribute('number')}: ${type}=${duration}`)
          }
        }
        if (new Set(voices.values()).size !== 1) {
          bad.push(`${measure.getAttribute('number')} (${beats}): ${JSON.stringify([...voices])}`)
        }
      }
      expect(bad).toEqual([])

      const toolkit = new VerovioToolkit(await verovio)
      toolkit.setOptions({ breaks: 'auto', pageHeight: 60000, adjustPageHeight: true })
      expect(toolkit.loadData(score.xml)).toBeTruthy()
      let svg = ''
      for (let page = 1; page <= toolkit.getPageCount(); page++) svg += toolkit.renderToSVG(page)
      const missing = [...score.notesById.keys()].filter((id) => !svg.includes(`id="${id}"`))
      expect(missing).toEqual([])
      toolkit.destroy()
    }, 30000)
  }
})
