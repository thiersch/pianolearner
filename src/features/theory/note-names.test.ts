import {
  getAlter,
  getKey,
  getKeyDetails,
  getKeySignatures,
  getNoteLabel,
  getNoteName,
  getNoteNameWithOctave,
  type Note,
} from '.'

describe('note names', () => {
  it('are H and B in German', () => {
    expect(getNoteName(71, 'en')).toBe('B')
    expect(getNoteName(71, 'de')).toBe('H')
    expect(getNoteName(70, 'de', 'Bb')).toBe('B')
    expect(getNoteNameWithOctave(66, 'en')).toBe('F♯4')
    expect(getNoteNameWithOctave(66, 'de')).toBe('Fis4')
  })

  it('tell B from H in F major, where the staff omits the accidental', () => {
    expect(getNoteName(70, 'de', 'F')).toBe('B')
    expect(getNoteName(71, 'de', 'F')).toBe('H')
  })

  it('are right for all keys with flats and sharps', () => {
    const getNames = (key: Parameters<typeof getNoteName>[2]) =>
      Array.from({ length: 12 }, (_, i) => getNoteName(60 + i, 'de', key)).join(' ')
    expect(getNames('Eb')).toBe('C Des D Es E F Ges G As A B H')
    expect(getNames('C#')).toBe('His Cis D Dis E Eis Fis G Gis A Ais H')
  })

  it('keep the English and solfège labels', () => {
    expect(getNoteLabel(61, 'alphabetical', 'en', 'C')).toBe('C#')
    expect(getNoteLabel(61, 'alphabetical', 'en', 'C', true)).toBe('C')
    expect(getNoteLabel(61, 'fixed-do', 'de', 'C')).toBe('Do#')
    expect(getNoteLabel(70, 'alphabetical', 'de', 'F', true)).toBe('B')
    expect(getNoteLabel(66, 'alphabetical', 'en', 'G')).toBe('F#')
    expect(getNoteLabel(70, 'alphabetical', 'en', 'Eb')).toBe('B♭')
    expect(getNoteLabel(70, 'alphabetical', 'en', 'Eb', true)).toBe('B')
  })

  it('have an accidental on the staff only if it is not in the signature', () => {
    for (const key of getKeySignatures()) {
      const { notes, type } = getKeyDetails(key)
      const change = type === 'flat' ? -1 : 1
      for (let note = 60; note < 72; note++) {
        const [step, accidental] = getKey(note, key)
        const isInSignature = notes.includes(step as Note)
        const expected = { '#': 1, '♭': -1, '♮': 0 }[accidental] ?? (isInSignature ? change : 0)
        expect(`${key} ${note} ${getAlter(note, step)}`).toBe(`${key} ${note} ${expected}`)
        // A natural is only needed to cancel the signature.
        if (accidental === '♮') expect(notes).toContain(step as Note)
      }
    }
  })
})
