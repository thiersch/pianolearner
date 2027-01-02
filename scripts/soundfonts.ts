/** What the soundfonts on disk look like. Increase it whenever the files written below change. */
export const SOUNDFONT_FORMAT = 'json-1'

const NOTE_NAME = /^(C|Db|D|Eb|E|F|Gb|G|Ab|A|Bb|B)\d$/
const DATA_URI = /^data:audio\/mp3;base64,([A-Za-z0-9+/]+={0,2})$/

/**
 * The only code a MIDI.js soundfont contains: it assigns an object to `MIDI.Soundfont.<name>`.
 * Anything else in the file is rejected.
 */
const WRAPPER =
  /^if \(typeof\(MIDI\) === 'undefined'\) var MIDI = \{\};\s+if \(typeof\(MIDI\.Soundfont\) === 'undefined'\) MIDI\.Soundfont = \{\};\s+MIDI\.Soundfont\.(\w+) = $/

/**
 * Turns a MIDI.js soundfont, which is a script, into plain data: note name -> Base64 of an MP3.
 * The script is never run. Throws if it contains anything but MP3s.
 */
export function convertSoundfont(instrument: string, script: string): Record<string, string> {
  const fail = (reason: string): never => {
    throw new Error(`Unexpected content in the soundfont ${instrument}: ${reason}`)
  }

  const begin = script.indexOf('{', script.indexOf('MIDI.Soundfont.'))
  const end = script.lastIndexOf('}')
  if (begin < 0 || end < begin) fail('not a MIDI.js soundfont')
  if (script.slice(0, begin).match(WRAPPER)?.[1] !== instrument) fail('unknown code at the start')
  if (!/^\s*;?\s*$/.test(script.slice(end + 1))) fail('unknown code at the end')

  // Some files have a comma after the last entry, which JSON doesn't allow.
  const entries = script
    .slice(begin + 1, end)
    .trim()
    .replace(/,$/, '')
  let json: Record<string, unknown> = {}
  try {
    json = JSON.parse(`{${entries}}`)
  } catch {
    fail('the notes are not valid JSON')
  }

  const notes: Record<string, string> = {}
  for (const [note, value] of Object.entries(json)) {
    if (!NOTE_NAME.test(note)) fail(`"${note.slice(0, 20)}" is not a note`)
    const base64 = typeof value === 'string' ? value.match(DATA_URI)?.[1] : undefined
    if (!base64 || base64.length % 4 !== 0 || !isMp3(base64)) {
      return fail(`${note} is not an MP3`)
    }
    notes[note] = base64
  }
  if (Object.keys(notes).length === 0) fail('no notes')
  return notes
}

/** Whether the data starts with an MPEG layer 3 frame or an ID3 tag. */
function isMp3(base64: string): boolean {
  const start = Buffer.from(base64.slice(0, 8), 'base64')
  const isFrame = start[0] === 0xff && (start[1] & 0xe6) === 0xe2
  return isFrame || start.toString('latin1', 0, 3) === 'ID3'
}

/** The regular files in an uncompressed tar archive. */
export function* readTar(tar: Buffer): Generator<{ path: string; data: Buffer }> {
  const readString = (start: number, length: number) =>
    tar.toString('utf-8', start, start + length).replace(/\0.*$/s, '')

  let offset = 0
  while (offset + 512 <= tar.length && tar[offset] !== 0) {
    const name = readString(offset, 100)
    const size = parseInt(readString(offset + 124, 12).trim() || '0', 8)
    const type = readString(offset + 156, 1)
    const prefix = readString(offset + 257, 6) === 'ustar' ? readString(offset + 345, 155) : ''
    const start = offset + 512
    if (Number.isNaN(size) || start + size > tar.length) {
      throw new Error(`The archive is damaged at ${name}`)
    }
    if (type === '' || type === '0') {
      yield { path: prefix ? `${prefix}/${name}` : name, data: tar.subarray(start, start + size) }
    }
    offset = start + Math.ceil(size / 512) * 512
  }
}
