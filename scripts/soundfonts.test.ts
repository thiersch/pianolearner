import { describe, expect, test } from 'bun:test'
import { convertSoundfont, readTar } from './soundfonts'

const MP3 = Buffer.from([0xff, 0xfb, 0x90, 0x64, 0, 0]).toString('base64')
const uri = (base64: string) => `data:audio/mp3;base64,${base64}`

function script(entries: string, name = 'banjo', after = ';\n') {
  return (
    `if (typeof(MIDI) === 'undefined') var MIDI = {};\n` +
    `if (typeof(MIDI.Soundfont) === 'undefined') MIDI.Soundfont = {};\n` +
    `MIDI.Soundfont.${name} = {\n${entries}\n}${after}`
  )
}

describe('convertSoundfont', () => {
  test('keeps only the audio data', () => {
    const notes = convertSoundfont('banjo', script(`"A0": "${uri(MP3)}",\n"Bb0": "${uri(MP3)}"`))
    expect(notes).toEqual({ A0: MP3, Bb0: MP3 })
  })

  test('allows a comma after the last note', () => {
    expect(convertSoundfont('banjo', script(`"A0": "${uri(MP3)}",`))).toEqual({ A0: MP3 })
  })

  const good = `"A0": "${uri(MP3)}"`
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]).toString('base64')
  test.each([
    ['not a soundfont', 'alert(1)'],
    ['code before', 'alert(1);' + script(good)],
    ['code after', script(good, 'banjo', ';alert(1)')],
    ['another instrument', script(good, 'sitar')],
    ['code instead of data', script('"A0": alert(1)')],
    ['an unknown note', script(`"H0": "${uri(MP3)}"`)],
    ['a sharp, which the app does not look up', script(`"A#0": "${uri(MP3)}"`)],
    ['another type', script(`"A0": "data:text/html;base64,${MP3}"`)],
    ['other data', script(`"A0": "${uri(png)}"`)],
    ['a number', script('"A0": 1')],
    ['broken Base64', script(`"A0": "${uri(MP3 + 'A')}"`)],
    ['no notes', script('')],
  ])('rejects %s', (_, text) => {
    expect(() => convertSoundfont('banjo', text)).toThrow('soundfont banjo')
  })
})

describe('readTar', () => {
  function entry(name: string, content: string, type = '0') {
    const header = Buffer.alloc(512)
    header.write(name, 0)
    header.write(content.length.toString(8).padStart(11, '0'), 124)
    header.write(type, 156)
    header.write('ustar', 257)
    const data = Buffer.alloc(Math.ceil(content.length / 512) * 512)
    data.write(content)
    return Buffer.concat([header, data])
  }

  test('returns files and skips folders', () => {
    const long = 'x'.repeat(513)
    const tar = Buffer.concat([
      entry('font/', '', '5'),
      entry('font/a.js', long),
      entry('font/b.md', 'b'),
      Buffer.alloc(1024),
    ])
    const files = [...readTar(tar)].map(({ path, data }) => [path, data.toString()])
    expect(files).toEqual([
      ['font/a.js', long],
      ['font/b.md', 'b'],
    ])
  })

  test('reports a truncated archive', () => {
    expect(() => [...readTar(entry('a', 'x'.repeat(600)).subarray(0, 700))]).toThrow('damaged')
  })
})
