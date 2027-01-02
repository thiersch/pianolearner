import { getNote } from '@/features/theory'
import { MidiStateEvent } from '@/types'
import { isBrowser } from '@/utils'
import * as tonejs from '@tonejs/midi'
import { atom, getDefaultStore } from 'jotai'
import { useRef, useState } from 'react'

type JotaiStore = ReturnType<typeof getDefaultStore>
const store: JotaiStore = getDefaultStore()

/** 'connecting' lasts until the user has answered the browser's permission prompt. */
export type MidiStatus = 'connecting' | 'ready' | 'blocked' | 'unsupported'
export const midiStatusAtom = atom<MidiStatus>('connecting')

/** All connected inputs. `failed` means the browser could not open the device. */
export type MidiInputInfo = { id: string; name: string; failed: boolean }
export const midiInputsAtom = atom<MidiInputInfo[]>([])

/** What arrived from MIDI devices, as opposed to the computer keyboard or the mouse. */
export type MidiMonitor = {
  heldNotes: number[]
  lastKey: { note: number; velocity: number } | null
  keyCount: number
  /** Something other than a piano key was used, e.g. a slider or the sustain pedal. */
  otherSignal: boolean
}
const EMPTY_MONITOR: MidiMonitor = {
  heldNotes: [],
  lastKey: null,
  keyCount: 0,
  otherSignal: false,
}
export const midiMonitorAtom = atom<MidiMonitor>(EMPTY_MONITOR)

/** The devices whose sustain pedal is down. */
const pedalSourcesAtom = atom<ReadonlySet<unknown>>(new Set<unknown>())
/** Whether any sustain pedal is down. */
export const sustainPedalAtom = atom((get) => get(pedalSourcesAtom).size > 0)

let accessPromise: Promise<MIDIAccess | null> | null = null

// One shared access object, so that every part of the app sees the same device objects.
// Failures are not cached: the next call asks the browser again.
function getMidiAccess(): Promise<MIDIAccess | null> {
  if (!isBrowser() || !window.navigator.requestMIDIAccess) {
    store.set(midiStatusAtom, 'unsupported')
    return Promise.resolve(null)
  }
  if (!accessPromise) {
    store.set(midiStatusAtom, 'connecting')
    accessPromise = window.navigator.requestMIDIAccess({ sysex: false }).then(
      (access) => {
        access.onstatechange = () => syncInputDevices(access)
        store.set(midiStatusAtom, 'ready')
        return access
      },
      (error) => {
        console.error('Error accessing MIDI devices: ' + error)
        accessPromise = null
        store.set(midiStatusAtom, 'blocked')
        return null
      },
    )
  }
  return accessPromise
}

export async function getMidiInputs(): Promise<MIDIInputMap> {
  return (await getMidiAccess())?.inputs ?? new Map()
}

export async function getMidiOutputs(): Promise<MIDIOutputMap> {
  return (await getMidiAccess())?.outputs ?? new Map()
}

const enabledInputDevices: Map<string, MIDIInput> = new Map()
const enabledOutputDevices: Map<string, MIDIOutput> = new Map()
const failedInputIds = new Set<string>()
// Devices the user switched off stay off, even when they are plugged in again.
const switchedOffInputIds = new Set<string>()

export const enabledInputIdsAtom = atom<Set<string>>(new Set<string>())
export const enabledOutputIdsAtom = atom<Set<string>>(new Set<string>())

function setEnabledIds(
  atomRef: typeof enabledInputIdsAtom | typeof enabledOutputIdsAtom,
  id: string,
  enabled: boolean,
) {
  const next = new Set(store.get(atomRef))
  if (enabled) {
    next.add(id)
  } else {
    next.delete(id)
  }
  store.set(atomRef, next)
}

export function isInputMidiDeviceEnabled(device: MIDIInput) {
  return enabledInputDevices.has(device.id)
}
export function isOutputMidiDeviceEnabled(device: MIDIOutput) {
  return enabledOutputDevices.has(device.id)
}

export async function enableInputMidiDevice(device: MIDIInput) {
  switchedOffInputIds.delete(device.id)
  failedInputIds.delete(device.id)
  if (enabledInputDevices.has(device.id)) {
    return
  }
  device.addEventListener('midimessage', onMidiMessage)
  enabledInputDevices.set(device.id, device)
  setEnabledIds(enabledInputIdsAtom, device.id, true)
  try {
    await device.open()
  } catch (error) {
    // E.g. on Windows when another program is using the device.
    console.error(`Error opening MIDI device ${device.name}: ${error}`)
    failedInputIds.add(device.id)
    detachInputMidiDevice(device.id)
  }
  await refreshInputInfos()
}
export function enableOutputMidiDevice(device: MIDIOutput) {
  device.open()
  enabledOutputDevices.set(device.id, device)
  setEnabledIds(enabledOutputIdsAtom, device.id, true)
}

export function disableInputMidiDevice(deviceParam: MIDIInput) {
  switchedOffInputIds.add(deviceParam.id)
  detachInputMidiDevice(deviceParam.id)?.close()
}

function detachInputMidiDevice(id: string): MIDIInput | undefined {
  const device = enabledInputDevices.get(id)
  if (!device) {
    return
  }
  device.removeEventListener('midimessage', onMidiMessage as any)
  enabledInputDevices.delete(id)
  setEnabledIds(enabledInputIdsAtom, id, false)
  // The device can no longer tell us when its keys are released.
  store.get(midiMonitorAtom).heldNotes.forEach((note) => midiState.release(note))
  midiState.setPedal(false, device)
  store.set(midiMonitorAtom, EMPTY_MONITOR)
  return device
}

export function disableOutputMidiDevice(deviceParam: MIDIOutput) {
  const device = enabledOutputDevices.get(deviceParam.id)
  if (!device) {
    return
  }
  device.removeEventListener('midimessage', onMidiMessage as any)
  if (device.state === 'connected') {
    // All notes off, since the device won't hear when they end.
    device.send([0xb0, 123, 0])
  }
  device.close()
  enabledOutputDevices.delete(device.id)
  setEnabledIds(enabledOutputIdsAtom, device.id, false)
}

// Listens to all non-virtual MIDI input devices, including those plugged in later.
// Skips "through" ports (often used for routing/echo) to avoid feedback loops.
// Output devices are ignored by default and must be enabled manually.
function syncInputDevices(access: MIDIAccess) {
  const connected = Array.from(access.inputs.values()).filter((d) => d.state !== 'disconnected')
  const connectedIds = new Set(connected.map((device) => device.id))
  for (const id of [...enabledInputDevices.keys()]) {
    if (!connectedIds.has(id)) {
      detachInputMidiDevice(id)
    }
  }
  for (const id of [...failedInputIds]) {
    if (!connectedIds.has(id)) {
      failedInputIds.delete(id)
    }
  }
  for (const device of connected) {
    const isThrough = device.name?.toLowerCase().includes('through')
    if (!isThrough && !failedInputIds.has(device.id) && !switchedOffInputIds.has(device.id)) {
      enableInputMidiDevice(device)
    }
  }
  setInputInfos(connected)
}

function setInputInfos(devices: MIDIInput[]) {
  store.set(
    midiInputsAtom,
    devices.map((device) => ({
      id: device.id,
      name: device.name ?? 'Unknown device',
      failed: failedInputIds.has(device.id),
    })),
  )
}

async function refreshInputInfos() {
  const inputs = await getMidiInputs()
  setInputInfos(Array.from(inputs.values()).filter((device) => device.state !== 'disconnected'))
}

/** Looks for devices, retrying after denied access and for devices that failed to open. */
export async function connectMidi() {
  const access = await getMidiAccess()
  if (access) {
    failedInputIds.clear()
    syncInputDevices(access)
  }
}

export type MidiEvent = {
  type: 'on' | 'off'
  velocity: number
  note: number
  timeStamp: number
}

function parseMidiMessage(event: MIDIMessageEvent): MidiEvent | null {
  const data = event.data!
  if (data.length !== 3) {
    return null
  }

  let status = data[0]
  let command = status >>> 4

  // 0x8 = Note Off, 0x9 = Note On, 0xA = Polyphonic Aftertouch
  // Only process note on/off messages, ignore aftertouch and other messages
  if (command !== 0x8 && command !== 0x9) {
    return null
  }

  return {
    type: command === 0x9 ? 'on' : 'off',
    note: data[1],
    velocity: data[2],
    timeStamp: event.timeStamp,
  }
}

const SUSTAIN_PEDAL = 64
const RESET_ALL_CONTROLLERS = 121

/** Whether the sustain pedal is down after this message. Null if it's about something else. */
function parsePedalMessage(data: Uint8Array | null): boolean | null {
  if (!data || data.length !== 3 || data[0] >>> 4 !== 0xb) {
    return null
  }
  if (data[1] === RESET_ALL_CONTROLLERS) {
    return false
  }
  // Some pedals also send the positions in between.
  return data[1] === SUSTAIN_PEDAL ? data[2] >= 64 : null
}

function getKeyConfig() {
  const white = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
  const black = ['Db', 'Eb', 'Gb', 'Ab', 'Bb']

  const layouts = [
    { keys: 'zxcvbnm', notes: white, octave: 3 },
    { keys: 'sdghj', notes: black, octave: 3 },
    { keys: 'qwertyu', notes: white, octave: 4 },
    { keys: '23567', notes: black, octave: 4 },
  ]

  const map: Record<string, [string, number]> = {}
  for (const { keys, notes, octave } of layouts) {
    for (let i = 0; i < keys.length; i++) {
      const c = keys[i]
      const prefix = /\d/.test(c) ? 'Digit' : 'Key'
      const code = prefix + c.toUpperCase()
      map[code] = [notes[i], octave]
    }
  }
  return map
}

const keyboardConfig: { [key: string]: [string, number] } = getKeyConfig()

class MidiState {
  octaveDiff = 0
  pressedNotes = new Map<number, { time: number; vel: number }>()
  keyPressedNotes = new Set<number>()
  listeners: Array<Function> = []

  handleKeyDown(e: KeyboardEvent) {
    let { key, code, metaKey, ctrlKey, altKey } = e

    if (metaKey || ctrlKey || altKey) {
      return
    }
    if (!(code in keyboardConfig) && key !== 'ArrowUp' && key !== 'ArrowDown') {
      return
    }

    e.preventDefault()
    e.stopPropagation()

    // Some OSes / browsers will automatically repeat a letter when held down.
    // We don't want to count those.
    if (e.repeat) {
      return
    }

    if (key === 'ArrowUp') {
      this.octaveDiff = Math.min(4, this.octaveDiff + 2)
      this.keyPressedNotes.forEach((n) => this.release(n))
      this.keyPressedNotes.clear()
    } else if (key === 'ArrowDown') {
      this.octaveDiff = Math.max(-4, this.octaveDiff - 2)
      this.keyPressedNotes.forEach((n) => this.release(n))
      this.keyPressedNotes.clear()
    } else if (code in keyboardConfig) {
      const [note, octave] = keyboardConfig[code]
      const computedOctave = octave + this.octaveDiff
      const computedNote = getNote(note + computedOctave)
      if (computedNote) {
        this.keyPressedNotes.add(computedNote)
        this.press(computedNote, 80)
      }
    }
  }

  handleKeyUp(e: KeyboardEvent) {
    const code = e.code
    if (code in keyboardConfig) {
      const [note, octave] = keyboardConfig[code]
      const computedOctave = octave + this.octaveDiff
      const computedNote = getNote(note + computedOctave)
      this.keyPressedNotes.delete(computedNote)
      this.release(computedNote)
    }
  }

  getListenerProps(): {
    onKeyDown: React.KeyboardEventHandler
    onKeyUp: React.KeyboardEventHandler
    tabIndex: number
  } {
    return {
      onKeyDown: (e: React.KeyboardEvent) => this.handleKeyDown(e as any),
      onKeyUp: (e: React.KeyboardEvent) => this.handleKeyUp(e as any),
      tabIndex: -1,
    }
  }

  getPressedNotes(): ReadonlyMap<number, { time: number; vel: number }> {
    return this.pressedNotes
  }

  press(note: number, velocity: number) {
    const time = Date.now()
    this.pressedNotes.set(note, { time, vel: velocity })
    this.notify({ note, velocity, type: 'down', time })
  }
  pressOutput(note: number, volume: number) {
    for (const output of enabledOutputDevices) {
      const midiNoteOnCh1 = 144
      const velocity = volume * 127
      var data = [midiNoteOnCh1, note, velocity]
      output[1]?.send(data)
    }
  }

  release(note: number) {
    this.pressedNotes.delete(note)
    this.notify({ note, type: 'up', time: Date.now() })
  }

  releaseOutput(note: number) {
    const midiNoteOffCh1 = 128
    for (const output of enabledOutputDevices) {
      var data = [midiNoteOffCh1, note, 127]
      output[1]?.send(data)
    }
  }

  /** Listen to `sustainPedalAtom` for changes. With several devices, each has its own pedal. */
  setPedal(isDown: boolean, source: unknown = null) {
    const sources = store.get(pedalSourcesAtom)
    if (sources.has(source) === isDown) {
      return
    }
    const next = new Set(sources)
    if (isDown) {
      next.add(source)
    } else {
      next.delete(source)
    }
    store.set(pedalSourcesAtom, next)
  }

  notify(e: MidiStateEvent) {
    this.listeners.forEach((fn) => fn(e))
  }

  subscribe(cb: (e: MidiStateEvent) => void) {
    this.listeners.push(cb)
  }

  unsubscribe(cb: Function) {
    let i = this.listeners.indexOf(cb)
    this.listeners.splice(i, 1)
  }
}

const midiState = new MidiState()

function onMidiMessage(e: MIDIMessageEvent) {
  const monitor = store.get(midiMonitorAtom)
  const msg: MidiEvent | null = parseMidiMessage(e)
  if (!msg) {
    const isPedalDown = parsePedalMessage(e.data)
    if (isPedalDown !== null) {
      midiState.setPedal(isPedalDown, e.target)
    }
    // 0xF8 and above are sent constantly by some devices (clock, active sensing).
    if (!monitor.otherSignal && e.data && e.data[0] < 0xf8) {
      store.set(midiMonitorAtom, { ...monitor, otherSignal: true })
    }
    return
  }

  const { note, velocity } = msg
  const otherHeldNotes = monitor.heldNotes.filter((held) => held !== note)
  if (msg.type === 'on' && msg.velocity > 0) {
    store.set(midiMonitorAtom, {
      ...monitor,
      heldNotes: [...otherHeldNotes, note],
      lastKey: { note, velocity },
      keyCount: monitor.keyCount + 1,
    })
    midiState.press(note, velocity)
  } else {
    store.set(midiMonitorAtom, { ...monitor, heldNotes: otherHeldNotes })
    midiState.release(note)
  }
}

connectMidi()

type PedalEvent = { isDown: boolean; timeStamp: number }

// This function doesn't yet handle notes left open when record was clicked. It
// should close those notes.
function midiEventsToMidi(events: MidiEvent[], pedalEvents: PedalEvent[]) {
  const midi = new tonejs.Midi()
  const track = midi.addTrack()
  const openNotes = new Map<number, MidiEvent>()
  for (const event of events) {
    if (event.type === 'on') {
      openNotes.set(event.note, event)
    } else {
      const start = openNotes.get(event.note)
      if (!start) {
        continue
      }
      openNotes.delete(event.note)
      const end = event
      track.addNote({
        midi: start.note,
        time: start.timeStamp / 1000,
        duration: (end.timeStamp - start.timeStamp) / 1000,
        velocity: start.velocity / 127,
        noteOffVelocity: end.velocity / 127,
      })
    }
  }
  for (const { isDown, timeStamp } of pedalEvents) {
    track.addCC({ number: SUSTAIN_PEDAL, value: isDown ? 1 : 0, time: timeStamp / 1000 })
  }

  return midi.toArray()
}

export function record(midiState: MidiState) {
  const recording: MidiEvent[] = []
  const pedalEvents: PedalEvent[] = []
  // Offset times so first note in the recording occurs at ts=0
  let initialTime: number | null = null
  function listener(midiStateEvent: MidiStateEvent) {
    if (initialTime === null) {
      initialTime = midiStateEvent.time
      if (store.get(sustainPedalAtom)) {
        pedalEvents.push({ isDown: true, timeStamp: 0 })
      }
    }
    const midiEvent: MidiEvent = {
      type: midiStateEvent.type === 'down' ? 'on' : 'off',
      velocity: midiStateEvent.velocity ?? 127,
      note: midiStateEvent.note,
      timeStamp: midiStateEvent.time - initialTime!,
    }
    recording.push(midiEvent)
  }
  midiState.subscribe(listener)
  const unsubscribePedal = store.sub(sustainPedalAtom, () => {
    if (initialTime !== null) {
      pedalEvents.push({
        isDown: store.get(sustainPedalAtom),
        timeStamp: Date.now() - initialTime,
      })
    }
  })
  return () => {
    midiState.unsubscribe(listener)
    unsubscribePedal()
    if (recording.length > 0) {
      return midiEventsToMidi(recording, pedalEvents)
    }
    return null
  }
}

export function useRecordMidi(state = midiState) {
  const [isRecording, setIsRecording] = useState(false)
  const recordCb = useRef<(() => Uint8Array | null) | null>(null)
  function startRecording() {
    setIsRecording(true)
    // Cleanup whatever recording was already happening
    if (recordCb.current) {
      recordCb.current?.()
    }
    recordCb.current = record(state)
  }
  function stopRecording() {
    setIsRecording(false)
    const midiBytes = recordCb.current?.() ?? new Uint8Array()
    recordCb.current = null
    return midiBytes
  }

  return { startRecording, stopRecording, isRecording }
}

export default midiState
