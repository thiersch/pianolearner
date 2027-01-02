import { afterAll, beforeAll, expect, test } from 'bun:test'
import { getDefaultStore } from 'jotai'
import { parseMidi } from '../parsers'
import midiState, {
  connectMidi,
  disableInputMidiDevice,
  enabledInputIdsAtom,
  enableInputMidiDevice,
  midiInputsAtom,
  midiMonitorAtom,
  midiStatusAtom,
  record,
  sustainPedalAtom,
} from './index'

const store = getDefaultStore()
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

class FakeInput extends EventTarget {
  state = 'connected'
  openFails = false
  constructor(
    public id: string,
    public name: string,
  ) {
    super()
  }
  async open() {
    if (this.openFails) throw new Error('in use')
  }
  async close() {}
  send(...data: number[]) {
    this.dispatchEvent(Object.assign(new Event('midimessage'), { data: new Uint8Array(data) }))
  }
}

const inputs = new Map<string, FakeInput>()
const access = { inputs, outputs: new Map(), onstatechange: null as null | (() => void) }
let denied = true
const g = globalThis as any
const original = {
  window: Object.getOwnPropertyDescriptor(g, 'window'),
  error: console.error,
}

beforeAll(() => {
  const requestMIDIAccess = async () => {
    if (denied) throw new Error('denied')
    return access
  }
  Object.defineProperty(g, 'window', {
    value: { navigator: { requestMIDIAccess } },
    configurable: true,
  })
  console.error = () => {}
})
afterAll(() => {
  if (original.window) Object.defineProperty(g, 'window', original.window)
  else delete g.window
  console.error = original.error
})

test('reports denied access and recovers on the next try', async () => {
  await connectMidi()
  expect(store.get(midiStatusAtom)).toBe('blocked')
  denied = false
  await connectMidi()
  expect(store.get(midiStatusAtom)).toBe('ready')
  expect(store.get(midiInputsAtom)).toEqual([])
})

test('a keyboard plugged in later works, each press counted once', async () => {
  const piano = new FakeInput('a', 'Piano')
  inputs.set('a', piano)
  access.onstatechange!()
  access.onstatechange!()
  await flush()
  let presses = 0
  const listener = (e: any) => e.type === 'down' && presses++
  midiState.subscribe(listener)
  piano.send(0xfe)
  expect(store.get(midiMonitorAtom).otherSignal).toBe(false)
  piano.send(0xb0, 64, 127)
  piano.send(0x90, 60, 80)
  midiState.unsubscribe(listener)
  expect(presses).toBe(1)
  expect(store.get(midiMonitorAtom)).toEqual({
    heldNotes: [60],
    lastKey: { note: 60, velocity: 80 },
    keyCount: 1,
    otherSignal: true,
  })
  piano.send(0x90, 60, 0)
  expect(store.get(midiMonitorAtom).heldNotes).toEqual([])
})

test('unplugging releases held keys', async () => {
  inputs.get('a')!.send(0x90, 62, 80)
  expect(midiState.getPressedNotes().has(62)).toBe(true)
  inputs.delete('a')
  access.onstatechange!()
  expect(midiState.getPressedNotes().has(62)).toBe(false)
  expect(store.get(enabledInputIdsAtom).size).toBe(0)
  expect(store.get(midiMonitorAtom).lastKey).toBeNull()
})

test('a device in use is reported and retried on request', async () => {
  const busy = new FakeInput('b', 'Busy')
  busy.openFails = true
  inputs.set('b', busy)
  access.onstatechange!()
  await flush()
  expect(store.get(midiInputsAtom)).toEqual([{ id: 'b', name: 'Busy', failed: true }])
  expect(store.get(enabledInputIdsAtom).has('b')).toBe(false)
  busy.openFails = false
  await connectMidi()
  await flush()
  expect(store.get(midiInputsAtom)[0].failed).toBe(false)
  expect(store.get(enabledInputIdsAtom).has('b')).toBe(true)
})

test('a device switched off by the user stays off until switched on', async () => {
  const device = inputs.get('b') as any
  disableInputMidiDevice(device)
  await connectMidi()
  expect(store.get(enabledInputIdsAtom).has('b')).toBe(false)
  await enableInputMidiDevice(device)
  expect(store.get(enabledInputIdsAtom).has('b')).toBe(true)
  disableInputMidiDevice(device)
})

test('each device has its own sustain pedal, which is released when unplugged', async () => {
  const [one, two] = [new FakeInput('p1', 'One'), new FakeInput('p2', 'Two')]
  inputs.set('p1', one)
  inputs.set('p2', two)
  access.onstatechange!()
  await flush()
  const isDown = () => store.get(sustainPedalAtom)
  one.send(0xb0, 64, 30)
  expect(isDown()).toBe(false)
  one.send(0xb0, 64, 64)
  one.send(0xb0, 64, 127)
  two.send(0xb3, 64, 127)
  expect(isDown()).toBe(true)
  one.send(0xb0, 64, 0)
  one.send(0xb0, 1, 0)
  expect(isDown()).toBe(true)
  inputs.delete('p2')
  access.onstatechange!()
  expect(isDown()).toBe(false)
  one.send(0xb0, 64, 127)
  one.send(0xb0, 121, 0)
  expect(isDown()).toBe(false)
})

test('a recording contains the pedal', async () => {
  const wait = () => new Promise((resolve) => setTimeout(resolve, 30))
  midiState.setPedal(true)
  const stop = record(midiState)
  midiState.press(60, 80)
  await wait()
  midiState.release(60)
  await wait()
  midiState.setPedal(false)
  await wait()
  midiState.press(62, 80)
  await wait()
  midiState.release(62)
  const [first, second] = parseMidi(stop()!).notes
  expect(first.ringUntil).toBeGreaterThan(first.time + first.duration)
  expect(first.ringUntil).toBeLessThan(second.time)
  expect(first.velocity).toBeCloseTo(80, -1)
  expect(second.ringUntil).toBeUndefined()
})
